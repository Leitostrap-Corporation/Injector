using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Leitostrap;

public static class AppPaths
{
    public static string InstallRoot { get; } = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Leitostrap");

    public static string WebRoot { get; } = Path.Combine(InstallRoot, "web");

    public static string WebViewUserData { get; } = Path.Combine(InstallRoot, "WebView2");

    public static string VersionFile { get; } = Path.Combine(InstallRoot, "version.json");

    public static string ConfigFile { get; } = Path.Combine(InstallRoot, "config.json");

    public static string TrackedGamesFile { get; } = Path.Combine(InstallRoot, "tracked_games.json");

    public static string LeaderboardAccountsFile { get; } = Path.Combine(InstallRoot, "discord_accounts.json");

    public static string DefenderMarkerFile { get; } = Path.Combine(InstallRoot, ".defender_excluded");

    public static string TempRoot { get; } = Path.Combine(InstallRoot, "temp");

    public static string SyncWebRoot(Assembly assembly)
    {
        Directory.CreateDirectory(WebRoot);
        var baseWeb = Path.Combine(AppContext.BaseDirectory, "web");
        var webVersionStamp = Path.Combine(WebRoot, ".web_stamp");
        var currentVer = assembly.GetName().Version?.ToString() ?? "8.0.0";

        if (Directory.Exists(baseWeb) && !PathsEqual(baseWeb, WebRoot))
        {
            foreach (var src in Directory.GetFiles(baseWeb, "*", SearchOption.AllDirectories))
            {
                var rel = Path.GetRelativePath(baseWeb, src);
                var dst = Path.Combine(WebRoot, rel);
                var dir = Path.GetDirectoryName(dst);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                if (!File.Exists(dst) || File.GetLastWriteTimeUtc(src) > File.GetLastWriteTimeUtc(dst) || new FileInfo(src).Length != new FileInfo(dst).Length)
                {
                    File.Copy(src, dst, true);
                }
            }
            try { File.WriteAllText(webVersionStamp, currentVer); } catch { }
            return WebRoot;
        }

        var names = assembly.GetManifestResourceNames();
        var hasEmbedded = false;
        foreach (var n in names)
        {
            if (n.StartsWith("web/", StringComparison.OrdinalIgnoreCase) || n.StartsWith("web\\", StringComparison.OrdinalIgnoreCase))
            {
                hasEmbedded = true;
                break;
            }
        }

        if (hasEmbedded)
        {
            var exePath = Environment.ProcessPath;
            var buildTag = File.Exists(exePath)
                ? $"{currentVer}:{File.GetLastWriteTimeUtc(exePath).Ticks}:{new FileInfo(exePath).Length}"
                : $"{currentVer}:{assembly.ManifestModule.ModuleVersionId}";
            var stampMatch = File.Exists(webVersionStamp) && string.Equals(File.ReadAllText(webVersionStamp).Trim(), buildTag, StringComparison.OrdinalIgnoreCase);
            var indexExists = File.Exists(Path.Combine(WebRoot, "index.html"));
            var overlayExists = File.Exists(Path.Combine(WebRoot, "overlay.html"));
            foreach (var resName in names)
            {
                if (!resName.StartsWith("web/", StringComparison.OrdinalIgnoreCase) && !resName.StartsWith("web\\", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }
                var rel = resName[4..].Replace('/', Path.DirectorySeparatorChar).Replace('\\', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
                if (string.IsNullOrEmpty(rel)) continue;
                var dst = Path.Combine(WebRoot, rel);
                using var stream = assembly.GetManifestResourceStream(resName);
                if (stream is null) continue;
                if (stampMatch && indexExists && overlayExists && File.Exists(dst) && new FileInfo(dst).Length == stream.Length)
                {
                    continue;
                }
                var dir = Path.GetDirectoryName(dst);
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                using var fs = new FileStream(dst, FileMode.Create, FileAccess.Write, FileShare.Read);
                stream.CopyTo(fs);
            }
            if (!stampMatch)
            {
                try { File.WriteAllText(webVersionStamp, buildTag); } catch { }
            }
        }

        return Directory.Exists(WebRoot) && File.Exists(Path.Combine(WebRoot, "index.html")) ? WebRoot : baseWeb;
    }

    public static bool PathsEqual(string? left, string? right)
    {
        if (string.IsNullOrEmpty(left) || string.IsNullOrEmpty(right)) return false;
        try
        {
            var a = Path.TrimEndingDirectorySeparator(Path.GetFullPath(left));
            var b = Path.TrimEndingDirectorySeparator(Path.GetFullPath(right));
            return string.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return string.Equals(left.TrimEnd('\\', '/'), right.TrimEnd('\\', '/'), StringComparison.OrdinalIgnoreCase);
        }
    }

    public static string ReadInstalledVersion()
    {
        try
        {
            if (!File.Exists(VersionFile))
            {
                return "";
            }

            using var document = JsonDocument.Parse(File.ReadAllText(VersionFile));
            if (document.RootElement.ValueKind != JsonValueKind.Object)
            {
                return "";
            }

            if (!document.RootElement.TryGetProperty("version", out var element) || element.ValueKind != JsonValueKind.String)
            {
                return "";
            }

            return element.GetString() ?? "";
        }
        catch
        {
            return "";
        }
    }

    public static void WriteInstalledVersion(string version)
    {
        Directory.CreateDirectory(InstallRoot);
        var payload = new Dictionary<string, string> { ["version"] = version };
        File.WriteAllText(VersionFile, JsonSerializer.Serialize(payload));
    }

    public static void WriteLanguage(string code)
    {
        Directory.CreateDirectory(InstallRoot);
        JsonObject? root = null;
        try
        {
            if (File.Exists(ConfigFile))
            {
                root = JsonNode.Parse(File.ReadAllText(ConfigFile)) as JsonObject;
            }
        }
        catch
        {
            root = null;
        }

        root ??= new JsonObject();
        root["language"] = code;
        File.WriteAllText(ConfigFile, root.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
    }

    // The UI is served on 127.0.0.1:<port>, and WebView2 keeps localStorage per
    // origin. A new port on every launch meant a brand new origin (and empty
    // settings/cosmetics) each time, so the port is persisted and reused.
    public static int ReadWebPort()
    {
        try
        {
            if (!File.Exists(ConfigFile)) return 0;
            var root = JsonNode.Parse(File.ReadAllText(ConfigFile)) as JsonObject;
            if (root?["webPort"] is not JsonValue value) return 0;
            if (value.TryGetValue<int>(out var port)) return port is > 0 and < 65536 ? port : 0;
            if (value.TryGetValue<string>(out var text) && int.TryParse(text, out var parsed)) return parsed is > 0 and < 65536 ? parsed : 0;
            return 0;
        }
        catch
        {
            return 0;
        }
    }

    public static void WriteWebPort(int port)
    {
        if (port <= 0 || port >= 65536) return;
        Directory.CreateDirectory(InstallRoot);
        JsonObject? root = null;
        try
        {
            if (File.Exists(ConfigFile))
            {
                root = JsonNode.Parse(File.ReadAllText(ConfigFile)) as JsonObject;
            }
        }
        catch
        {
            root = null;
        }

        root ??= new JsonObject();
        root["webPort"] = port;
        File.WriteAllText(ConfigFile, root.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
    }

    public static JsonObject? ReadDiscordUser()
    {
        try
        {
            if (!File.Exists(ConfigFile)) return null;
            var root = JsonNode.Parse(File.ReadAllText(ConfigFile)) as JsonObject;
            return root?["discordUser"]?.DeepClone() as JsonObject;
        }
        catch
        {
            return null;
        }
    }

    public static void WriteDiscordUser(JsonObject? user)
    {
        Directory.CreateDirectory(InstallRoot);
        JsonObject? root = null;
        try
        {
            if (File.Exists(ConfigFile))
            {
                root = JsonNode.Parse(File.ReadAllText(ConfigFile)) as JsonObject;
            }
        }
        catch
        {
            root = null;
        }

        root ??= new JsonObject();
        if (user == null) root.Remove("discordUser");
        else root["discordUser"] = user.DeepClone();
        File.WriteAllText(ConfigFile, root.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
    }
}

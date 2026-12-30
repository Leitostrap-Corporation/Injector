using System.Diagnostics;
using System.IO.Compression;
using System.Net.Http;
using System.Reflection;
using System.Text.Json;

namespace Leitostrap;

public sealed record UpdateCheckResult(bool Available, string Version, string? PackageUrl, bool IsMandatory = false, string MinVersion = "");

public sealed class UpdateService
{
    private const string VersionManifestUrl = "https://raw.githubusercontent.com/Leitostrap-Corporation/Leitostrap/main/version.json";
    private const string GithubLatestReleaseUrl = "https://api.github.com/repos/Leitostrap-Corporation/Leitostrap/releases/latest";
    private const string SupabaseConfigUrl = "https://YOUR_PROJECT_ID.supabase.co/rest/v1/leitostrap_config?select=min_version,latest_version,download_url,force_update&limit=1";
    private const string SupabaseKey = "sb_publishable_YOUR_PUBLISHABLE_KEY";

    private static readonly HttpClient Http = CreateHttpClient();

    private static HttpClient CreateHttpClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Leitostrap/8.0");
        return client;
    }

    public UpdateCheckResult CheckBundled()
    {
        var installed = AppPaths.ReadInstalledVersion();
        if (string.IsNullOrWhiteSpace(installed))
        {
            return new UpdateCheckResult(false, "", null);
        }

        var current = GetAssemblyVersion();
        if (!TryParseVersion(current, out var currentVersion) || !TryParseVersion(installed, out var installedVersion))
        {
            return new UpdateCheckResult(false, "", null);
        }

        if (currentVersion.CompareTo(installedVersion) > 0)
        {
            return new UpdateCheckResult(true, current, null);
        }

        return new UpdateCheckResult(false, "", null);
    }

    public async Task<(bool IsOutdated, string RequiredVersion, string InstalledExePath)> CheckVersionLockAsync(UpdateCheckResult remote, CancellationToken cancellationToken)
    {
        var currentText = GetAssemblyVersion();
        TryParseVersion(currentText, out var currentVer);

        var installedText = AppPaths.ReadInstalledVersion();
        if (TryParseVersion(installedText, out var installedVer) && currentVer.CompareTo(installedVer) < 0)
        {
            var installedExe = Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe");
            return (true, installedText, File.Exists(installedExe) ? installedExe : "");
        }

        if (!string.IsNullOrWhiteSpace(remote.MinVersion) && TryParseVersion(remote.MinVersion, out var minVer) && currentVer.CompareTo(minVer) < 0)
        {
            return (true, remote.MinVersion, "");
        }

        if (remote.Available && remote.IsMandatory && TryParseVersion(remote.Version, out var latestVer) && currentVer.CompareTo(latestVer) < 0)
        {
            return (true, remote.Version, "");
        }

        await Task.CompletedTask;
        return (false, "", "");
    }

    public async Task<UpdateCheckResult> CheckRemoteAsync(CancellationToken cancellationToken)
    {
        var currentText = GetAssemblyVersion();
        TryParseVersion(currentText, out var currentVersion);

        var installedText = AppPaths.ReadInstalledVersion();
        var baseVersion = currentVersion;
        if (TryParseVersion(installedText, out var installedVer) && installedVer.CompareTo(baseVersion) > 0)
        {
            baseVersion = installedVer;
        }

        string bestVersion = "";
        string? bestUrl = null;
        string minVersion = "";
        bool forceUpdate = false;

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, SupabaseConfigUrl);
            req.Headers.Add("apikey", SupabaseKey);
            req.Headers.Add("Authorization", "Bearer " + SupabaseKey);
            using var res = await Http.SendAsync(req, cancellationToken);
            if (res.IsSuccessStatusCode)
            {
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(cancellationToken));
                if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
                {
                    var row = doc.RootElement[0];
                    if (row.TryGetProperty("min_version", out var minEl) && minEl.ValueKind == JsonValueKind.String)
                        minVersion = minEl.GetString() ?? "";
                    if (row.TryGetProperty("force_update", out var fEl) && (fEl.ValueKind == JsonValueKind.True || fEl.ValueKind == JsonValueKind.False))
                        forceUpdate = fEl.GetBoolean();
                    if (row.TryGetProperty("latest_version", out var lEl) && lEl.ValueKind == JsonValueKind.String &&
                        row.TryGetProperty("download_url", out var dEl) && dEl.ValueKind == JsonValueKind.String)
                    {
                        var lv = lEl.GetString() ?? "";
                        var du = dEl.GetString() ?? "";
                        if (!string.IsNullOrWhiteSpace(lv) && !string.IsNullOrWhiteSpace(du))
                        {
                            bestVersion = lv;
                            bestUrl = du;
                        }
                    }
                }
            }
        }
        catch
        {
        }

        try
        {
            using var res = await Http.GetAsync(VersionManifestUrl, cancellationToken);
            if (res.IsSuccessStatusCode)
            {
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(cancellationToken));
                var root = doc.RootElement;
                if (root.ValueKind == JsonValueKind.Object)
                {
                    if (root.TryGetProperty("min_version", out var mvEl) && mvEl.ValueKind == JsonValueKind.String && string.IsNullOrEmpty(minVersion))
                        minVersion = mvEl.GetString() ?? "";
                    if (root.TryGetProperty("force", out var fEl) && fEl.ValueKind == JsonValueKind.True)
                        forceUpdate = true;
                    if (root.TryGetProperty("version", out var vEl) && vEl.ValueKind == JsonValueKind.String &&
                        root.TryGetProperty("url", out var uEl) && uEl.ValueKind == JsonValueKind.String)
                    {
                        var v = vEl.GetString() ?? "";
                        var u = uEl.GetString() ?? "";
                        if (TryParseVersion(v, out var parsed) && (!TryParseVersion(bestVersion, out var bestParsed) || parsed.CompareTo(bestParsed) >= 0))
                        {
                            bestVersion = v;
                            bestUrl = u;
                        }
                    }
                }
            }
        }
        catch
        {
        }

        try
        {
            using var res = await Http.GetAsync(GithubLatestReleaseUrl, cancellationToken);
            if (res.IsSuccessStatusCode)
            {
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(cancellationToken));
                var root = doc.RootElement;
                var tag = root.TryGetProperty("tag_name", out var tagEl) ? (tagEl.GetString() ?? "") : "";
                if (TryParseVersion(tag, out var relVer) && root.TryGetProperty("assets", out var assetsEl) && assetsEl.ValueKind == JsonValueKind.Array)
                {
                    string? exeAsset = null;
                    string? zipAsset = null;
                    foreach (var asset in assetsEl.EnumerateArray())
                    {
                        var name = asset.TryGetProperty("name", out var nEl) ? (nEl.GetString() ?? "") : "";
                        var url = asset.TryGetProperty("browser_download_url", out var bEl) ? (bEl.GetString() ?? "") : "";
                        if (string.IsNullOrWhiteSpace(url)) continue;
                        if (string.Equals(name, "Leitostrap.exe", StringComparison.OrdinalIgnoreCase)) { exeAsset = url; break; }
                        if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && exeAsset is null) exeAsset = url;
                        if (name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase) && zipAsset is null) zipAsset = url;
                    }
                    var pickedUrl = exeAsset ?? zipAsset;
                    if (!string.IsNullOrWhiteSpace(pickedUrl) && (!TryParseVersion(bestVersion, out var bestParsed) || relVer.CompareTo(bestParsed) >= 0))
                    {
                        bestVersion = tag.TrimStart('v', 'V');
                        bestUrl = pickedUrl;
                    }
                }
            }
        }
        catch
        {
        }

        if (!string.IsNullOrWhiteSpace(bestVersion) && !string.IsNullOrWhiteSpace(bestUrl) &&
            TryParseVersion(bestVersion, out var remoteVer) && remoteVer.CompareTo(baseVersion) > 0)
        {
            return new UpdateCheckResult(true, bestVersion, bestUrl, forceUpdate, minVersion);
        }

        return new UpdateCheckResult(false, "", null, forceUpdate, minVersion);
    }

    public async Task ApplyAsync(UpdateCheckResult update, IProgress<BootstrapProgress> progress, CancellationToken cancellationToken)
    {
        try
        {
            if (update.PackageUrl is null)
            {
                await ApplyBundledAsync(update, progress, cancellationToken);
            }
            else if (update.PackageUrl.Split('?')[0].EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            {
                await ApplyExecutableUpdateAsync(update, progress, cancellationToken);
            }
            else
            {
                await ApplyPackageAsync(update, progress, cancellationToken);
            }
        }
        catch (OperationCanceledException)
        {
            CleanupTemp();
            throw;
        }
    }

    private static async Task ApplyExecutableUpdateAsync(UpdateCheckResult update, IProgress<BootstrapProgress> progress, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(AppPaths.InstallRoot);
        Directory.CreateDirectory(AppPaths.TempRoot);
        var stagedExe = Path.Combine(AppPaths.TempRoot, "Leitostrap.new.exe");

        progress.Report(new BootstrapProgress("Updating...", "Downloading Leitostrap V" + update.Version + "...", 10));
        using (var response = await Http.GetAsync(new Uri(update.PackageUrl!), HttpCompletionOption.ResponseHeadersRead, cancellationToken))
        {
            response.EnsureSuccessStatusCode();
            var total = response.Content.Headers.ContentLength;
            await using var source = await response.Content.ReadAsStreamAsync(cancellationToken);
            await using var destination = new FileStream(stagedExe, FileMode.Create, FileAccess.Write, FileShare.None, 81920, true);
            var buffer = new byte[81920];
            long received = 0;
            int read;
            while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
            {
                cancellationToken.ThrowIfCancellationRequested();
                await destination.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                received += read;
                if (total.HasValue && total.Value > 0)
                {
                    var pct = Math.Clamp(10 + (int)(75.0 * received / total.Value), 10, 85);
                    progress.Report(new BootstrapProgress("Updating...", "Downloading Leitostrap V" + update.Version + "...", pct));
                }
            }
            await destination.FlushAsync(cancellationToken);
        }

        progress.Report(new BootstrapProgress("Updating...", "Installing update...", 95));
        AppPaths.WriteInstalledVersion(update.Version);
        progress.Report(new BootstrapProgress("Updating...", "Restarting Leitostrap...", 100));

        var installExe = Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe");
        var currentExe = Environment.ProcessPath ?? "";
        var scriptPath = Path.Combine(Path.GetTempPath(), "leito_self_update.cmd");
        var lines = new List<string>
        {
            "@echo off",
            "timeout /t 1 /nobreak >nul",
            ":waitloop",
            $"tasklist /FI \"PID eq {Environment.ProcessId}\" 2>NUL | find /I \"{Environment.ProcessId}\" >NUL",
            "if not errorlevel 1 ( timeout /t 1 /nobreak >nul & goto waitloop )",
            $"copy /Y \"{stagedExe}\" \"{installExe}\" >nul"
        };
        if (!string.IsNullOrEmpty(currentExe) && !PathsEqual(currentExe, installExe) && currentExe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
        {
            lines.Add($"copy /Y \"{stagedExe}\" \"{currentExe}\" >nul");
            lines.Add($"start \"\" \"{currentExe}\"");
        }
        else
        {
            lines.Add($"start \"\" \"{installExe}\"");
        }
        lines.Add($"del /F /Q \"{stagedExe}\" >nul 2>&1");
        lines.Add("del /F /Q \"%~f0\" >nul 2>&1");

        File.WriteAllLines(scriptPath, lines);
        Process.Start(new ProcessStartInfo("cmd.exe", $"/C \"{scriptPath}\"")
        {
            CreateNoWindow = true,
            UseShellExecute = false,
            WindowStyle = ProcessWindowStyle.Hidden
        });
        Environment.Exit(0);
    }

    private static Task ApplyBundledAsync(UpdateCheckResult update, IProgress<BootstrapProgress> progress, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(AppPaths.WebRoot);
        progress.Report(new BootstrapProgress("Updating...", "Updating web assets...", 25));
        AppPaths.SyncWebRoot(Assembly.GetExecutingAssembly());

        var baseDirectory = AppContext.BaseDirectory;
        var sameRoot = PathsEqual(baseDirectory, AppPaths.InstallRoot);
        var processExe = Environment.ProcessPath;
        if (!sameRoot && !string.IsNullOrEmpty(processExe) && File.Exists(processExe))
        {
            var destExe = Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe");
            if (!PathsEqual(processExe, destExe))
            {
                try { File.Copy(processExe, destExe, true); } catch { }
            }
        }

        cancellationToken.ThrowIfCancellationRequested();
        progress.Report(new BootstrapProgress("Updating...", "Finalizing...", 90));
        AppPaths.WriteInstalledVersion(update.Version);
        progress.Report(new BootstrapProgress("Updating...", "Finishing up...", 100));
        return Task.CompletedTask;
    }

    private static async Task ApplyPackageAsync(UpdateCheckResult update, IProgress<BootstrapProgress> progress, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(AppPaths.TempRoot);
        var archive = Path.Combine(AppPaths.TempRoot, "update.zip");
        var staging = Path.Combine(AppPaths.TempRoot, "staging");
        var backup = Path.Combine(AppPaths.TempRoot, "backup");
        try
        {
            progress.Report(new BootstrapProgress("Updating...", "Downloading update...", null));
            using (var response = await Http.GetAsync(new Uri(update.PackageUrl!), HttpCompletionOption.ResponseHeadersRead, cancellationToken))
            {
                response.EnsureSuccessStatusCode();
                var total = response.Content.Headers.ContentLength;
                await using var source = await response.Content.ReadAsStreamAsync(cancellationToken);
                await using var destination = new FileStream(archive, FileMode.Create, FileAccess.Write, FileShare.None, 81920, true);
                var buffer = new byte[81920];
                long received = 0;
                int read;
                while ((read = await source.ReadAsync(buffer, cancellationToken)) > 0)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    await destination.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                    received += read;
                    if (total.HasValue && total.Value > 0)
                    {
                        var percent = Math.Clamp(5 + (int)(55.0 * received / total.Value), 5, 60);
                        progress.Report(new BootstrapProgress("Updating...", "Downloading update...", percent));
                    }
                }
                await destination.FlushAsync(cancellationToken);
            }

            cancellationToken.ThrowIfCancellationRequested();
            progress.Report(new BootstrapProgress("Updating...", "Extracting update...", 65));
            if (Directory.Exists(staging)) Directory.Delete(staging, true);
            ZipFile.ExtractToDirectory(archive, staging);

            var stagedWeb = Path.Combine(staging, "web");
            if (!Directory.Exists(stagedWeb) || !File.Exists(Path.Combine(stagedWeb, "index.html")))
            {
                throw new InvalidDataException("The update package is not valid.");
            }

            cancellationToken.ThrowIfCancellationRequested();
            progress.Report(new BootstrapProgress("Updating...", "Applying update...", 80));
            if (Directory.Exists(backup)) { try { Directory.Delete(backup, true); } catch { } }
            if (Directory.Exists(AppPaths.WebRoot)) { try { Directory.Move(AppPaths.WebRoot, backup); } catch { } }
            if (Directory.Exists(AppPaths.WebRoot)) { try { Directory.Delete(AppPaths.WebRoot, true); } catch { } }

            Directory.CreateDirectory(AppPaths.InstallRoot);
            Directory.Move(stagedWeb, AppPaths.WebRoot);

            cancellationToken.ThrowIfCancellationRequested();
            progress.Report(new BootstrapProgress("Updating...", "Finalizing...", 95));
            AppPaths.WriteInstalledVersion(update.Version);
            progress.Report(new BootstrapProgress("Updating...", "Finishing up...", 100));
        }
        finally
        {
            CleanupTemp();
        }
    }

    private static void CleanupTemp()
    {
        try
        {
            if (!Directory.Exists(AppPaths.TempRoot)) return;
            foreach (var directory in Directory.GetDirectories(AppPaths.TempRoot))
            {
                try { Directory.Delete(directory, true); } catch { }
            }
            foreach (var file in Directory.GetFiles(AppPaths.TempRoot))
            {
                try { File.Delete(file); } catch { }
            }
        }
        catch
        {
        }
    }

    public static string GetAssemblyVersion()
    {
        var version = Assembly.GetExecutingAssembly().GetName().Version;
        if (version is null) return "0.0.0";
        return $"{Math.Max(0, version.Major)}.{Math.Max(0, version.Minor)}.{Math.Max(0, version.Build)}";
    }

    public static bool TryParseVersion(string? value, out Version version)
    {
        version = new Version(0, 0, 0);
        if (string.IsNullOrWhiteSpace(value)) return false;

        var text = value.Trim();
        if (text.StartsWith('v') || text.StartsWith('V')) text = text[1..];
        var suffixIndex = text.IndexOfAny(['-', '+']);
        if (suffixIndex >= 0) text = text[..suffixIndex];
        if (!text.Contains('.')) text += ".0";
        if (!Version.TryParse(text, out var parsed) || parsed is null) return false;
        version = parsed;
        return true;
    }

    private static bool PathsEqual(string? left, string? right) => AppPaths.PathsEqual(left, right);
}

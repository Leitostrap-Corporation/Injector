using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Leitostrap;

public sealed record SpoofResult(
    bool Ok,
    bool ClosedRoblox,
    int ModifiedFiles,
    int RandomizedIds,
    int CleanedItems,
    string Summary);

internal static class RobloxSpooferService
{
    public static SpoofResult Execute(bool spoofNetwork, bool spoofProfile, bool runCleaner)
    {
        if (!spoofNetwork && !spoofProfile && !runCleaner)
        {
            return new SpoofResult(false, false, 0, 0, 0, "Select at least one option.");
        }

        bool closedRoblox = false;
        int modifiedFiles = 0;
        int randomizedIds = 0;
        int cleanedItems = 0;

        foreach (var procName in new[] { "RobloxPlayerBeta", "RobloxPlayerLauncher", "RobloxCrashHandler" })
        {
            try
            {
                foreach (var proc in Process.GetProcessesByName(procName))
                {
                    try
                    {
                        proc.Kill(true);
                        proc.WaitForExit(1500);
                        closedRoblox = true;
                    }
                    catch
                    {
                    }
                    finally
                    {
                        proc.Dispose();
                    }
                }
            }
            catch
            {
            }
        }

        var localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var robloxRoot = Path.Combine(localApp, "Roblox");
        var localStorageDir = Path.Combine(robloxRoot, "LocalStorage");

        if ((spoofNetwork || spoofProfile) && Directory.Exists(localStorageDir))
        {
            var appStoragePath = Path.Combine(localStorageDir, "appStorage.json");
            if (File.Exists(appStoragePath))
            {
                try
                {
                    var raw = File.ReadAllText(appStoragePath);
                    var node = JsonNode.Parse(raw) as JsonObject;
                    if (node != null)
                    {
                        bool touched = false;
                        if (spoofNetwork)
                        {
                            node["BrowserTrackerId"] = RandomDigits(8);
                            node["WinPreExpDiceRoll"] = RandomIntString(1, 101);
                            node["WinInstallerDiceRoll"] = RandomIntString(1, 101);
                            randomizedIds += 3;
                            touched = true;
                        }
                        if (spoofProfile)
                        {
                            node["AppInstallationId"] = RandomUInt64String();
                            node["DeviceBenchmarkFingerprintHash"] = RandomHex(64);
                            node["DeviceBenchmarkScore"] = RandomIntString(1150, 2650);
                            node["DeviceBenchmarkUpdatedAt"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
                            randomizedIds += 4;
                            touched = true;
                        }
                        if (touched)
                        {
                            File.WriteAllText(appStoragePath, node.ToJsonString(new JsonSerializerOptions { WriteIndented = false }));
                            modifiedFiles++;
                        }
                    }
                }
                catch
                {
                }
            }
        }

        if (spoofNetwork && Directory.Exists(robloxRoot))
        {
            var analyticsPath = Path.Combine(robloxRoot, "AnalysticsSettings.xml");
            if (File.Exists(analyticsPath))
            {
                try
                {
                    var xml = File.ReadAllText(analyticsPath);
                    var nextGuid = Guid.NewGuid().ToString("D").ToUpperInvariant();
                    var updated = Regex.Replace(
                        xml,
                        @"(<string\s+name=""gaID"">)[^<]*(</string>)",
                        "${1}" + nextGuid + "${2}",
                        RegexOptions.IgnoreCase);
                    if (!string.Equals(updated, xml, StringComparison.Ordinal))
                    {
                        File.WriteAllText(analyticsPath, updated);
                        modifiedFiles++;
                        randomizedIds++;
                    }
                }
                catch
                {
                }
            }
        }

        if (spoofProfile && Directory.Exists(robloxRoot))
        {
            var rbxIdPath = Path.Combine(robloxRoot, "rbx-storage.id");
            try
            {
                var bytes = new byte[16];
                RandomNumberGenerator.Fill(bytes);
                File.WriteAllBytes(rbxIdPath, bytes);
                modifiedFiles++;
                randomizedIds++;
            }
            catch
            {
            }

            try
            {
                using var retentionKey = Registry.CurrentUser.OpenSubKey(@"Software\Roblox\Retention", writable: true);
                if (retentionKey != null)
                {
                    foreach (var valName in retentionKey.GetValueNames())
                    {
                        if (valName.Contains("ID", StringComparison.OrdinalIgnoreCase) ||
                            valName.Contains("Session", StringComparison.OrdinalIgnoreCase))
                        {
                            retentionKey.SetValue(valName, Guid.NewGuid().ToString("D"));
                            randomizedIds++;
                        }
                    }
                }
            }
            catch
            {
            }
        }

        if (runCleaner && Directory.Exists(robloxRoot))
        {
            foreach (var dirName in new[] { "logs", "tmp-capture-storage", "Downloads", "OTA" })
            {
                cleanedItems += ClearDirectoryContents(Path.Combine(robloxRoot, dirName));
            }

            cleanedItems += ClearDirectoryContents(Path.Combine(Path.GetTempPath(), "Roblox"));

            if (Directory.Exists(localStorageDir))
            {
                foreach (var pattern in new[] { "memProfStorage*.json" })
                {
                    cleanedItems += DeleteMatchingFiles(localStorageDir, pattern);
                }
            }

            cleanedItems += DeleteMatchingFiles(robloxRoot, "rbx-storage.db*");
        }

        var parts = new List<string>();
        if (randomizedIds > 0) parts.Add($"{randomizedIds} IDs spoofed");
        if (modifiedFiles > 0) parts.Add($"{modifiedFiles} files updated");
        if (cleanedItems > 0) parts.Add($"{cleanedItems} caches cleaned");
        if (closedRoblox) parts.Add("Roblox closed");
        var summary = parts.Count > 0 ? string.Join(" · ", parts) : "Roblox telemetry already clean";

        return new SpoofResult(true, closedRoblox, modifiedFiles, randomizedIds, cleanedItems, summary);
    }

    private static int ClearDirectoryContents(string dir)
    {
        if (!Directory.Exists(dir)) return 0;
        int count = 0;
        try
        {
            foreach (var file in Directory.GetFiles(dir, "*", SearchOption.TopDirectoryOnly))
            {
                try { File.Delete(file); count++; } catch { }
            }
            foreach (var sub in Directory.GetDirectories(dir, "*", SearchOption.TopDirectoryOnly))
            {
                try { Directory.Delete(sub, true); count++; } catch { }
            }
        }
        catch
        {
        }
        return count;
    }

    private static int DeleteMatchingFiles(string dir, string pattern)
    {
        if (!Directory.Exists(dir)) return 0;
        int count = 0;
        try
        {
            foreach (var file in Directory.GetFiles(dir, pattern, SearchOption.TopDirectoryOnly))
            {
                try { File.Delete(file); count++; } catch { }
            }
        }
        catch
        {
        }
        return count;
    }

    private static string RandomDigits(int length)
    {
        var chars = new char[length];
        chars[0] = (char)('1' + RandomNumberGenerator.GetInt32(9));
        for (int i = 1; i < length; i++)
        {
            chars[i] = (char)('0' + RandomNumberGenerator.GetInt32(10));
        }
        return new string(chars);
    }

    private static string RandomIntString(int minInclusive, int maxExclusive)
    {
        return RandomNumberGenerator.GetInt32(minInclusive, maxExclusive).ToString();
    }

    private static string RandomUInt64String()
    {
        var bytes = new byte[8];
        RandomNumberGenerator.Fill(bytes);
        ulong val = BitConverter.ToUInt64(bytes, 0);
        if (val < 1_000_000_000_000_000_000UL)
        {
            val += 10_000_000_000_000_000_000UL;
        }
        return val.ToString();
    }

    private static string RandomHex(int length)
    {
        var bytes = new byte[(length + 1) / 2];
        RandomNumberGenerator.Fill(bytes);
        return Convert.ToHexString(bytes).ToLowerInvariant()[..length];
    }
}

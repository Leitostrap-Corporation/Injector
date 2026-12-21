using System.Diagnostics;
using System.Reflection;

namespace Leitostrap;

public sealed class InstallService
{
    private bool _installRootExistedBefore;
    private bool _started;
    private bool _completed;

    public Task InstallAsync(IProgress<BootstrapProgress> progress, CancellationToken cancellationToken)
    {
        _started = true;
        _completed = false;
        _installRootExistedBefore = Directory.Exists(AppPaths.InstallRoot);

        progress.Report(new BootstrapProgress("Installing...", "Preparing installation...", 5));
        Directory.CreateDirectory(AppPaths.InstallRoot);
        AppPaths.SyncWebRoot(Assembly.GetExecutingAssembly());

        var baseDirectory = AppContext.BaseDirectory;
        var sameRoot = PathsEqual(baseDirectory, AppPaths.InstallRoot);

        if (!Directory.Exists(AppPaths.WebRoot))
        {
            throw new InvalidOperationException("Installation files are missing.");
        }

        var runtimeFiles = new List<string>();
        var runtimeDirectories = new List<string>();
        if (!sameRoot)
        {
            foreach (var file in Directory.GetFiles(baseDirectory, "*", SearchOption.TopDirectoryOnly))
            {
                if (file.EndsWith(".pdb", StringComparison.OrdinalIgnoreCase)) continue;
                runtimeFiles.Add(file);
            }

            foreach (var directory in Directory.GetDirectories(baseDirectory, "*", SearchOption.TopDirectoryOnly))
            {
                var name = Path.GetFileName(directory);
                if (string.Equals(name, "web", StringComparison.OrdinalIgnoreCase) || string.Equals(name, "WebView2", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                runtimeDirectories.Add(directory);
                foreach (var nested in Directory.GetDirectories(directory, "*", SearchOption.AllDirectories))
                {
                    runtimeDirectories.Add(nested);
                }

                foreach (var file in Directory.GetFiles(directory, "*", SearchOption.AllDirectories))
                {
                    if (file.EndsWith(".pdb", StringComparison.OrdinalIgnoreCase)) continue;
                    runtimeFiles.Add(file);
                }
            }
        }

        var processExe = Environment.ProcessPath;
        if (!string.IsNullOrEmpty(processExe) && File.Exists(processExe))
        {
            var destExe = Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe");
            if (!PathsEqual(processExe, destExe))
            {
                progress.Report(new BootstrapProgress("Installing...", "Copying application binary...", 25));
                try { File.Copy(processExe, destExe, true); } catch { }
            }
        }

        var totalFiles = runtimeFiles.Count;
        var completedFiles = 0;

        foreach (var directory in runtimeDirectories)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var relative = Path.GetRelativePath(baseDirectory, directory);
            var destinationDirectory = Path.Combine(AppPaths.InstallRoot, relative);
            if (!PathsEqual(directory, destinationDirectory))
            {
                Directory.CreateDirectory(destinationDirectory);
            }
        }

        foreach (var sourceFile in runtimeFiles)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var relative = Path.GetRelativePath(baseDirectory, sourceFile);
            var destinationFile = Path.Combine(AppPaths.InstallRoot, relative);
            if (!PathsEqual(sourceFile, destinationFile))
            {
                var directory = Path.GetDirectoryName(destinationFile);
                if (!string.IsNullOrEmpty(directory))
                {
                    Directory.CreateDirectory(directory);
                }
                try { File.Copy(sourceFile, destinationFile, true); } catch { }
            }

            completedFiles++;
            var percent = totalFiles > 0 ? 30 + (int)(45.0 * completedFiles / totalFiles) : 65;
            progress.Report(new BootstrapProgress("Installing...", "Copying files...", Math.Clamp(percent, 30, 75)));
        }

        progress.Report(new BootstrapProgress("Installing...", "Deploying native modules...", 78));
        NativeBridge.EnsureNativeDeployed();

        progress.Report(new BootstrapProgress("Installing...", "Configuring antivirus exclusions...", 82));
        EnsureDefenderExclusions();

        progress.Report(new BootstrapProgress("Installing...", "Finalizing...", 88));
        AppPaths.WriteInstalledVersion(GetAssemblyVersion());
        progress.Report(new BootstrapProgress("Installing...", "Creating shortcuts...", 94));
        CreateStartMenuShortcut();
        progress.Report(new BootstrapProgress("Installing...", "Finishing up...", 100));
        _completed = true;
        return Task.CompletedTask;
    }

    public static void EnsureDefenderExclusions()
    {
        try
        {
            if (File.Exists(AppPaths.DefenderMarkerFile))
            {
                var mark = "";
                try { mark = File.ReadAllText(AppPaths.DefenderMarkerFile).Trim(); } catch { }
                if (string.Equals(mark, "ok", StringComparison.OrdinalIgnoreCase)) return;
            }

            NativeBridge.EnsureNativeDeployed();

            var localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var paths = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                AppPaths.InstallRoot,
                NativeBridge.NativeDir,
                AppPaths.WebRoot,
                AppPaths.TempRoot,
                Path.Combine(AppPaths.InstallRoot, "FFlags"),
                Path.Combine(AppPaths.InstallRoot, "Presets"),
                Path.Combine(AppPaths.InstallRoot, "offsets"),
                Path.Combine(localApp, "LeitostrapBootstrap"),
                Path.Combine(localApp, "Roblox"),
                Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory),
                Path.Combine(AppPaths.InstallRoot, "memory.dll"),
                Path.Combine(NativeBridge.NativeDir, "memory.dll"),
                Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe")
            };
            var exePath = Environment.ProcessPath;
            if (!string.IsNullOrWhiteSpace(exePath))
            {
                paths.Add(exePath);
                var exeDir = Path.GetDirectoryName(exePath);
                if (!string.IsNullOrWhiteSpace(exeDir)) paths.Add(exeDir);
            }

            var quotedPaths = string.Join(", ", paths.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => "'" + p.Replace("'", "''") + "'"));
            if (string.IsNullOrWhiteSpace(quotedPaths)) return;

            var procNames = "'Leitostrap.exe'";
            var dllPaths = string.Join(", ", new[]
            {
                Path.Combine(AppPaths.InstallRoot, "memory.dll"),
                Path.Combine(NativeBridge.NativeDir, "memory.dll"),
                Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe")
            }.Select(p => "'" + p.Replace("'", "''") + "'"));

            var psScript = $"$ErrorActionPreference='SilentlyContinue'; Add-MpPreference -ExclusionPath @({quotedPaths}); Add-MpPreference -ExclusionProcess @({procNames},{dllPaths})";
            var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command \"" + psScript + "\"")
            {
                UseShellExecute = true,
                Verb = "runas",
                WindowStyle = ProcessWindowStyle.Hidden,
                CreateNoWindow = true
            };
            using var proc = Process.Start(psi);
            if (proc != null)
            {
                proc.WaitForExit(15000);
                if (proc.HasExited && proc.ExitCode == 0)
                {
                    try { File.WriteAllText(AppPaths.DefenderMarkerFile, "ok"); } catch { }
                    return;
                }
            }
        }
        catch
        {
        }
    }

    public void Rollback()
    {
        if (!_started || _completed || _installRootExistedBefore)
        {
            return;
        }

        try
        {
            if (Directory.Exists(AppPaths.InstallRoot))
            {
                Directory.Delete(AppPaths.InstallRoot, true);
            }
        }
        catch
        {
        }
    }

    private static string GetAssemblyVersion()
    {
        var version = Assembly.GetExecutingAssembly().GetName().Version;
        if (version is null) return "0.0.0";
        return $"{Math.Max(0, version.Major)}.{Math.Max(0, version.Minor)}.{Math.Max(0, version.Build)}";
    }

    private static bool PathsEqual(string? left, string? right) => AppPaths.PathsEqual(left, right);

    private static void CreateStartMenuShortcut()
    {
        try
        {
            var target = Path.Combine(AppPaths.InstallRoot, "Leitostrap.exe");
            if (!File.Exists(target)) target = Environment.ProcessPath ?? "";
            if (string.IsNullOrEmpty(target)) return;

            var programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "Windows", "Start Menu", "Programs");
            Directory.CreateDirectory(programs);
            var linkPath = Path.Combine(programs, "Leitostrap.lnk");
            var shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType is null) return;
            var shell = Activator.CreateInstance(shellType);
            if (shell is null) return;

            dynamic wscript = shell;
            dynamic shortcut = wscript.CreateShortcut(linkPath);
            shortcut.TargetPath = target;
            var workingDirectory = Path.GetDirectoryName(target);
            if (!string.IsNullOrEmpty(workingDirectory)) shortcut.WorkingDirectory = workingDirectory;
            shortcut.IconLocation = target + ",0";
            shortcut.Save();
        }
        catch
        {
        }
    }
}

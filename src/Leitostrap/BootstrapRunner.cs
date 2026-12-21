using System.Diagnostics;

namespace Leitostrap;

public sealed record BootstrapProgress(string Title, string Description, int? Percent);

public enum BootstrapOutcome { Launch, Cancelled }

public sealed class BootstrapRunner
{
    public event EventHandler<BootstrapProgress>? ProgressChanged;

    public async Task<BootstrapOutcome> RunAsync(CancellationToken cancellationToken)
    {
        IProgress<BootstrapProgress> progress = new Progress<BootstrapProgress>(p => ProgressChanged?.Invoke(this, p));
        try
        {
            var updates = new UpdateService();
            var remoteTask = updates.CheckRemoteAsync(cancellationToken);

            if (string.IsNullOrWhiteSpace(AppPaths.ReadInstalledVersion()))
            {
                var remoteFirst = await remoteTask;
                var lockCheck = await updates.CheckVersionLockAsync(remoteFirst, cancellationToken);
                if (lockCheck.IsOutdated)
                {
                    if (remoteFirst.Available && remoteFirst.PackageUrl is not null)
                    {
                        await updates.ApplyAsync(remoteFirst, progress, cancellationToken);
                        return BootstrapOutcome.Launch;
                    }
                    MessageBox.Show(
                        $"This version of Leitostrap (V{UpdateService.GetAssemblyVersion()}) is outdated.\nMinimum required version: V{lockCheck.RequiredVersion}.\nPlease download the latest release from GitHub.",
                        "Leitostrap Update Required",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning);
                    return BootstrapOutcome.Cancelled;
                }

                progress.Report(new BootstrapProgress("Installing...", "Preparing installation...", 0));
                var install = new InstallService();
                try
                {
                    await install.InstallAsync(progress, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    install.Rollback();
                    return BootstrapOutcome.Cancelled;
                }

                return BootstrapOutcome.Launch;
            }

            progress.Report(new BootstrapProgress("Checking Updates...", "Checking for the latest version...", 20));
            var bundled = updates.CheckBundled();
            if (bundled.Available)
            {
                await updates.ApplyAsync(bundled, progress, cancellationToken);
                return BootstrapOutcome.Launch;
            }

            await Task.WhenAll(remoteTask, Task.Delay(500, cancellationToken));
            var remote = remoteTask.Result;
            var lockInfo = await updates.CheckVersionLockAsync(remote, cancellationToken);

            if (remote.Available)
            {
                await updates.ApplyAsync(remote, progress, cancellationToken);
                return BootstrapOutcome.Launch;
            }

            if (lockInfo.IsOutdated)
            {
                if (!string.IsNullOrEmpty(lockInfo.InstalledExePath) &&
                    !AppPaths.PathsEqual(Environment.ProcessPath, lockInfo.InstalledExePath) &&
                    File.Exists(lockInfo.InstalledExePath))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo(lockInfo.InstalledExePath) { UseShellExecute = true });
                    }
                    catch
                    {
                    }
                    return BootstrapOutcome.Cancelled;
                }

                MessageBox.Show(
                    $"This version of Leitostrap (V{UpdateService.GetAssemblyVersion()}) is no longer supported.\nVersion V{lockInfo.RequiredVersion} or newer is required.",
                    "Leitostrap Update Required",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning);
                return BootstrapOutcome.Cancelled;
            }

            progress.Report(new BootstrapProgress("Starting Leitostrap...", "Up to date!", 100));
            await Task.Delay(250, cancellationToken);
            return BootstrapOutcome.Launch;
        }
        catch (OperationCanceledException)
        {
            return BootstrapOutcome.Cancelled;
        }
    }
}

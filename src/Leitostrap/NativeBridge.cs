using System.Runtime.InteropServices;
using System.Text;

namespace Leitostrap;

internal static class NativeBridge
{
    private const string MemoryDll = "memory.dll";

    private static readonly object Gate = new();
    private static bool _deployChecked;

    private static IntPtr _memoryModule = IntPtr.Zero;
    private static bool _memoryResolveAttempted;

    private static LSInitializeFn? _lsInitialize;
    private static LSAttachFn? _lsAttach;
    private static LSAttachPidFn? _lsAttachPid;
    private static LSDetachFn? _lsDetach;
    private static LSApplyFlagsFn? _lsApplyFlags;
    private static LSStartWatchdogFn? _lsStartWatchdog;
    private static LSStopWatchdogFn? _lsStopWatchdog;
    private static LSStatusFn? _lsStatus;
    private static LSPollLogFn? _lsPollLog;
    private static LSGetTelemetryFn? _lsGetTelemetry;

    public static string NativeDir => Path.Combine(AppPaths.InstallRoot, "native");

    public static void StageInProcessFlags(string fflagsJson)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            File.WriteAllText(Path.Combine(AppPaths.InstallRoot, "inprocess_flags.json"), fflagsJson);
        }
        catch
        {
        }
    }

    public static string? FindNativeTool(string name)
    {
        foreach (var dir in new[] { NativeDir, Path.Combine(AppContext.BaseDirectory, "native"), AppContext.BaseDirectory })
        {
            var path = Path.Combine(dir, name);
            if (File.Exists(path)) return path;
        }
        return null;
    }

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSInitializeFn();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSAttachFn();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSAttachPidFn(uint pid);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate void LSDetachFn();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSApplyFlagsFn([MarshalAs(UnmanagedType.LPUTF8Str)] string json);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSStartWatchdogFn([MarshalAs(UnmanagedType.LPUTF8Str)] string json);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSStopWatchdogFn();

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSStatusFn(StringBuilder buffer, int bufferSize);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSPollLogFn(StringBuilder buffer, int bufferSize);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int LSGetTelemetryFn(StringBuilder buffer, int bufferSize);

    public static void EnsureNativeDeployed() => EnsureDeployed();

    private static void CleanupObsoleteBinaries()
    {
        var obsolete = new[] { "sky.dll", "driver.dll", "LeitostrapInject.exe", "fflags_gui.exe" };
        foreach (var dir in new[] { NativeDir, AppPaths.InstallRoot })
        {
            foreach (var name in obsolete)
            {
                try
                {
                    var target = Path.Combine(dir, name);
                    if (File.Exists(target)) File.Delete(target);
                }
                catch
                {
                }
            }
        }
    }

    private static void EnsureDeployed()
    {
        if (_deployChecked) return;
        lock (Gate)
        {
            if (_deployChecked) return;
            try
            {
                Directory.CreateDirectory(AppPaths.InstallRoot);
                Directory.CreateDirectory(NativeDir);
                CleanupObsoleteBinaries();

                var source = Path.Combine(AppContext.BaseDirectory, "native");
                if (Directory.Exists(source))
                {
                    var srcFile = Path.Combine(source, MemoryDll);
                    if (File.Exists(srcFile))
                    {
                        var dst = Path.Combine(NativeDir, MemoryDll);
                        if (!File.Exists(dst) ||
                            File.GetLastWriteTimeUtc(srcFile) > File.GetLastWriteTimeUtc(dst) ||
                            new FileInfo(srcFile).Length != new FileInfo(dst).Length)
                        {
                            try { File.Copy(srcFile, dst, true); } catch { }
                        }
                    }
                }

                var asm = typeof(NativeBridge).Assembly;
                const string resName = "native/memory.dll";
                using (var stream = asm.GetManifestResourceStream(resName))
                {
                    if (stream is not null)
                    {
                        var dst = Path.Combine(NativeDir, MemoryDll);
                        if (!File.Exists(dst) || new FileInfo(dst).Length != stream.Length)
                        {
                            try
                            {
                                using var fs = new FileStream(dst, FileMode.Create, FileAccess.Write, FileShare.Read);
                                stream.CopyTo(fs);
                            }
                            catch
                            {
                            }
                        }
                    }
                }

                var memoryNative = Path.Combine(NativeDir, MemoryDll);
                if (File.Exists(memoryNative))
                {
                    var memoryDst = Path.Combine(AppPaths.InstallRoot, MemoryDll);
                    try
                    {
                        if (!File.Exists(memoryDst) ||
                            File.GetLastWriteTimeUtc(memoryNative) > File.GetLastWriteTimeUtc(memoryDst) ||
                            new FileInfo(memoryNative).Length != new FileInfo(memoryDst).Length)
                        {
                            File.Copy(memoryNative, memoryDst, true);
                        }
                    }
                    catch
                    {
                    }
                }
            }
            catch
            {
            }
            _deployChecked = true;
        }
    }

    private static IntPtr LoadModule(string dllName, ref bool resolveAttempted, ref IntPtr module)
    {
        EnsureDeployed();
        if (module != IntPtr.Zero) return module;
        if (resolveAttempted) return IntPtr.Zero;
        resolveAttempted = true;

        foreach (var dir in new[] { NativeDir, AppPaths.InstallRoot, Path.Combine(AppContext.BaseDirectory, "native") })
        {
            var path = Path.Combine(dir, dllName);
            if (!File.Exists(path)) continue;
            module = LoadLibraryW(path);
            if (module != IntPtr.Zero) break;
        }
        return module;
    }

    private static T? Resolve<T>(IntPtr module, string name) where T : Delegate
    {
        if (module == IntPtr.Zero) return null;
        var proc = GetProcAddress(module, name);
        if (proc == IntPtr.Zero) return null;
        return Marshal.GetDelegateForFunctionPointer<T>(proc);
    }

    private static IntPtr MemoryModule
    {
        get
        {
            lock (Gate)
            {
                if (!_memoryResolveAttempted || _memoryModule == IntPtr.Zero)
                {
                    bool pending = !_memoryResolveAttempted;
                    _memoryModule = LoadModule(MemoryDll, ref _memoryResolveAttempted, ref _memoryModule);
                    if (pending && _memoryModule != IntPtr.Zero)
                    {
                        _lsInitialize = Resolve<LSInitializeFn>(_memoryModule, "LS_Initialize");
                        _lsAttach = Resolve<LSAttachFn>(_memoryModule, "LS_Attach");
                        _lsAttachPid = Resolve<LSAttachPidFn>(_memoryModule, "LS_AttachPid");
                        _lsDetach = Resolve<LSDetachFn>(_memoryModule, "LS_Detach");
                        _lsApplyFlags = Resolve<LSApplyFlagsFn>(_memoryModule, "LS_ApplyFlagsJson");
                        _lsStartWatchdog = Resolve<LSStartWatchdogFn>(_memoryModule, "LS_StartWatchdog");
                        _lsStopWatchdog = Resolve<LSStopWatchdogFn>(_memoryModule, "LS_StopWatchdog");
                        _lsStatus = Resolve<LSStatusFn>(_memoryModule, "LS_GetStatusJson");
                        _lsPollLog = Resolve<LSPollLogFn>(_memoryModule, "LS_PollLog");
                        _lsGetTelemetry = Resolve<LSGetTelemetryFn>(_memoryModule, "LS_GetTelemetryJson");
                    }
                }
                return _memoryModule;
            }
        }
    }

    public static bool MemoryAvailable()
    {
        lock (Gate)
        {
            return MemoryModule != IntPtr.Zero && _lsApplyFlags != null;
        }
    }

    public static int MemoryInitialize()
    {
        lock (Gate)
        {
            return MemoryModule != IntPtr.Zero && _lsInitialize != null ? _lsInitialize.Invoke() : 0;
        }
    }

    public static int MemoryAttach()
    {
        lock (Gate)
        {
            return MemoryModule != IntPtr.Zero && _lsAttach != null ? _lsAttach.Invoke() : 0;
        }
    }

    public static int MemoryAttachPid(int pid)
    {
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero) return 0;
            if (_lsAttachPid != null && pid > 0) return _lsAttachPid.Invoke((uint)pid);
            return _lsAttach != null ? _lsAttach.Invoke() : 0;
        }
    }

    public static void MemoryDetach()
    {
        lock (Gate)
        {
            if (MemoryModule != IntPtr.Zero && _lsDetach != null) _lsDetach.Invoke();
        }
    }

    public static int MemoryApplyFlags(string fflagsJson)
    {
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero || _lsApplyFlags == null) return 0;
            try
            {
                return _lsApplyFlags.Invoke(fflagsJson);
            }
            catch
            {
                return 0;
            }
        }
    }

    public static int MemoryStartWatchdog(string fflagsJson)
    {
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero || _lsStartWatchdog == null) return 0;
            try
            {
                return _lsStartWatchdog.Invoke(fflagsJson);
            }
            catch
            {
                return 0;
            }
        }
    }

    public static void MemoryStopWatchdog()
    {
        lock (Gate)
        {
            if (MemoryModule != IntPtr.Zero && _lsStopWatchdog != null) _lsStopWatchdog.Invoke();
        }
    }

    public static string MemoryStatus()
    {
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero || _lsStatus == null) return "";
            try
            {
                var buffer = new StringBuilder(1024);
                return _lsStatus.Invoke(buffer, buffer.Capacity) != 0 ? buffer.ToString() : "";
            }
            catch
            {
                return "";
            }
        }
    }

    public static List<string> DrainMemoryLog(int max = 32)
    {
        var lines = new List<string>();
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero || _lsPollLog == null) return lines;
            try
            {
                for (int i = 0; i < max; i++)
                {
                    var buffer = new StringBuilder(1024);
                    if (_lsPollLog.Invoke(buffer, buffer.Capacity) == 0) break;
                    var line = buffer.ToString();
                    if (string.IsNullOrEmpty(line)) break;
                    lines.Add(line);
                }
            }
            catch
            {
            }
        }
        return lines;
    }

    public static string MemoryGetTelemetryJson()
    {
        lock (Gate)
        {
            if (MemoryModule == IntPtr.Zero || _lsGetTelemetry == null) return "";
            try
            {
                var buffer = new StringBuilder(512);
                return _lsGetTelemetry.Invoke(buffer, buffer.Capacity) != 0 ? buffer.ToString() : "";
            }
            catch
            {
                return "";
            }
        }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadLibraryW(string lpFileName);

    [DllImport("kernel32.dll", CharSet = CharSet.Ansi, SetLastError = true, ExactSpelling = true)]
    private static extern IntPtr GetProcAddress(IntPtr hModule, string lpProcName);
}

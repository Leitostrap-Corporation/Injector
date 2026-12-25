using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Leitostrap;

internal sealed class LagSwitchService : IDisposable
{
    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    private const int WhKeyboardLl = 13;
    private const int WmKeyDown = 0x0100;
    private const int WmKeyUp = 0x0101;
    private const int WmSysKeyDown = 0x0104;
    private const int WmSysKeyUp = 0x0105;
    private const uint ProcessSuspendResume = 0x0800;

    [StructLayout(LayoutKind.Sequential)]
    private struct KbdLlHookStruct
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    private readonly object _sync = new();
    private readonly List<int> _suspendedPids = new();
    private HookProc? _hookDelegate;
    private IntPtr _hookHandle = IntPtr.Zero;
    private CancellationTokenSource? _autoResumeCts;

    private bool _enabled;
    private bool _active;
    private string _mode = "toggle";
    private int _durationMs = 450;
    private bool _infinite;
    private bool _allInstances = true;
    private int _hotkeyVk = 0x70;
    private bool _holdDown;

    public event Action<bool>? StateChanged;

    public bool IsActive { get { lock (_sync) return _active; } }

    public void UpdateConfig(bool enabled, string mode, int durationMs, bool infinite, bool allInstances, int hotkeyVk)
    {
        lock (_sync)
        {
            _enabled = enabled;
            _mode = string.Equals(mode, "hold", StringComparison.OrdinalIgnoreCase) ? "hold" : "toggle";
            _durationMs = Math.Clamp(durationMs, 50, 1000);
            _infinite = infinite;
            _allInstances = allInstances;
            _hotkeyVk = hotkeyVk > 0 ? hotkeyVk : 0x70;

            if (_enabled && _hookHandle == IntPtr.Zero)
            {
                InstallHook();
            }
            else if (!_enabled)
            {
                ResumeAllLocked();
                UninstallHook();
            }
        }
    }

    public void TriggerManual(bool freeze)
    {
        lock (_sync)
        {
            if (freeze) ActivateLocked();
            else ResumeAllLocked();
        }
    }

    public void Dispose()
    {
        lock (_sync)
        {
            ResumeAllLocked();
            UninstallHook();
        }
    }

    private void InstallHook()
    {
        _hookDelegate = HookCallback;
        using var curProc = Process.GetCurrentProcess();
        using var curMod = curProc.MainModule;
        IntPtr hMod = curMod != null ? GetModuleHandle(curMod.ModuleName) : IntPtr.Zero;
        _hookHandle = SetWindowsHookEx(WhKeyboardLl, _hookDelegate, hMod, 0);
    }

    private void UninstallHook()
    {
        if (_hookHandle != IntPtr.Zero)
        {
            UnhookWindowsHookEx(_hookHandle);
            _hookHandle = IntPtr.Zero;
        }
        _hookDelegate = null;
    }

    private IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && _enabled)
        {
            int msg = wParam.ToInt32();
            var info = Marshal.PtrToStructure<KbdLlHookStruct>(lParam);
            if ((int)info.vkCode == _hotkeyVk)
            {
                bool isDown = msg == WmKeyDown || msg == WmSysKeyDown;
                bool isUp = msg == WmKeyUp || msg == WmSysKeyUp;

                if (_mode == "hold")
                {
                    if (isDown && !_holdDown)
                    {
                        _holdDown = true;
                        lock (_sync) ActivateLocked();
                    }
                    else if (isUp && _holdDown)
                    {
                        _holdDown = false;
                        lock (_sync) ResumeAllLocked();
                    }
                }
                else
                {
                    if (isDown && !_holdDown)
                    {
                        _holdDown = true;
                        lock (_sync)
                        {
                            if (_active) ResumeAllLocked();
                            else ActivateLocked();
                        }
                    }
                    else if (isUp)
                    {
                        _holdDown = false;
                    }
                }
            }
        }
        return CallNextHookEx(_hookHandle, nCode, wParam, lParam);
    }

    private void ActivateLocked()
    {
        CancelAutoResume();
        if (_active) return;

        var procs = Process.GetProcessesByName("RobloxPlayerBeta");
        if (procs.Length == 0) return;

        var targets = _allInstances ? procs : new[] { procs[0] };
        int count = 0;
        foreach (var p in targets)
        {
            try
            {
                if (p.HasExited) continue;
                var h = OpenProcess(ProcessSuspendResume, false, (uint)p.Id);
                if (h != IntPtr.Zero)
                {
                    if (NtSuspendProcess(h) == 0)
                    {
                        _suspendedPids.Add(p.Id);
                        count++;
                    }
                    CloseHandle(h);
                }
            }
            catch
            {
            }
        }
        foreach (var p in procs)
        {
            try { p.Dispose(); } catch { }
        }

        if (count > 0)
        {
            _active = true;
            StateChanged?.Invoke(true);

            if (_mode == "toggle" && !_infinite)
            {
                var cts = new CancellationTokenSource();
                _autoResumeCts = cts;
                int waitMs = _durationMs;
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await Task.Delay(waitMs, cts.Token);
                        lock (_sync) ResumeAllLocked();
                    }
                    catch
                    {
                    }
                }, cts.Token);
            }
        }
    }

    private void ResumeAllLocked()
    {
        CancelAutoResume();
        if (_suspendedPids.Count == 0 && !_active) return;

        foreach (var pid in _suspendedPids)
        {
            try
            {
                var h = OpenProcess(ProcessSuspendResume, false, (uint)pid);
                if (h != IntPtr.Zero)
                {
                    NtResumeProcess(h);
                    CloseHandle(h);
                }
            }
            catch
            {
            }
        }
        _suspendedPids.Clear();

        if (_active)
        {
            _active = false;
            StateChanged?.Invoke(false);
        }
    }

    private void CancelAutoResume()
    {
        try
        {
            _autoResumeCts?.Cancel();
            _autoResumeCts?.Dispose();
        }
        catch
        {
        }
        _autoResumeCts = null;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("ntdll.dll")]
    private static extern int NtSuspendProcess(IntPtr ProcessHandle);

    [DllImport("ntdll.dll")]
    private static extern int NtResumeProcess(IntPtr ProcessHandle);
}

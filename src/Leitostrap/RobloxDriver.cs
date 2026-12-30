using System.Runtime.InteropServices;
using System.Text;

namespace Leitostrap;

internal sealed class RobloxDriver : IDisposable
{
    private const uint ProcessAllAccess = 0x1F0FFF;
    private const uint StillActive = 259;
    private const uint Th32csSnapProcess = 0x00000002;
    private const uint Th32csSnapModule = 0x00000008;
    private const uint Th32csSnapModule32 = 0x00000010;
    private const uint MemCommit = 0x1000;
    private const uint MemReserve = 0x2000;
    private const uint MemRelease = 0x8000;
    private const uint PageExecuteReadWrite = 0x40;

    [StructLayout(LayoutKind.Sequential)]
    private struct ObjectAttributes
    {
        public int Length;
        public IntPtr RootDirectory;
        public IntPtr ObjectName;
        public uint Attributes;
        public IntPtr SecurityDescriptor;
        public IntPtr SecurityQualityOfService;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ClientId
    {
        public IntPtr UniqueProcess;
        public IntPtr UniqueThread;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct ProcessEntry32W
    {
        public uint dwSize;
        public uint cntUsage;
        public uint th32ProcessID;
        public IntPtr th32DefaultHeapID;
        public uint th32ModuleID;
        public uint cntThreads;
        public uint th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string szExeFile;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct ModuleEntry32W
    {
        public uint dwSize;
        public uint th32ModuleID;
        public uint th32ProcessID;
        public uint GlblcntUsage;
        public uint ProccntUsage;
        public IntPtr modBaseAddr;
        public uint modBaseSize;
        public IntPtr hModule;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string szModule;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string szExePath;
    }

    [DllImport("ntdll.dll")]
    private static extern int NtOpenProcess(out IntPtr processHandle, uint desiredAccess, ref ObjectAttributes objectAttributes, ref ClientId clientId);

    [DllImport("ntdll.dll")]
    private static extern int NtReadVirtualMemory(IntPtr processHandle, IntPtr baseAddress, IntPtr buffer, nuint numberOfBytesToRead, out nuint numberOfBytesRead);

    [DllImport("ntdll.dll")]
    private static extern int NtWriteVirtualMemory(IntPtr processHandle, IntPtr baseAddress, IntPtr buffer, nuint numberOfBytesToWrite, out nuint numberOfBytesWritten);

    [DllImport("ntdll.dll")]
    private static extern int NtAllocateVirtualMemory(IntPtr processHandle, ref IntPtr baseAddress, UIntPtr zeroBits, ref nuint regionSize, uint allocationType, uint protect);

    [DllImport("ntdll.dll")]
    private static extern int NtFreeVirtualMemory(IntPtr processHandle, ref IntPtr baseAddress, ref nuint regionSize, uint freeType);

    [DllImport("ntdll.dll")]
    private static extern int NtProtectVirtualMemory(IntPtr processHandle, ref IntPtr baseAddress, ref nuint regionSize, uint newProtect, out uint oldProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetExitCodeProcess(IntPtr hProcess, out uint lpExitCode);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr CreateToolhelp32Snapshot(uint dwFlags, uint th32ProcessID);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Process32FirstW(IntPtr hSnapshot, ref ProcessEntry32W lppe);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Process32NextW(IntPtr hSnapshot, ref ProcessEntry32W lppe);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Module32FirstW(IntPtr hSnapshot, ref ModuleEntry32W lpme);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Module32NextW(IntPtr hSnapshot, ref ModuleEntry32W lpme);

    private IntPtr _handle;
    private uint _pid;
    private ulong _moduleBase;

    public uint Pid => _pid;
    public ulong ModuleBase => _moduleBase;
    public bool IsAttached => CheckAttached();

    private bool CheckAttached()
    {
        if (_handle == IntPtr.Zero || _pid == 0) return false;
        if (!GetExitCodeProcess(_handle, out var code) || code != StillActive)
        {
            Detach();
            return false;
        }
        return true;
    }

    public bool Attach(string processName = "RobloxPlayerBeta.exe")
    {
        if (CheckAttached())
        {
            if (_moduleBase == 0) _moduleBase = FindModuleBase(_pid, processName);
            return _moduleBase != 0;
        }

        uint newPid = FindProcessPidByName(processName);
        if (newPid == 0) return false;

        var oa = new ObjectAttributes { Length = Marshal.SizeOf<ObjectAttributes>() };
        var cid = new ClientId { UniqueProcess = (IntPtr)newPid };
        IntPtr h = IntPtr.Zero;
        int st = NtOpenProcess(out h, ProcessAllAccess, ref oa, ref cid);
        if (st != 0 || h == IntPtr.Zero)
        {
            h = OpenProcess(ProcessAllAccess, false, newPid);
            if (h == IntPtr.Zero) return false;
        }

        _handle = h;
        _pid = newPid;
        _moduleBase = FindModuleBase(_pid, processName);
        if (_moduleBase == 0)
        {
            Detach();
            return false;
        }
        return true;
    }

    public void Detach()
    {
        if (_handle != IntPtr.Zero)
        {
            CloseHandle(_handle);
            _handle = IntPtr.Zero;
        }
        _pid = 0;
        _moduleBase = 0;
    }

    private static uint FindProcessPidByName(string name)
    {
        IntPtr snap = CreateToolhelp32Snapshot(Th32csSnapProcess, 0);
        if (snap == IntPtr.Zero || snap == (IntPtr)(-1)) return 0;
        try
        {
            var pe = new ProcessEntry32W { dwSize = (uint)Marshal.SizeOf<ProcessEntry32W>() };
            if (!Process32FirstW(snap, ref pe)) return 0;
            do
            {
                if (string.Equals(pe.szExeFile, name, StringComparison.OrdinalIgnoreCase))
                    return pe.th32ProcessID;
            } while (Process32NextW(snap, ref pe));
        }
        finally
        {
            CloseHandle(snap);
        }
        return 0;
    }

    private static ulong FindModuleBase(uint pid, string moduleName)
    {
        IntPtr snap = CreateToolhelp32Snapshot(Th32csSnapModule | Th32csSnapModule32, pid);
        if (snap == IntPtr.Zero || snap == (IntPtr)(-1)) return 0;
        try
        {
            var me = new ModuleEntry32W { dwSize = (uint)Marshal.SizeOf<ModuleEntry32W>() };
            if (!Module32FirstW(snap, ref me)) return 0;
            do
            {
                if (string.Equals(me.szModule, moduleName, StringComparison.OrdinalIgnoreCase))
                    return (ulong)me.modBaseAddr;
            } while (Module32NextW(snap, ref me));
        }
        finally
        {
            CloseHandle(snap);
        }
        return 0;
    }

    public static bool IsValidPtr(ulong addr) => addr > 0x10000 && addr < 0x7FFFFFFFFFFF;

    public unsafe bool ReadBytes(ulong addr, Span<byte> buf)
    {
        if (_handle == IntPtr.Zero || !IsValidPtr(addr) || buf.Length == 0) return false;
        fixed (byte* p = buf)
        {
            int st = NtReadVirtualMemory(_handle, (IntPtr)addr, (IntPtr)p, (nuint)buf.Length, out var read);
            return st >= 0 && (int)read == buf.Length;
        }
    }

    public unsafe bool WriteBytes(ulong addr, ReadOnlySpan<byte> buf)
    {
        if (_handle == IntPtr.Zero || !IsValidPtr(addr) || buf.Length == 0) return false;
        fixed (byte* p = buf)
        {
            int st = NtWriteVirtualMemory(_handle, (IntPtr)addr, (IntPtr)p, (nuint)buf.Length, out var written);
            if (st >= 0 && (int)written == buf.Length) return true;
            IntPtr protBase = (IntPtr)addr;
            nuint protSize = (nuint)buf.Length;
            if (NtProtectVirtualMemory(_handle, ref protBase, ref protSize, PageExecuteReadWrite, out uint oldProt) == 0)
            {
                st = NtWriteVirtualMemory(_handle, (IntPtr)addr, (IntPtr)p, (nuint)buf.Length, out written);
                NtProtectVirtualMemory(_handle, ref protBase, ref protSize, oldProt, out _);
                return st >= 0 && (int)written == buf.Length;
            }
            return false;
        }
    }

    public bool ReadUInt64(ulong addr, out ulong val)
    {
        val = 0;
        Span<byte> b = stackalloc byte[8];
        if (!ReadBytes(addr, b)) return false;
        val = BitConverter.ToUInt64(b);
        return true;
    }

    public bool ReadInt32(ulong addr, out int val)
    {
        val = 0;
        Span<byte> b = stackalloc byte[4];
        if (!ReadBytes(addr, b)) return false;
        val = BitConverter.ToInt32(b);
        return true;
    }

    public bool ReadFloat(ulong addr, out float val)
    {
        val = 0;
        Span<byte> b = stackalloc byte[4];
        if (!ReadBytes(addr, b)) return false;
        val = BitConverter.ToSingle(b);
        return float.IsFinite(val);
    }

    public bool WriteByte(ulong addr, byte val) => WriteBytes(addr, new[] { val });
    public bool WriteInt32(ulong addr, int val) => WriteBytes(addr, BitConverter.GetBytes(val));
    public bool WriteUInt64(ulong addr, ulong val) => WriteBytes(addr, BitConverter.GetBytes(val));
    public bool WriteFloat(ulong addr, float val) => WriteBytes(addr, BitConverter.GetBytes(val));

    public bool WriteVec3(ulong addr, float x, float y, float z)
    {
        Span<byte> buf = stackalloc byte[12];
        BitConverter.TryWriteBytes(buf[..4], x);
        BitConverter.TryWriteBytes(buf.Slice(4, 4), y);
        BitConverter.TryWriteBytes(buf.Slice(8, 4), z);
        return WriteBytes(addr, buf);
    }

    public ulong Alloc(nuint size)
    {
        if (_handle == IntPtr.Zero || size == 0) return 0;
        IntPtr baseAddr = IntPtr.Zero;
        nuint allocSize = size;
        int st = NtAllocateVirtualMemory(_handle, ref baseAddr, UIntPtr.Zero, ref allocSize, MemReserve | MemCommit, PageExecuteReadWrite);
        return st >= 0 ? (ulong)baseAddr : 0;
    }

    public string? ReadRobloxString(ulong addr)
    {
        if (!IsValidPtr(addr)) return null;
        Span<byte> raw = stackalloc byte[32];
        if (!ReadBytes(addr, raw)) return null;
        int len = BitConverter.ToInt32(raw.Slice(0x10, 4));
        int cap = BitConverter.ToInt32(raw.Slice(0x18, 4));
        if (len <= 0 || len > 0x4000 || cap < len || cap > 0x10000) return null;
        if (cap >= 16 || len >= 16)
        {
            ulong ptr = BitConverter.ToUInt64(raw[..8]);
            if (!IsValidPtr(ptr)) return null;
            var buf = new byte[len];
            if (!ReadBytes(ptr, buf)) return null;
            return Encoding.UTF8.GetString(buf);
        }
        return Encoding.UTF8.GetString(raw[..len]);
    }

    public bool WriteRobloxString(ulong addr, string text)
    {
        if (!IsValidPtr(addr) || string.IsNullOrEmpty(text)) return false;

        int sizeOff = 0x10;
        int capOff = 0x18;
        if (!ReadInt32(addr + 0x10, out int a) || !ReadInt32(addr + 0x18, out int b)) return false;
        bool primary = a >= 0 && b >= a && b <= (1 << 20);
        bool swapped = b >= 0 && a >= b && a <= (1 << 20);
        if (!primary)
        {
            if (!swapped) return false;
            sizeOff = 0x18;
            capOff = 0x10;
        }

        if (!ReadInt32(addr + (ulong)sizeOff, out int oldSize) || !ReadInt32(addr + (ulong)capOff, out int oldCap)) return false;
        if (oldSize < 0 || oldCap < oldSize || oldCap > (1 << 20)) return false;

        var utf8 = Encoding.UTF8.GetBytes(text);
        var payload = new byte[utf8.Length + 1];
        Buffer.BlockCopy(utf8, 0, payload, 0, utf8.Length);

        ulong heap = 0;
        if (oldSize >= 16) ReadUInt64(addr, out heap);

        if (utf8.Length >= 16 && IsValidPtr(heap) && oldCap >= utf8.Length)
        {
            if (!WriteBytes(heap, payload)) return false;
            return WriteInt32(addr + (ulong)sizeOff, utf8.Length);
        }

        if (utf8.Length < 16)
        {
            if (!WriteBytes(addr, payload)) return false;
            WriteInt32(addr + (ulong)capOff, 15);
            WriteInt32(addr + (ulong)sizeOff, utf8.Length);
            return true;
        }

        ulong p = Alloc((nuint)(utf8.Length + 1));
        if (p == 0) return false;
        if (!WriteBytes(p, payload)) return false;
        WriteUInt64(addr, p);
        WriteInt32(addr + (ulong)capOff, utf8.Length);
        WriteInt32(addr + (ulong)sizeOff, utf8.Length);
        return true;
    }

    public void Dispose()
    {
        Detach();
    }
}

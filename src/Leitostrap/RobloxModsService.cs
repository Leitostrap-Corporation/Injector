namespace Leitostrap;

public sealed class RobloxModState
{
    public bool Korblox { get; set; }
    public bool Headless { get; set; }
}

internal sealed class RobloxModsService : IDisposable
{
    private readonly MemoryFFlagsService _memory;
    private readonly RobloxDriver _drv = new();
    private readonly System.Threading.Timer _loopTimer;
    private readonly object _gate = new();
    private readonly Dictionary<string, ulong> _probedOffsets = new(StringComparer.Ordinal);
    private uint _probedPid;
    private RobloxModState _state = new();
    private RobloxModState _prevApplied = new();
    private bool _disposed;
    private int _tickBusy;

    private static readonly Dictionary<string, ulong> DefaultModOffsets = new(StringComparer.Ordinal)
    {
        ["FakeDataModel.Pointer"] = 0x940d350UL,
        ["FakeDataModel.RealDataModel"] = 0x1f8UL,
        ["VisualEngine.Pointer"] = 0x8e87878UL,
        ["VisualEngine.FakeDataModel"] = 0xaf0UL,
        ["Instance.ChildrenStart"] = 0x70UL,
        ["Instance.ChildrenEnd"] = 0x8UL,
        ["Instance.NameContainer"] = 0x68UL,
        ["Instance.Name"] = 0x68UL,
        ["Instance.ClassDescriptor"] = 0x18UL,
        ["Instance.ClassName"] = 0x8UL,
        ["Players.LocalPlayer"] = 0x118UL,
        ["Player.LocalPlayer"] = 0x118UL,
        ["Player.ModelInstance"] = 0x398UL,
        ["BasePart.Transparency"] = 0x118UL
    };

    public RobloxModsService(MemoryFFlagsService memory)
    {
        _memory = memory;
        _loopTimer = new System.Threading.Timer(OnLoopTick, null, Timeout.Infinite, Timeout.Infinite);
    }

    public RobloxModState CurrentState
    {
        get { lock (_gate) return _state; }
    }

    public void UpdateState(RobloxModState next, bool applyNow = true)
    {
        bool anyActive;
        lock (_gate)
        {
            _state = next;
            anyActive = next.Korblox || next.Headless;
        }

        _loopTimer.Change(anyActive ? 450 : Timeout.Infinite, anyActive ? 450 : Timeout.Infinite);
        if (applyNow) ApplyAll(logResult: true);
    }

    private void OnLoopTick(object? _)
    {
        if (_disposed || Interlocked.Exchange(ref _tickBusy, 1) == 1) return;
        try
        {
            ApplyAll(logResult: false);
        }
        finally
        {
            Interlocked.Exchange(ref _tickBusy, 0);
        }
    }

    public bool ApplyAll(bool logResult = false)
    {
        RobloxModState snap;
        RobloxModState prev;
        lock (_gate)
        {
            snap = _state;
            prev = _prevApplied;
        }

        bool resetKorblox = prev.Korblox && !snap.Korblox;
        bool resetHeadless = prev.Headless && !snap.Headless;
        if (!snap.Korblox && !snap.Headless && !resetKorblox && !resetHeadless) return false;

        lock (_gate)
        {
            if (!_drv.Attach())
            {
                if (logResult) _memory.EmitLog("WARN", "[mods] RobloxPlayerBeta.exe not running");
                return false;
            }

            var engine = _memory.SnapshotEngineOffsets();
            if (_probedPid != _drv.Pid)
            {
                _probedPid = _drv.Pid;
                _probedOffsets.Clear();
            }

            ulong Off(string key)
            {
                if (_probedOffsets.TryGetValue(key, out var pv) && pv != 0) return pv;
                if (engine.TryGetValue(key, out var ev) && ev != 0) return ev;
                return DefaultModOffsets.TryGetValue(key, out var dv) ? dv : 0UL;
            }

            ulong dm = ResolveDataModel(Off);
            if (dm == 0)
            {
                if (logResult) _memory.EmitLog("WARN", "[mods] DataModel unresolved (join a game or wait for load)");
                return false;
            }

            var (lp, ch, avOk) = ApplyAvatar(dm, snap, prev, Off);
            _prevApplied = snap;

            if (logResult)
            {
                _memory.EmitLog("INFO", $"[mods] pid={_drv.Pid} dm=0x{dm:X} lp=0x{lp:X} char=0x{ch:X} trans=0x{Off("BasePart.Transparency"):X} avOk={avOk}");
            }
            return avOk;
        }
    }

    private ulong ResolveDataModel(Func<string, ulong> off)
    {
        if (_drv.ReadUInt64(_drv.ModuleBase + off("FakeDataModel.Pointer"), out var fdm) &&
            RobloxDriver.IsValidPtr(fdm) &&
            _drv.ReadUInt64(fdm + off("FakeDataModel.RealDataModel"), out var dm) &&
            RobloxDriver.IsValidPtr(dm))
        {
            return dm;
        }
        if (_drv.ReadUInt64(_drv.ModuleBase + off("VisualEngine.Pointer"), out var ve) &&
            RobloxDriver.IsValidPtr(ve) &&
            _drv.ReadUInt64(ve + off("VisualEngine.FakeDataModel"), out var vfdm) &&
            RobloxDriver.IsValidPtr(vfdm) &&
            _drv.ReadUInt64(vfdm + off("FakeDataModel.RealDataModel"), out dm) &&
            RobloxDriver.IsValidPtr(dm))
        {
            return dm;
        }
        return 0;
    }

    private (ulong Lp, ulong Ch, bool Wrote) ApplyAvatar(ulong dm, RobloxModState snap, RobloxModState prev, Func<string, ulong> off)
    {
        bool resetKorblox = prev.Korblox && !snap.Korblox;
        bool resetHeadless = prev.Headless && !snap.Headless;
        if (!snap.Korblox && !snap.Headless && !resetKorblox && !resetHeadless) return (0, 0, false);

        ulong players = FindChildByClass(dm, "Players", off);
        if (players == 0) players = FindChildByName(dm, "Players", off);
        if (players == 0) return (0, 0, false);

        ulong lpOff = off("Player.LocalPlayer");
        if (lpOff == 0) lpOff = off("Players.LocalPlayer");
        if (!_drv.ReadUInt64(players + lpOff, out var lp) || !RobloxDriver.IsValidPtr(lp))
        {
            lp = FindChildByClass(players, "Player", off);
        }
        if (!RobloxDriver.IsValidPtr(lp)) return (0, 0, false);

        ulong ch = 0;
        _drv.ReadUInt64(lp + off("Player.ModelInstance"), out ch);
        if (!RobloxDriver.IsValidPtr(ch))
        {
            var cOff = off("Player.Character");
            if (cOff != 0) _drv.ReadUInt64(lp + cOff, out ch);
        }
        if (!RobloxDriver.IsValidPtr(ch))
        {
            var lpName = ReadInstanceName(lp, off);
            if (!string.IsNullOrEmpty(lpName))
            {
                ulong ws = FindChildByClass(dm, "Workspace", off);
                if (ws == 0) ws = FindChildByName(dm, "Workspace", off);
                if (ws != 0) ch = FindChildByName(ws, lpName, off);
            }
        }
        if (!RobloxDriver.IsValidPtr(ch)) return (lp, 0, false);

        ulong transOff = off("BasePart.Transparency");
        ulong meshOff = off("MeshPart.MeshId");
        if (transOff == 0)
        {
            ulong hrp = FindChildByName(ch, "HumanoidRootPart", off);
            ulong vis = FindChildByName(ch, "UpperTorso", off);
            if (vis == 0) vis = FindChildByName(ch, "Torso", off);
            if (vis == 0) vis = FindChildByName(ch, "LeftUpperLeg", off);
            if (hrp != 0 && vis != 0)
            {
                foreach (ulong cand in new ulong[] { 0x118UL, 0xF0UL, 0x110UL, 0x120UL })
                {
                    if (_drv.ReadFloat(hrp + cand, out var tr) && _drv.ReadFloat(vis + cand, out var tv) &&
                        Math.Abs(tr - 1.0f) < 0.01f && Math.Abs(tv) < 0.01f)
                    {
                        _probedOffsets["BasePart.Transparency"] = cand;
                        transOff = cand;
                        break;
                    }
                }
            }
        }

        bool wrote = false;
        if (snap.Korblox || resetKorblox)
        {
            ulong rFoot = FindChildByName(ch, "RightFoot", off);
            ulong rLower = FindChildByName(ch, "RightLowerLeg", off);
            ulong rUpper = FindChildByName(ch, "RightUpperLeg", off);
            ulong rLegR6 = FindChildByName(ch, "Right Leg", off);
            float tVal = snap.Korblox ? 1.0f : 0.0f;
            if (transOff != 0)
            {
                if (rFoot != 0) wrote |= _drv.WriteFloat(rFoot + transOff, tVal);
                if (rLower != 0) wrote |= _drv.WriteFloat(rLower + transOff, tVal);
                if (rLegR6 != 0) wrote |= _drv.WriteFloat(rLegR6 + transOff, tVal);
            }
            if (snap.Korblox)
            {
                if (meshOff == 0 && rUpper != 0)
                {
                    for (ulong o = 0x100; o < 0x480; o += 8)
                    {
                        var s = _drv.ReadRobloxString(rUpper + o);
                        if (!string.IsNullOrEmpty(s) && (s.Contains("asset", StringComparison.OrdinalIgnoreCase) || s.Contains("http", StringComparison.OrdinalIgnoreCase)))
                        {
                            _probedOffsets["MeshPart.MeshId"] = o;
                            meshOff = o;
                            break;
                        }
                    }
                }
                if (meshOff != 0 && rUpper != 0)
                {
                    wrote |= _drv.WriteRobloxString(rUpper + meshOff, "https://assetdelivery.roblox.com/v1/asset/?id=9598310133");
                }
            }
        }

        if ((snap.Headless || resetHeadless) && transOff != 0)
        {
            ulong head = FindChildByName(ch, "Head", off);
            if (head != 0)
            {
                float hVal = snap.Headless ? 1.0f : 0.0f;
                wrote |= _drv.WriteFloat(head + transOff, hVal);
                ulong face = FindChildByName(head, "face", off);
                if (face != 0) wrote |= _drv.WriteFloat(face + transOff, hVal);
            }
        }

        return (lp, ch, wrote);
    }

    private string? ReadInstanceName(ulong inst, Func<string, ulong> off)
    {
        ulong ncOff = off("Instance.NameContainer");
        ulong nmOff = off("Instance.Name");
        if (_drv.ReadUInt64(inst + ncOff, out var nc) && RobloxDriver.IsValidPtr(nc))
        {
            var nm = _drv.ReadRobloxString(nc);
            if (string.IsNullOrEmpty(nm) && nmOff != 0 && nmOff != ncOff) nm = _drv.ReadRobloxString(nc + nmOff);
            return nm;
        }
        return null;
    }

    private ulong FindChildByName(ulong parent, string target, Func<string, ulong> off)
    {
        if (!_drv.ReadUInt64(parent + off("Instance.ChildrenStart"), out var s) || !RobloxDriver.IsValidPtr(s)) return 0;
        if (!_drv.ReadUInt64(s, out var beg) || !_drv.ReadUInt64(s + off("Instance.ChildrenEnd"), out var end) || beg == 0 || end < beg) return 0;
        if (end > beg + 512UL * 0x10UL) end = beg + 512UL * 0x10UL;
        for (ulong c = beg; c <= end; c += 0x10UL)
        {
            if (!_drv.ReadUInt64(c, out var ch) || !RobloxDriver.IsValidPtr(ch)) continue;
            var nm = ReadInstanceName(ch, off);
            if (string.Equals(nm, target, StringComparison.Ordinal)) return ch;
        }
        return 0;
    }

    private ulong FindChildByClass(ulong parent, string targetClass, Func<string, ulong> off)
    {
        if (!_drv.ReadUInt64(parent + off("Instance.ChildrenStart"), out var s) || !RobloxDriver.IsValidPtr(s)) return 0;
        if (!_drv.ReadUInt64(s, out var beg) || !_drv.ReadUInt64(s + off("Instance.ChildrenEnd"), out var end) || beg == 0 || end < beg) return 0;
        if (end > beg + 512UL * 0x10UL) end = beg + 512UL * 0x10UL;
        ulong cdOff = off("Instance.ClassDescriptor");
        ulong cnOff = off("Instance.ClassName");
        for (ulong c = beg; c <= end; c += 0x10UL)
        {
            if (!_drv.ReadUInt64(c, out var ch) || !RobloxDriver.IsValidPtr(ch)) continue;
            if (!_drv.ReadUInt64(ch + cdOff, out var cd) || !RobloxDriver.IsValidPtr(cd)) continue;
            string? cls = null;
            if (_drv.ReadUInt64(cd + cnOff, out var cnPtr) && RobloxDriver.IsValidPtr(cnPtr))
                cls = _drv.ReadRobloxString(cnPtr);
            if (string.IsNullOrEmpty(cls)) cls = _drv.ReadRobloxString(cd + cnOff);
            if (string.Equals(cls, targetClass, StringComparison.Ordinal)) return ch;
        }
        return 0;
    }

    public void Dispose()
    {
        _disposed = true;
        _loopTimer.Dispose();
        _drv.Dispose();
    }
}

using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Leitostrap;

internal sealed class MemoryFFlagsService : IDisposable
{
    private const uint ProcessAllMemAccess = 0x0010 | 0x0020 | 0x0008 | 0x0400 | 0x1000;
    private const uint ProcessQueryLimitedInfo = 0x1000;
    private const uint PageExecuteReadWrite = 0x40;
    private const uint StillActive = 259;

    private const ulong MinValidPtr = 0x10000UL;
    private const ulong MaxValidPtr = 0x7FFFFFFFFFFFUL;
    private const ulong Fnv64Basis = 0xcbf29ce484222325UL;
    private const ulong Fnv64Prime = 0x100000001b3UL;
    private const uint Fnv32Basis = 0x811C9DC5U;
    private const uint Fnv32Prime = 0x01000193U;

    private const int ValuePointerOffset = 0x20;
    private const int MapEndOffset = 0x00;
    private const int MapListOffset = 0x10;
    private const int MapMaskOffset = 0x28;
    private const int EntryNextOffset = 0x00;
    private const int EntryStringOffset = 0x10;
    private const int EntryGetterSetterOffset = 0x30;
    private const int StringSizeOffset = 0x10;
    private const int StringAllocOffset = 0x18;

    private const string LatestBaseUrl = "https://leitos-offsets.github.io/Latest%20Offsets-FFlags%20(Overview)/";
    private const string ArchiveBaseUrl = "https://leitos-offsets.github.io/Version%20Offsets-FFlags%20(Archive)/";

    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    private static readonly string[] FlagPrefixes =
    {
        "DFFlag", "SFFlag", "FFlag", "DFInt", "SFInt", "DFString", "SFString", "DFLog", "SFLog", "FInt", "FString", "FLog"
    };

    private static readonly uint[] FallbackFlagListRvas =
    {
        0x84b4b28U, 0x805f198U, 0x7723F28U, 0x7C9FB78U, 0x7CA5B78U, 0x7C1E3D8U, 0x843d0a8U
    };

    private static readonly (byte?[] Pattern, (int Disp, int Next)[] Displacements)[] SingletonPatterns =
    {
        (ParsePattern("48 83 EC 38 48 8B 0D ?? ?? ?? ?? 4C 8D 05"), new[] { (7, 11), (3, 7) }),
        (ParsePattern("48 83 EC 28 48 8B 0D ?? ?? ?? ?? E8 ?? ?? ?? ?? 48 8B 0D"), new[] { (7, 11), (3, 7) }),
        (ParsePattern("48 8B 0D ?? ?? ?? ?? 48 85 C9 74 ?? 48 83 C1"), new[] { (3, 7) }),
        (ParsePattern("48 8B 0D ?? ?? ?? ?? 48 85 C0 0F 84 ?? ?? ?? ??"), new[] { (3, 7) }),
        (ParsePattern("48 8B 0D ?? ?? ?? ?? 48 85 C0 74 ?? 48 8B 00"), new[] { (3, 7) }),
        (ParsePattern("48 8B 0D ?? ?? ?? ?? 48 89 5C 24 20"), new[] { (3, 7) }),
        (ParsePattern("48 8B 05 ?? ?? ?? ?? 48 85 C0 0F 84 ?? ?? ?? ??"), new[] { (3, 7) }),
        (ParsePattern("48 8B 05 ?? ?? ?? ?? 48 85 C0 74 ?? 48 8B"), new[] { (3, 7) }),
        (ParsePattern("48 8B 05 ?? ?? ?? ?? 48 85 C0 75 ?? 48 8B"), new[] { (3, 7) }),
        (ParsePattern("48 83 EC 48 48 8B 05 ?? ?? ?? ?? 48 85 C0"), new[] { (7, 11) }),
        (ParsePattern("48 83 EC 28 48 8B 05 ?? ?? ?? ?? 48 85 C0"), new[] { (7, 11) })
    };

    private readonly object _sync = new();
    private readonly ConcurrentQueue<string> _logs = new();
    private readonly Dictionary<string, ulong> _engineOffsets = new(StringComparer.Ordinal);
    private readonly Dictionary<string, ulong> _flagOffsets = new(StringComparer.Ordinal);
    private readonly Dictionary<string, ulong> _pointerCache = new(StringComparer.Ordinal);
    private readonly HashSet<string> _unresolvedCache = new(StringComparer.Ordinal);

    private IntPtr _processHandle = IntPtr.Zero;
    private uint _pid;
    private ulong _moduleBase;
    private uint _moduleSize;
    private ulong _singleton;
    private ulong _mapEnd;
    private ulong _mapList;
    private ulong _mapMask;
    private string _attachedVersion = "";
    private string _loadedOffsetsVersion = "";
    private string _lastError = "";
    private int _livenessMisses;

    private ulong _cachedDm;
    private ulong _cachedStats;
    private ulong _cachedFrm;
    private ulong _cachedAvgFps;
    private ulong _cachedPingItem;
    private ulong _cachedDpItem;

    private CancellationTokenSource? _watchdogCts;
    private Task? _watchdogTask;
    private string _watchdogJson = "";
    private List<KeyValuePair<string, string>>? _watchdogParsedFlags;
    private int _totalApplied;

    public bool IsAttached
    {
        get
        {
            lock (_sync)
            {
                return IsAttachedLocked();
            }
        }
    }

    public int AppliedCount => Volatile.Read(ref _totalApplied);
    public string AttachedVersion { get { lock (_sync) return _attachedVersion; } }

    public MemoryFFlagsService()
    {
        SeedDefaultEngineOffsets();
    }

    public void Dispose()
    {
        StopWatchdog();
        Detach();
    }

    public List<string> DrainLogs(int max = 48)
    {
        var list = new List<string>();
        while (list.Count < max && _logs.TryDequeue(out var line))
        {
            list.Add(line);
        }
        return list;
    }

    private void Log(string level, string msg)
    {
        var line = $"[{DateTime.Now:HH:mm:ss}] [{level}] {msg}";
        _logs.Enqueue(line);
        while (_logs.Count > 512) _logs.TryDequeue(out _);
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            File.AppendAllText(Path.Combine(AppPaths.InstallRoot, "native.log"), line + Environment.NewLine);
        }
        catch
        {
        }
    }

    private void SeedDefaultEngineOffsets()
    {
        var defaults = new (string Key, ulong Val)[]
        {
            ("FakeDataModel.Pointer", 0x940d350UL),
            ("FakeDataModel.RealDataModel", 0x1f8UL),
            ("VisualEngine.Pointer", 0x8e87878UL),
            ("VisualEngine.FakeDataModel", 0xaf0UL),
            ("Instance.ChildrenStart", 0x70UL),
            ("Instance.ChildrenEnd", 0x8UL),
            ("Instance.Name", 0x68UL),
            ("Instance.NameContainer", 0x68UL),
            ("DataModel.ServerIP", 0x5d0UL),
            ("DataModel.ServerRegion", 0x318UL),
            ("Stats.FrameTime", 0x1e8UL),
            ("TaskScheduler.Pointer", 0x939d9e8UL),
            ("FFlagList.Pointer", 0x84b4b28UL)
        };
        foreach (var (k, v) in defaults)
        {
            if (!_engineOffsets.ContainsKey(k)) _engineOffsets[k] = v;
        }
    }

    public bool Attach(int explicitPid = 0)
    {
        uint targetPid = explicitPid > 0 ? (uint)explicitPid : FindRobloxPid();
        if (targetPid == 0)
        {
            _lastError = "RobloxPlayerBeta.exe not running";
            return false;
        }

        string detectedVersion = "";
        lock (_sync)
        {
            if (IsAttachedLocked() && _pid == targetPid)
            {
                if (_singleton == 0) FindSingletonLocked();
                if (_mapMask == 0 || _mapList == 0) GetMapHeaderLocked();
                detectedVersion = _attachedVersion;
            }
            else
            {
                DetachLocked();
                var h = OpenProcess(ProcessAllMemAccess, false, targetPid);
                if (h == IntPtr.Zero)
                {
                    _lastError = $"OpenProcess failed ({Marshal.GetLastWin32Error()})";
                    Log("WARN", _lastError);
                    return false;
                }

                _processHandle = h;
                _pid = targetPid;

                if (!ResolveModuleBaseLocked(out _moduleBase, out _moduleSize))
                {
                    _lastError = "RobloxPlayerBeta.exe module base unresolved";
                    Log("ERROR", _lastError);
                    DetachLocked();
                    return false;
                }

                _attachedVersion = DetectVersionFromHandle(_processHandle);
                detectedVersion = _attachedVersion;
            }
        }

        if (!string.IsNullOrEmpty(detectedVersion) &&
            !string.Equals(_loadedOffsetsVersion, detectedVersion, StringComparison.OrdinalIgnoreCase))
        {
            EnsureVersionOffsetsLoadedAsync(detectedVersion).GetAwaiter().GetResult();
        }

        lock (_sync)
        {
            if (!IsAttachedLocked()) return false;
            if (_singleton == 0) FindSingletonLocked();
            GetMapHeaderLocked();
            Log("INFO", $"Attached pid={_pid} ver={(_attachedVersion.Length > 0 ? _attachedVersion : "unknown")} base=0x{_moduleBase:X} fflagOffsets={_flagOffsets.Count} singleton=0x{_singleton:X}");
            _lastError = "";
            return true;
        }
    }

    public void Detach()
    {
        lock (_sync)
        {
            DetachLocked();
        }
    }

    private void DetachLocked()
    {
        if (_processHandle != IntPtr.Zero)
        {
            CloseHandle(_processHandle);
            _processHandle = IntPtr.Zero;
        }
        _pid = 0;
        _moduleBase = 0;
        _moduleSize = 0;
        _singleton = 0;
        _mapEnd = 0;
        _mapList = 0;
        _mapMask = 0;
        _attachedVersion = "";
        _pointerCache.Clear();
        _unresolvedCache.Clear();
        _livenessMisses = 0;
        _cachedDm = 0;
        _cachedStats = 0;
        _cachedFrm = 0;
        _cachedAvgFps = 0;
        _cachedPingItem = 0;
        _cachedDpItem = 0;
    }

    public async Task EnsureVersionOffsetsLoadedAsync(string version)
    {
        if (string.IsNullOrWhiteSpace(version)) return;
        lock (_sync)
        {
            if (string.Equals(_loadedOffsetsVersion, version, StringComparison.OrdinalIgnoreCase) && _flagOffsets.Count > 0)
            {
                return;
            }
        }

        var cacheDir = Path.Combine(AppPaths.InstallRoot, "offsets", version);
        Directory.CreateDirectory(cacheDir);
        var fflagsCache = Path.Combine(cacheDir, "FFlags.hpp");
        var offsetsCache = Path.Combine(cacheDir, "Offsets.hpp");

        string? fflagsText = File.Exists(fflagsCache) ? await SafeReadTextAsync(fflagsCache) : null;
        string? offsetsText = File.Exists(offsetsCache) ? await SafeReadTextAsync(offsetsCache) : null;

        if (string.IsNullOrWhiteSpace(fflagsText) || string.IsNullOrWhiteSpace(offsetsText))
        {
            var verEsc = Uri.EscapeDataString(version);
            if (string.IsNullOrWhiteSpace(fflagsText))
            {
                var fetched = await TryFetchStringAsync($"{ArchiveBaseUrl}{verEsc}/FFlags.hpp");
                if (!string.IsNullOrWhiteSpace(fetched))
                {
                    fflagsText = fetched;
                    await SafeWriteTextAsync(fflagsCache, fetched);
                }
            }
            if (string.IsNullOrWhiteSpace(offsetsText))
            {
                var fetched = await TryFetchStringAsync($"{ArchiveBaseUrl}{verEsc}/Offsets.hpp");
                if (!string.IsNullOrWhiteSpace(fetched))
                {
                    offsetsText = fetched;
                    await SafeWriteTextAsync(offsetsCache, fetched);
                }
            }

            if (string.IsNullOrWhiteSpace(fflagsText))
            {
                var latestFflags = await TryFetchStringAsync($"{LatestBaseUrl}FFlags.hpp");
                if (!string.IsNullOrWhiteSpace(latestFflags))
                {
                    var latestVer = ParseClientVersion(latestFflags);
                    if (string.IsNullOrWhiteSpace(latestVer) || string.Equals(latestVer, version, StringComparison.OrdinalIgnoreCase))
                    {
                        fflagsText = latestFflags;
                        await SafeWriteTextAsync(fflagsCache, latestFflags);
                    }
                    else
                    {
                        Log("WARN", $"Latest FFlags.hpp is {latestVer} != running {version}; keeping hashmap fallback");
                    }
                }
            }

            if (string.IsNullOrWhiteSpace(offsetsText))
            {
                var latestOff = await TryFetchStringAsync($"{LatestBaseUrl}Offsets.hpp");
                if (!string.IsNullOrWhiteSpace(latestOff))
                {
                    var latestVer = ParseClientVersion(latestOff);
                    if (string.IsNullOrWhiteSpace(latestVer) || string.Equals(latestVer, version, StringComparison.OrdinalIgnoreCase))
                    {
                        offsetsText = latestOff;
                        await SafeWriteTextAsync(offsetsCache, latestOff);
                    }
                }
            }
        }

        var parsedFlags = !string.IsNullOrWhiteSpace(fflagsText) ? ParseFFlagsHpp(fflagsText) : new Dictionary<string, ulong>(StringComparer.Ordinal);
        var parsedEngine = !string.IsNullOrWhiteSpace(offsetsText) ? ParseEngineOffsetsHpp(offsetsText) : new Dictionary<string, ulong>(StringComparer.Ordinal);
        if (!string.IsNullOrWhiteSpace(fflagsText))
        {
            var fflagListMatch = Regex.Match(fflagsText, @"namespace\s+FFlagList\s*\{[^}]*?uintptr_t\s+Pointer\s*=\s*0x([0-9a-fA-F]+)\s*;", RegexOptions.Singleline);
            if (fflagListMatch.Success && ulong.TryParse(fflagListMatch.Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var ptrRva))
            {
                parsedEngine["FFlagList.Pointer"] = ptrRva;
            }
        }

        lock (_sync)
        {
            if (parsedFlags.Count > 0)
            {
                _flagOffsets.Clear();
                foreach (var kv in parsedFlags) _flagOffsets[kv.Key] = kv.Value;
            }
            if (parsedEngine.Count > 0)
            {
                foreach (var kv in parsedEngine) _engineOffsets[kv.Key] = kv.Value;
                _singleton = 0;
                _mapMask = 0;
                _mapList = 0;
            }
            _unresolvedCache.Clear();
            _loadedOffsetsVersion = version;
        }
        Log("INFO", $"Offsets loaded for {version}: FFlags={parsedFlags.Count}, Engine={parsedEngine.Count}");
    }

    public (int Applied, int Failed) ApplyFlagsJson(string json, bool quiet = false)
    {
        if (string.IsNullOrWhiteSpace(json)) return (0, 0);
        var flags = ParseFlagsJson(json);
        if (flags == null || flags.Count == 0) return (0, 0);
        return ApplyParsedFlags(flags, quiet);
    }

    private List<KeyValuePair<string, string>>? ParseFlagsJson(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) return null;
            var flags = new List<KeyValuePair<string, string>>();
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                var v = prop.Value.ValueKind switch
                {
                    JsonValueKind.True => "true",
                    JsonValueKind.False => "false",
                    JsonValueKind.Number => prop.Value.GetRawText(),
                    JsonValueKind.String => prop.Value.GetString() ?? "",
                    _ => prop.Value.GetRawText()
                };
                if (!string.IsNullOrWhiteSpace(prop.Name)) flags.Add(new KeyValuePair<string, string>(prop.Name, v));
            }
            return flags;
        }
        catch (Exception ex)
        {
            Log("ERROR", "FFlag JSON parse failed: " + ex.Message);
            return null;
        }
    }

    private (int Applied, int Failed) ApplyParsedFlags(List<KeyValuePair<string, string>> flags, bool quiet)
    {
        if (flags.Count == 0) return (0, 0);

        int applied = 0;
        int failed = 0;
        int viaOffset = 0;
        int viaHash = 0;
        int noOffset = 0;
        int writeFail = 0;
        var sampleMissing = new List<string>();
        var sampleWriteFail = new List<string>();
        var outtop = new List<(string Name, string Value)>();

        lock (_sync)
        {
            if (!IsAttachedLocked())
            {
                if (!Attach(0)) return (0, flags.Count);
            }

            foreach (var (name, rawVal) in flags)
            {
                var ok = WriteSingleFlagLocked(name, rawVal, out var method, out var failReason);
                if (ok)
                {
                    applied++;
                    if (method == 1) viaOffset++;
                    else viaHash++;
                    if (outtop.Count < 64) outtop.Add((name, rawVal));
                }
                else
                {
                    failed++;
                    if (failReason == 1)
                    {
                        noOffset++;
                        if (sampleMissing.Count < 5) sampleMissing.Add(name);
                    }
                    else
                    {
                        writeFail++;
                        if (sampleWriteFail.Count < 5) sampleWriteFail.Add($"{name}({_lastError})");
                    }
                }
            }
        }

        if (applied > 0) Interlocked.Add(ref _totalApplied, applied);
        if (!quiet || applied > 0)
        {
            Log("INFO", $"Apply complete: applied={applied}/{flags.Count} (rva={viaOffset}, hashmap={viaHash}, noOffset={noOffset}, writeFail={writeFail})");
            if (sampleMissing.Count > 0 && !quiet) Log("WARN", "Sample missing offsets: " + string.Join(", ", sampleMissing));
            if (sampleWriteFail.Count > 0 && !quiet) Log("WARN", "Sample write failures: " + string.Join(", ", sampleWriteFail));
            WriteOuttopFile(applied, flags.Count, outtop);
        }
        return (applied, failed);
    }

    public void StartWatchdog(string fflagsJson)
    {
        if (!string.Equals(_watchdogJson, fflagsJson, StringComparison.Ordinal))
        {
            _watchdogJson = fflagsJson;
            _watchdogParsedFlags = ParseFlagsJson(fflagsJson);
        }
        if (_watchdogCts != null && !_watchdogCts.IsCancellationRequested) return;

        _watchdogCts = new CancellationTokenSource();
        var token = _watchdogCts.Token;
        _watchdogTask = Task.Run(async () =>
        {
            while (!token.IsCancellationRequested)
            {
                try
                {
                    await Task.Delay(1000, token);
                    if (token.IsCancellationRequested) break;
                    var parsed = _watchdogParsedFlags;
                    if (parsed != null && parsed.Count > 0 && IsAttached)
                    {
                        ApplyParsedFlags(parsed, quiet: true);
                    }
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch
                {
                }
            }
        }, token);
    }

    public void StopWatchdog()
    {
        try
        {
            _watchdogCts?.Cancel();
            _watchdogCts?.Dispose();
        }
        catch
        {
        }
        _watchdogCts = null;
        _watchdogTask = null;
    }

    public string GetTelemetryJson()
    {
        if (!Monitor.TryEnter(_sync, 15))
        {
            return "";
        }
        try
        {
            if (!IsAttachedLocked() || _moduleBase == 0)
            {
                return "{\"attached\":0,\"fps\":0,\"pingMs\":-1,\"serverIp\":\"\",\"serverRegion\":\"\"}";
            }

            ulong dm = ResolveDataModelLocked();
            if (dm == 0)
            {
                return "{\"attached\":1,\"fps\":0,\"pingMs\":-1,\"serverIp\":\"\",\"serverRegion\":\"\"}";
            }

            if (dm != _cachedDm)
            {
                _cachedDm = dm;
                _cachedStats = 0;
                _cachedFrm = 0;
                _cachedAvgFps = 0;
                _cachedPingItem = 0;
                _cachedDpItem = 0;
            }

            var serverIp = ReadRobloxStringLocked(dm + GetEngineOff("DataModel.ServerIP", 0x5d0UL)) ?? "";
            var serverRegion = ReadRobloxStringLocked(dm + GetEngineOff("DataModel.ServerRegion", 0x318UL)) ?? "";

            int fps = 0;
            int pingMs = -1;

            if (_cachedStats == 0) _cachedStats = FindChildByNameLocked(dm, "Stats");
            if (_cachedStats != 0)
            {
                if (_cachedFrm == 0) _cachedFrm = FindChildByNameLocked(_cachedStats, "FrameRateManager");
                if (_cachedFrm != 0)
                {
                    if (_cachedAvgFps == 0) _cachedAvgFps = FindChildByNameLocked(_cachedFrm, "AverageFPS");
                    if (_cachedAvgFps != 0)
                    {
                        foreach (var off in new[] { 0x98UL, 0xc8UL, 0xd0UL, 0x110UL })
                        {
                            if (ReadDoubleLocked(_cachedAvgFps + off, out var afps) && afps > 12.0 && afps < 2500.0)
                            {
                                fps = (int)Math.Round(afps);
                                break;
                            }
                        }
                    }

                    if (fps <= 0 && ReadDoubleLocked(_cachedFrm + 0x110UL, out var dfps) && dfps > 0.25 && dfps < 2500.0)
                    {
                        fps = dfps < 40.0 ? (int)Math.Round(1000.0 / dfps) : (int)Math.Round(dfps);
                    }
                }
                if (fps <= 0)
                {
                    if (ReadFloatLocked(_cachedStats + GetEngineOff("Stats.FrameTime", 0x1e8UL), out var ft) && ft > 0.0004f && ft < 2.0f)
                    {
                        fps = (int)Math.Round(1.0f / ft);
                    }
                }

                if (_cachedPingItem == 0)
                {
                    var perf = FindChildByNameLocked(_cachedStats, "PerformanceStats");
                    if (perf != 0) _cachedPingItem = FindChildByNameLocked(perf, "Ping");
                }
                if (_cachedPingItem != 0)
                {
                    foreach (var off in new[] { 0x98UL, 0xc8UL, 0xd0UL, 0xe8UL, 0x178UL })
                    {
                        if (ReadDoubleLocked(_cachedPingItem + off, out var dp) && dp > 1.0 && dp < 2000.0)
                        {
                            pingMs = (int)Math.Round(dp);
                            break;
                        }
                    }
                }
                if (pingMs <= 0)
                {
                    if (_cachedDpItem == 0)
                    {
                        var net = FindChildByNameLocked(_cachedStats, "Network");
                        var ssi = net != 0 ? FindChildByNameLocked(net, "ServerStatsItem") : 0;
                        if (ssi != 0) _cachedDpItem = FindChildByNameLocked(ssi, "Data Ping");
                    }
                    if (_cachedDpItem != 0)
                    {
                        foreach (var off in new[] { 0x98UL, 0xc8UL, 0xd0UL, 0xe8UL })
                        {
                            if (ReadDoubleLocked(_cachedDpItem + off, out var dp) && dp > 1.0 && dp < 2000.0)
                            {
                                pingMs = (int)Math.Round(dp);
                                break;
                            }
                        }
                    }
                }
            }

            return JsonSerializer.Serialize(new
            {
                attached = 1,
                fps,
                pingMs,
                serverIp,
                serverRegion
            });
        }
        finally
        {
            Monitor.Exit(_sync);
        }
    }

    private bool WriteSingleFlagLocked(string key, string rawVal, out int method, out int failReason)
    {
        method = 0;
        failReason = 1;
        var clean = StripPrefix(key);
        var lower = rawVal.Trim().ToLowerInvariant();
        var isBoolPrefix = key.StartsWith("FFlag", StringComparison.OrdinalIgnoreCase) ||
                           key.StartsWith("DFFlag", StringComparison.OrdinalIgnoreCase) ||
                           key.StartsWith("SFFlag", StringComparison.OrdinalIgnoreCase);
        var isIntPrefix = key.StartsWith("FInt", StringComparison.OrdinalIgnoreCase) ||
                          key.StartsWith("DFInt", StringComparison.OrdinalIgnoreCase) ||
                          key.StartsWith("SFInt", StringComparison.OrdinalIgnoreCase) ||
                          key.StartsWith("FLog", StringComparison.OrdinalIgnoreCase) ||
                          key.StartsWith("DFLog", StringComparison.OrdinalIgnoreCase) ||
                          key.StartsWith("SFLog", StringComparison.OrdinalIgnoreCase);
        var isStringPrefix = key.StartsWith("FString", StringComparison.OrdinalIgnoreCase) ||
                             key.StartsWith("DFString", StringComparison.OrdinalIgnoreCase) ||
                             key.StartsWith("SFString", StringComparison.OrdinalIgnoreCase);

        if (_flagOffsets.TryGetValue(clean, out var rva) || _flagOffsets.TryGetValue(key, out rva))
        {
            if (rva != 0 && _moduleBase != 0 && !isStringPrefix)
            {
                failReason = 2;
                ulong addr = _moduleBase + rva;
                if (isBoolPrefix || lower is "true" or "false")
                {
                    Span<byte> b = stackalloc byte[1];
                    b[0] = (lower is "true" or "1" or "yes") ? (byte)1 : (byte)0;
                    if (WriteProtectedMemoryLocked(addr, b))
                    {
                        method = 1;
                        failReason = 0;
                        return true;
                    }
                }
                else if (int.TryParse(rawVal.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var iv))
                {
                    Span<byte> buf = stackalloc byte[4];
                    BitConverter.TryWriteBytes(buf, iv);
                    if (WriteProtectedMemoryLocked(addr, buf))
                    {
                        method = 1;
                        failReason = 0;
                        return true;
                    }
                }
                else if (float.TryParse(rawVal.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out var fv))
                {
                    Span<byte> buf = stackalloc byte[4];
                    BitConverter.TryWriteBytes(buf, fv);
                    if (WriteProtectedMemoryLocked(addr, buf))
                    {
                        method = 1;
                        failReason = 0;
                        return true;
                    }
                }
            }
        }

        if (_mapMask == 0 || _mapList == 0) return false;

        Span<byte> b1 = stackalloc byte[1];
        Span<byte> b4 = stackalloc byte[4];
        foreach (var candidate in clean == key ? new[] { key } : new[] { key, clean })
        {
            ulong gs = FindFlagGetterSetterLocked(candidate);
            if (gs == 0) continue;
            if (!ReadUInt64Locked(gs + ValuePointerOffset, out var valPtr) || !IsValidPtr(valPtr)) continue;

            if (isBoolPrefix || (!isIntPrefix && !isStringPrefix && (lower is "true" or "false")))
            {
                b1[0] = (lower is "true" or "1" or "yes") ? (byte)1 : (byte)0;
                if (WriteProtectedMemoryLocked(valPtr, b1))
                {
                    method = 2;
                    return true;
                }
            }
            else if (isIntPrefix || (!isStringPrefix && int.TryParse(rawVal.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out _)))
            {
                if (int.TryParse(rawVal.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var iv))
                {
                    BitConverter.TryWriteBytes(b4, iv);
                    if (WriteProtectedMemoryLocked(valPtr, b4))
                    {
                        method = 2;
                        return true;
                    }
                }
            }
            else if (!isStringPrefix && float.TryParse(rawVal.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out var fv))
            {
                BitConverter.TryWriteBytes(b4, fv);
                if (WriteProtectedMemoryLocked(valPtr, b4))
                {
                    method = 2;
                    return true;
                }
            }
            else
            {
                if (WriteMsvcStringLocked(valPtr, rawVal))
                {
                    method = 2;
                    return true;
                }
            }
        }
        return false;
    }

    private bool WriteMsvcStringLocked(ulong valPtr, string text)
    {
        var raw = new byte[32];
        if (!ReadMemoryLocked(valPtr, raw)) return false;
        long curSize = BitConverter.ToInt64(raw, StringSizeOffset);
        int capacity = BitConverter.ToInt32(raw, StringAllocOffset);
        bool inlineShape = capacity == 15 && curSize >= 0 && curSize <= 15;
        bool heapShape = capacity > 15 && capacity < 0x40000000 && curSize >= 0 && curSize <= capacity;
        if (!inlineShape && !heapShape) return false;

        var utf8 = Encoding.UTF8.GetBytes(text);
        if (utf8.Length > 0x10000) return false;

        if (utf8.Length <= 15)
        {
            var obj = new byte[32];
            Buffer.BlockCopy(utf8, 0, obj, 0, utf8.Length);
            BitConverter.GetBytes(utf8.Length).CopyTo(obj, 16);
            BitConverter.GetBytes(15).CopyTo(obj, 24);
            return WriteProtectedMemoryLocked(valPtr, obj);
        }

        if (capacity < utf8.Length) return false;
        ulong bufPtr = BitConverter.ToUInt64(raw, 0);
        if (!IsValidPtr(bufPtr)) return false;
        var payload = new byte[utf8.Length + 1];
        Buffer.BlockCopy(utf8, 0, payload, 0, utf8.Length);
        if (!WriteProtectedMemoryLocked(bufPtr, payload)) return false;
        return WriteProtectedMemoryLocked(valPtr + StringSizeOffset, BitConverter.GetBytes((long)utf8.Length));
    }

    private ulong FindFlagGetterSetterLocked(string name)
    {
        if (_pointerCache.TryGetValue(name, out var cached)) return cached;
        if (_unresolvedCache.Contains(name)) return 0;

        ulong b1 = Fnv1a64(name) & _mapMask;
        ulong found = ScanBucketLocked(b1, name);
        if (found != 0)
        {
            _pointerCache[name] = found;
            return found;
        }
        ulong b2 = Fnv1a32(name) & _mapMask;
        if (b2 != b1)
        {
            found = ScanBucketLocked(b2, name);
            if (found != 0)
            {
                _pointerCache[name] = found;
                return found;
            }
        }
        _unresolvedCache.Add(name);
        return 0;
    }

    private ulong ScanBucketLocked(ulong bucketIndex, string name)
    {
        var bucketBuf = new byte[16];
        if (!ReadMemoryLocked(_mapList + bucketIndex * 16UL, bucketBuf)) return 0;
        ulong node = BitConverter.ToUInt64(bucketBuf, 0);
        if (!IsValidPtr(node) || node == _mapEnd) return 0;

        var entryBuf = new byte[64];
        var visited = new HashSet<ulong>();
        for (int i = 0; i < 128; i++)
        {
            if (!visited.Add(node)) break;
            if (!ReadMemoryLocked(node, entryBuf)) break;
            ulong next = BitConverter.ToUInt64(entryBuf, EntryNextOffset);
            if (ReadNodeNameLocked(entryBuf, out var entryName) && string.Equals(entryName, name, StringComparison.Ordinal))
            {
                ulong gs = BitConverter.ToUInt64(entryBuf, EntryGetterSetterOffset);
                if (IsValidPtr(gs)) return gs;
            }
            if (!IsValidPtr(next) || next == node) break;
            node = next;
        }
        return 0;
    }

    private bool ReadNodeNameLocked(byte[] entryBuf, out string name)
    {
        name = "";
        int size = BitConverter.ToInt32(entryBuf, EntryStringOffset + StringSizeOffset);
        if (size <= 0 || size > 256) return false;
        int alloc = BitConverter.ToInt32(entryBuf, EntryStringOffset + StringAllocOffset);
        if (alloc > 15)
        {
            ulong ptr = BitConverter.ToUInt64(entryBuf, EntryStringOffset);
            if (!IsValidPtr(ptr)) return false;
            var buf = new byte[size];
            if (!ReadMemoryLocked(ptr, buf)) return false;
            name = Encoding.UTF8.GetString(buf);
            return true;
        }
        name = Encoding.UTF8.GetString(entryBuf, EntryStringOffset, size);
        return true;
    }

    private ulong FindSingletonLocked()
    {
        if (_engineOffsets.TryGetValue("FFlagList.Pointer", out var rva) && rva != 0)
        {
            if (ReadUInt64Locked(_moduleBase + rva, out var val) && FlagMapLooksValidLocked(val))
            {
                _singleton = val + 8;
                return _singleton;
            }
        }
        foreach (var off in FallbackFlagListRvas)
        {
            if (ReadUInt64Locked(_moduleBase + off, out var val) && FlagMapLooksValidLocked(val))
            {
                _singleton = val + 8;
                return _singleton;
            }
        }
        return 0;
    }

    private bool FlagMapLooksValidLocked(ulong registry)
    {
        if (!IsValidPtr(registry)) return false;
        var head = new byte[0x40];
        if (!ReadMemoryLocked(registry, head)) return false;
        ulong end = BitConverter.ToUInt64(head, 0x08);
        ulong size = BitConverter.ToUInt64(head, 0x10);
        ulong buckets = BitConverter.ToUInt64(head, 0x18);
        ulong mask = BitConverter.ToUInt64(head, 0x30);
        ulong count = BitConverter.ToUInt64(head, 0x38);
        if (!IsValidPtr(end) || !IsValidPtr(buckets)) return false;
        if (size < 1000 || size > 400000) return false;
        if (mask == 0 || ((mask + 1) & mask) != 0) return false;
        if (count == 0 || count > 0x100000 || count != mask + 1) return false;
        return true;
    }

    private bool GetMapHeaderLocked()
    {
        if (_singleton != 0 && _mapMask != 0 && _mapList != 0) return true;
        if (_singleton == 0) FindSingletonLocked();
        if (_singleton == 0) return false;
        if (!ReadUInt64Locked(_singleton + MapEndOffset, out var end)) return false;
        if (!ReadUInt64Locked(_singleton + MapListOffset, out var list)) return false;
        if (!ReadUInt64Locked(_singleton + MapMaskOffset, out var mask)) return false;
        if (!IsValidPtr(end) || !IsValidPtr(list) || mask == 0) return false;
        _mapEnd = end;
        _mapList = list;
        _mapMask = mask;
        return true;
    }

    private ulong ResolveDataModelLocked()
    {
        if (ReadUInt64Locked(_moduleBase + GetEngineOff("FakeDataModel.Pointer", 0x940d350UL), out var fdm) && fdm != 0 &&
            ReadUInt64Locked(fdm + GetEngineOff("FakeDataModel.RealDataModel", 0x1f8UL), out var dm) && IsValidPtr(dm))
        {
            return dm;
        }
        if (ReadUInt64Locked(_moduleBase + GetEngineOff("VisualEngine.Pointer", 0x8e87878UL), out var ve) && ve != 0 &&
            ReadUInt64Locked(ve + GetEngineOff("VisualEngine.FakeDataModel", 0xaf0UL), out var vfdm) && vfdm != 0 &&
            ReadUInt64Locked(vfdm + GetEngineOff("FakeDataModel.RealDataModel", 0x1f8UL), out dm) && IsValidPtr(dm))
        {
            return dm;
        }
        return 0;
    }

    private ulong FindChildByNameLocked(ulong parent, string target)
    {
        ulong csOff = GetEngineOff("Instance.ChildrenStart", 0x70UL);
        ulong ceOff = GetEngineOff("Instance.ChildrenEnd", 0x8UL);
        if (!ReadUInt64Locked(parent + csOff, out var s) || s == 0) return 0;
        if (!ReadUInt64Locked(s, out var beg) || !ReadUInt64Locked(s + ceOff, out var end) || beg == 0 || end < beg) return 0;
        if (end > beg + 512UL * 0x10UL) end = beg + 512UL * 0x10UL;
        for (ulong c = beg; c <= end; c += 0x10UL)
        {
            if (!ReadUInt64Locked(c, out var ch) || ch == 0) continue;
            var nm = ReadInstanceNameLocked(ch);
            if (string.Equals(nm, target, StringComparison.Ordinal)) return ch;
        }
        return 0;
    }

    private ulong FindChildByClassLocked(ulong parent, string targetClass)
    {
        ulong csOff = GetEngineOff("Instance.ChildrenStart", 0x70UL);
        ulong ceOff = GetEngineOff("Instance.ChildrenEnd", 0x8UL);
        if (!ReadUInt64Locked(parent + csOff, out var s) || s == 0) return 0;
        if (!ReadUInt64Locked(s, out var beg) || !ReadUInt64Locked(s + ceOff, out var end) || beg == 0 || end < beg) return 0;
        if (end > beg + 512UL * 0x10UL) end = beg + 512UL * 0x10UL;
        for (ulong c = beg; c <= end; c += 0x10UL)
        {
            if (!ReadUInt64Locked(c, out var ch) || ch == 0) continue;
            var cls = ReadInstanceClassLocked(ch);
            if (string.Equals(cls, targetClass, StringComparison.Ordinal)) return ch;
        }
        return 0;
    }

    private string? ReadInstanceClassLocked(ulong inst)
    {
        ulong cdOff = GetEngineOff("Instance.ClassDescriptor", 0x18UL);
        ulong cnOff = GetEngineOff("Instance.ClassName", 0x8UL);
        if (!ReadUInt64Locked(inst + cdOff, out var cd) || !IsValidPtr(cd)) return null;
        if (!ReadUInt64Locked(cd + cnOff, out var cnPtr) || !IsValidPtr(cnPtr)) return null;
        var s = ReadRobloxStringLocked(cnPtr);
        if (!string.IsNullOrEmpty(s)) return s;
        return ReadRobloxStringLocked(cd + cnOff);
    }

    private string? ReadInstanceNameLocked(ulong inst)
    {
        ulong ncOff = GetEngineOff("Instance.NameContainer", 0x68UL);
        ulong nmOff = GetEngineOff("Instance.Name", 0x68UL);
        if (!ReadUInt64Locked(inst + ncOff, out var nc) || nc == 0) return null;
        var s = ReadRobloxStringLocked(nc);
        if (!string.IsNullOrEmpty(s)) return s;
        if (nmOff != 0 && nmOff != ncOff) return ReadRobloxStringLocked(nc + nmOff);
        return null;
    }

    private string? ReadRobloxStringLocked(ulong addr)
    {
        if (!IsValidPtr(addr)) return null;
        var raw = new byte[32];
        if (!ReadMemoryLocked(addr, raw)) return null;
        int len = BitConverter.ToInt32(raw, 0x10);
        int cap = BitConverter.ToInt32(raw, 0x18);
        if (len <= 0 || len > 0x4000 || cap < 0 || cap > 0x10000) return null;
        if (cap >= 16 || len >= 16)
        {
            ulong ptr = BitConverter.ToUInt64(raw, 0);
            if (!IsValidPtr(ptr)) return null;
            var buf = new byte[len];
            if (!ReadMemoryLocked(ptr, buf)) return null;
            return Encoding.UTF8.GetString(buf);
        }
        return Encoding.UTF8.GetString(raw, 0, len);
    }

    private bool ReadUInt64Locked(ulong addr, out ulong val)
    {
        val = 0;
        if (!IsValidPtr(addr)) return false;
        Span<byte> buf = stackalloc byte[8];
        if (!ReadMemoryLocked(addr, buf)) return false;
        val = BitConverter.ToUInt64(buf);
        return true;
    }

    private bool ReadFloatLocked(ulong addr, out float val)
    {
        val = 0;
        if (!IsValidPtr(addr)) return false;
        Span<byte> buf = stackalloc byte[4];
        if (!ReadMemoryLocked(addr, buf)) return false;
        val = BitConverter.ToSingle(buf);
        return float.IsFinite(val);
    }

    private bool ReadDoubleLocked(ulong addr, out double val)
    {
        val = 0;
        if (!IsValidPtr(addr)) return false;
        Span<byte> buf = stackalloc byte[8];
        if (!ReadMemoryLocked(addr, buf)) return false;
        val = BitConverter.ToDouble(buf);
        return double.IsFinite(val);
    }

    private bool ReadMemoryLocked(ulong addr, Span<byte> buffer)
    {
        if (_processHandle == IntPtr.Zero || !IsValidPtr(addr) || buffer.Length == 0) return false;
        unsafe
        {
            fixed (byte* ptr = buffer)
            {
                int status = NtReadVirtualMemory(_processHandle, (IntPtr)addr, (IntPtr)ptr, (nuint)buffer.Length, out var read);
                if (status == 0 && (int)read == buffer.Length) return true;
                return ReadProcessMemory(_processHandle, (IntPtr)addr, (IntPtr)ptr, (nuint)buffer.Length, out read) && (int)read == buffer.Length;
            }
        }
    }

    private bool WriteProtectedMemoryLocked(ulong addr, ReadOnlySpan<byte> data)
    {
        if (_processHandle == IntPtr.Zero || !IsValidPtr(addr) || data.Length == 0)
        {
            _lastError = "invalid handle/ptr";
            return false;
        }
        unsafe
        {
            fixed (byte* ptr = data)
            {
                int nt1 = NtWriteVirtualMemory(_processHandle, (IntPtr)addr, (IntPtr)ptr, (nuint)data.Length, out var written);
                if (nt1 == 0 && (int)written == data.Length) return true;

                if (VirtualProtectEx(_processHandle, (IntPtr)addr, (nuint)data.Length, PageExecuteReadWrite, out var oldProt))
                {
                    int status = NtWriteVirtualMemory(_processHandle, (IntPtr)addr, (IntPtr)ptr, (nuint)data.Length, out written);
                    VirtualProtectEx(_processHandle, (IntPtr)addr, (nuint)data.Length, oldProt, out _);
                    if (status == 0 && (int)written == data.Length) return true;
                    nt1 = status;
                }

                if (WriteProcessMemory(_processHandle, (IntPtr)addr, (IntPtr)ptr, (nuint)data.Length, out written) &&
                    (int)written == data.Length)
                {
                    return true;
                }

                _lastError = $"nt=0x{nt1:X8},w32={Marshal.GetLastWin32Error()}";
                return false;
            }
        }
    }

    private bool IsAttachedLocked()
    {
        if (_processHandle == IntPtr.Zero || _pid == 0)
        {
            _livenessMisses = 0;
            return false;
        }
        if (!GetExitCodeProcess(_processHandle, out var code))
        {
            var probe = OpenProcess(ProcessQueryLimitedInfo, false, _pid);
            if (probe != IntPtr.Zero)
            {
                CloseHandle(probe);
                _livenessMisses = 0;
                return true;
            }
            if (++_livenessMisses < 4) return true;
            DetachLocked();
            return false;
        }
        _livenessMisses = 0;
        if (code != StillActive)
        {
            DetachLocked();
            return false;
        }
        return true;
    }

    private bool ResolveModuleBaseLocked(out ulong baseAddr, out uint size)
    {
        baseAddr = 0;
        size = 0;
        var modules = new IntPtr[1024];
        for (int attempt = 0; attempt < 10; attempt++)
        {
            if (EnumProcessModulesEx(_processHandle, modules, (uint)(modules.Length * IntPtr.Size), out var needed, 0x03))
            {
                int count = (int)(needed / (uint)IntPtr.Size);
                var sb = new StringBuilder(260);
                for (int i = 0; i < count; i++)
                {
                    sb.Clear();
                    if (GetModuleBaseNameW(_processHandle, modules[i], sb, sb.Capacity) > 0 &&
                        string.Equals(sb.ToString(), "RobloxPlayerBeta.exe", StringComparison.OrdinalIgnoreCase))
                    {
                        if (GetModuleInformation(_processHandle, modules[i], out var info, (uint)Marshal.SizeOf<ModuleInfo>()))
                        {
                            baseAddr = (ulong)info.lpBaseOfDll;
                            size = info.SizeOfImage;
                            return baseAddr != 0;
                        }
                    }
                }
            }
            Thread.Sleep(150);
        }
        return false;
    }

    private ulong GetEngineOff(string key, ulong fallback)
    {
        return _engineOffsets.TryGetValue(key, out var val) && val != 0 ? val : fallback;
    }

    private static string DetectVersionFromHandle(IntPtr hProc)
    {
        var sb = new StringBuilder(1024);
        int len = sb.Capacity;
        if (!QueryFullProcessImageNameW(hProc, 0, sb, ref len)) return "";
        var m = Regex.Match(sb.ToString(), @"version-[a-f0-9]{16}", RegexOptions.IgnoreCase);
        return m.Success ? m.Value.ToLowerInvariant() : "";
    }

    private static uint FindRobloxPid()
    {
        try
        {
            foreach (var p in Process.GetProcessesByName("RobloxPlayerBeta"))
            {
                try { if (!p.HasExited) return (uint)p.Id; } catch { } finally { p.Dispose(); }
            }
        }
        catch
        {
        }
        return 0;
    }

    private void WriteOuttopFile(int applied, int total, List<(string Name, string Value)> sample)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            var sb = new StringBuilder();
            sb.AppendLine($"Updated: {DateTime.UtcNow:o}");
            sb.AppendLine($"PID: {_pid} | Version: {_attachedVersion} | Applied: {applied}/{total}");
            foreach (var (n, v) in sample)
            {
                sb.AppendLine($"{n} = {v}");
            }
            File.WriteAllText(Path.Combine(AppPaths.InstallRoot, "outtop"), sb.ToString());
        }
        catch
        {
        }
    }

    private static string StripPrefix(string key)
    {
        foreach (var p in FlagPrefixes)
        {
            if (key.StartsWith(p, StringComparison.Ordinal)) return key[p.Length..];
        }
        return key;
    }

    private static ulong Fnv1a64(string text)
    {
        ulong h = Fnv64Basis;
        foreach (char c in text)
        {
            h ^= (byte)c;
            h *= Fnv64Prime;
        }
        return h;
    }

    private static uint Fnv1a32(string text)
    {
        uint h = Fnv32Basis;
        foreach (char c in text)
        {
            h ^= (byte)c;
            h *= Fnv32Prime;
        }
        return h;
    }

    private static bool IsValidPtr(ulong p) => p >= MinValidPtr && p <= MaxValidPtr;

    private static byte?[] ParsePattern(string hex)
    {
        return hex.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Select(tok => tok == "??" ? (byte?)null : Convert.ToByte(tok, 16))
            .ToArray();
    }

    private static string ParseClientVersion(string hpp)
    {
        var m = Regex.Match(hpp, @"ClientVersion\s*=\s*""([^""]+)""");
        return m.Success ? m.Groups[1].Value.Trim() : "";
    }

    private static Dictionary<string, ulong> ParseFFlagsHpp(string text)
    {
        var map = new Dictionary<string, ulong>(StringComparer.Ordinal);
        int start = text.IndexOf("namespace FFlags", StringComparison.Ordinal);
        string body = start >= 0 ? text[start..] : text;
        foreach (Match m in Regex.Matches(body, @"uintptr_t\s+([A-Za-z0-9_]+)\s*=\s*0x([0-9a-fA-F]+)\s*;"))
        {
            if (ulong.TryParse(m.Groups[2].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var val))
            {
                map[m.Groups[1].Value] = val;
            }
        }
        return map;
    }

    private static Dictionary<string, ulong> ParseEngineOffsetsHpp(string text)
    {
        var map = new Dictionary<string, ulong>(StringComparer.Ordinal);
        var stack = new List<string>();
        foreach (var rawLine in text.Split('\n'))
        {
            var line = rawLine.Trim();
            var nsMatch = Regex.Match(line, @"namespace\s+([A-Za-z0-9_]+)");
            if (nsMatch.Success)
            {
                var nsName = nsMatch.Groups[1].Value;
                if (!string.Equals(nsName, "Offsets", StringComparison.OrdinalIgnoreCase))
                {
                    stack.Add(nsName);
                }
                continue;
            }
            if (line.StartsWith("}", StringComparison.Ordinal) && stack.Count > 0)
            {
                stack.RemoveAt(stack.Count - 1);
                continue;
            }
            var offMatch = Regex.Match(line, @"uintptr_t\s+([A-Za-z0-9_]+)\s*=\s*0x([0-9a-fA-F]+)\s*;");
            if (offMatch.Success &&
                ulong.TryParse(offMatch.Groups[2].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var val))
            {
                var key = stack.Count > 0 ? $"{string.Join(".", stack)}.{offMatch.Groups[1].Value}" : offMatch.Groups[1].Value;
                map[key] = val;
            }
        }
        return map;
    }

    private static async Task<string?> TryFetchStringAsync(string url)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.TryAddWithoutValidation("User-Agent", "Leitostrap/8.0");
            using var res = await Http.SendAsync(req);
            return res.IsSuccessStatusCode ? await res.Content.ReadAsStringAsync() : null;
        }
        catch
        {
            return null;
        }
    }

    private static async Task<string?> SafeReadTextAsync(string path)
    {
        try { return await File.ReadAllTextAsync(path); } catch { return null; }
    }

    private static async Task SafeWriteTextAsync(string path, string content)
    {
        try { await File.WriteAllTextAsync(path, content); } catch { }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ModuleInfo
    {
        public IntPtr lpBaseOfDll;
        public uint SizeOfImage;
        public IntPtr EntryPoint;
    }

    private bool WriteRobloxStringAllocLocked(ulong addr, string text)
    {
        if (!IsValidPtr(addr)) return false;
        var utf8 = Encoding.UTF8.GetBytes(text ?? "");
        if (utf8.Length > 0x10000) return false;

        if (utf8.Length <= 15)
        {
            var obj = new byte[32];
            Buffer.BlockCopy(utf8, 0, obj, 0, utf8.Length);
            BitConverter.GetBytes(utf8.Length).CopyTo(obj, 16);
            BitConverter.GetBytes(15).CopyTo(obj, 24);
            return WriteProtectedMemoryLocked(addr, obj);
        }

        var raw = new byte[32];
        if (ReadMemoryLocked(addr, raw))
        {
            int curCap = BitConverter.ToInt32(raw, 24);
            ulong curPtr = BitConverter.ToUInt64(raw, 0);
            if (curCap >= utf8.Length && curCap <= 0x10000 && IsValidPtr(curPtr))
            {
                var bufPayload = new byte[utf8.Length + 1];
                Buffer.BlockCopy(utf8, 0, bufPayload, 0, utf8.Length);
                if (WriteProtectedMemoryLocked(curPtr, bufPayload))
                {
                    return WriteProtectedMemoryLocked(addr + StringSizeOffset, BitConverter.GetBytes((long)utf8.Length));
                }
            }
        }

        int allocCap = Math.Max(64, ((utf8.Length + 31) / 16) * 16);
        IntPtr remote = VirtualAllocEx(_processHandle, IntPtr.Zero, (nuint)allocCap, 0x3000, 0x04);
        if (remote == IntPtr.Zero) return false;

        var payload = new byte[utf8.Length + 1];
        Buffer.BlockCopy(utf8, 0, payload, 0, utf8.Length);
        if (!WriteProtectedMemoryLocked((ulong)remote, payload)) return false;

        var sso = new byte[32];
        BitConverter.GetBytes((ulong)remote).CopyTo(sso, 0);
        BitConverter.GetBytes((long)utf8.Length).CopyTo(sso, 16);
        BitConverter.GetBytes((long)(allocCap - 1)).CopyTo(sso, 24);
        return WriteProtectedMemoryLocked(addr, sso);
    }

    internal IReadOnlyDictionary<string, ulong> SnapshotEngineOffsets()
    {
        lock (_sync)
        {
            return new Dictionary<string, ulong>(_engineOffsets, StringComparer.Ordinal);
        }
    }

    internal void EmitLog(string level, string msg) => Log(level, msg);

    internal sealed class RobloxMemCtx
    {
        private readonly MemoryFFlagsService _svc;
        internal RobloxMemCtx(MemoryFFlagsService svc) => _svc = svc;

        public ulong ModuleBase => _svc._moduleBase;
        public ulong Off(string key, ulong fallback) => _svc.GetEngineOff(key, fallback);
        public ulong ResolveDataModel() => _svc.ResolveDataModelLocked();
        public ulong FindChildByName(ulong parent, string name) => _svc.FindChildByNameLocked(parent, name);
        public ulong FindChildByClass(ulong parent, string cls) => _svc.FindChildByClassLocked(parent, cls);
        public bool ReadUInt64(ulong addr, out ulong v) => _svc.ReadUInt64Locked(addr, out v);
        public bool ReadFloat(ulong addr, out float v) => _svc.ReadFloatLocked(addr, out v);
        public bool WriteByte(ulong addr, byte v) => _svc.WriteProtectedMemoryLocked(addr, new[] { v });
        public bool WriteFloat(ulong addr, float v) => _svc.WriteProtectedMemoryLocked(addr, BitConverter.GetBytes(v));
        public bool WriteColor3(ulong addr, float r, float g, float b)
        {
            var buf = new byte[12];
            BitConverter.GetBytes(r).CopyTo(buf, 0);
            BitConverter.GetBytes(g).CopyTo(buf, 4);
            BitConverter.GetBytes(b).CopyTo(buf, 8);
            return _svc.WriteProtectedMemoryLocked(addr, buf);
        }
        public bool WriteVector3(ulong addr, float x, float y, float z) => WriteColor3(addr, x, y, z);
        public bool WriteRobloxString(ulong addr, string s) => _svc.WriteRobloxStringAllocLocked(addr, s);
    }

    internal bool ExecuteWithContext(Func<RobloxMemCtx, bool> fn)
    {
        if (!Monitor.TryEnter(_sync, 250)) return false;
        try
        {
            if (!IsAttachedLocked())
            {
                if (!Attach(0)) return false;
            }
            if (_engineOffsets.Count == 0)
            {
                SeedDefaultEngineOffsets();
            }
            return fn(new RobloxMemCtx(this));
        }
        catch
        {
            return false;
        }
        finally
        {
            Monitor.Exit(_sync);
        }
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr VirtualAllocEx(IntPtr hProcess, IntPtr lpAddress, nuint dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetExitCodeProcess(IntPtr hProcess, out uint lpExitCode);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool QueryFullProcessImageNameW(IntPtr hProcess, int dwFlags, StringBuilder lpExeName, ref int lpdwSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool VirtualProtectEx(IntPtr hProcess, IntPtr lpAddress, nuint dwSize, uint flNewProtect, out uint lpflOldProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, nuint nSize, out nuint lpNumberOfBytesRead);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool WriteProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, nuint nSize, out nuint lpNumberOfBytesWritten);

    [DllImport("ntdll.dll")]
    private static extern int NtReadVirtualMemory(IntPtr ProcessHandle, IntPtr BaseAddress, IntPtr Buffer, nuint NumberOfBytesToRead, out nuint NumberOfBytesRead);

    [DllImport("ntdll.dll")]
    private static extern int NtWriteVirtualMemory(IntPtr ProcessHandle, IntPtr BaseAddress, IntPtr Buffer, nuint NumberOfBytesToWrite, out nuint NumberOfBytesWritten);

    [DllImport("psapi.dll", SetLastError = true)]
    private static extern bool EnumProcessModulesEx(IntPtr hProcess, [Out] IntPtr[] lphModule, uint cb, out uint lpcbNeeded, uint dwFilterFlag);

    [DllImport("psapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint GetModuleBaseNameW(IntPtr hProcess, IntPtr hModule, StringBuilder lpBaseName, int nSize);

    [DllImport("psapi.dll", SetLastError = true)]
    private static extern bool GetModuleInformation(IntPtr hProcess, IntPtr hModule, out ModuleInfo lpmodinfo, uint cb);
}

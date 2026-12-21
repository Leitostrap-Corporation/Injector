using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Leitostrap;

public sealed class OverlayConfig
{
    public bool Enabled { get; set; }
    public bool ShowKeystrokes { get; set; } = true;
    public bool ShowStats { get; set; } = true;
    public bool ShowSpotify { get; set; } = true;
    public float Scale { get; set; } = 1.0f;
    public float Opacity { get; set; } = 0.90f;
    public string AccentHex { get; set; } = "#ef4444";
    public string BgHex { get; set; } = "#0e1014";
    public string FontFamily { get; set; } = "Segoe UI";
    public string AnimationStyle { get; set; } = "pulse";
    public int EditVkCode { get; set; } = 0xA1;
    public string EditKeyName { get; set; } = "RightShift";
    public int KeyX { get; set; } = 28;
    public int KeyY { get; set; } = 68;
    public int StatsX { get; set; } = 28;
    public int StatsY { get; set; } = 18;
    public int SpotifyX { get; set; } = 28;
    public int SpotifyY { get; set; } = 248;
}

public sealed class OverlayForm : Form
{
    private delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

    private const int WhKeyboardLl = 13;
    private const int WhMouseLl = 14;
    private const int WmKeyDown = 0x0100;
    private const int WmKeyUp = 0x0101;
    private const int WmSysKeyDown = 0x0104;
    private const int WmSysKeyUp = 0x0105;
    private const int WmLButtonDown = 0x0201;
    private const int WmLButtonUp = 0x0202;
    private const int WmRButtonDown = 0x0204;
    private const int WmRButtonUp = 0x0205;
    private const int WmXButtonDown = 0x020B;
    private const int WmXButtonUp = 0x020C;

    private const int VkLShift = 0xA0;
    private const int VkRShift = 0xA1;
    private const int VkShift = 0x10;
    private const int VkLControl = 0xA2;
    private const int VkRControl = 0xA3;
    private const int VkControl = 0x11;

    private const byte VkMediaNextTrack = 0xB0;
    private const byte VkMediaPrevTrack = 0xB1;
    private const byte VkMediaPlayPause = 0xB3;
    private const uint KeyeventfKeyup = 0x0002;

    private const int WsExLayered = 0x00080000;
    private const int WsExTransparent = 0x00000020;
    private const int WsExToolWindow = 0x00000080;
    private const int WsExTopMost = 0x00000008;
    private const int WsExNoActivate = 0x08000000;
    private const int GwlExStyle = -20;
    private const int WmNcHitTest = 0x0084;
    private const int HtTransparent = -1;

    [StructLayout(LayoutKind.Sequential)]
    private struct KbdLlHookStruct { public uint vkCode; public uint scanCode; public uint flags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    private struct PointStruct { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MsLlHookStruct { public PointStruct pt; public uint mouseData; public uint flags; public uint time; public IntPtr dwExtraInfo; }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll")]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(6) };

    private OverlayConfig _config = new();
    private bool _editMode;
    private int _serverPort;
    private readonly WebView2 _webView;
    private bool _webReady;
    private bool _webInitStarted;

    private readonly HashSet<int> _downKeys = new();
    private bool _lmbDown;
    private bool _rmbDown;
    private bool _xb1Down;
    private bool _xb2Down;
    private bool _editKeyLatch;
    private bool _inputDirty;

    private readonly Queue<long> _lmbClicks = new();
    private readonly Queue<long> _rmbClicks = new();
    private readonly object _inputGate = new();
    private int _lastLmbCps;
    private int _lastRmbCps;
    private long _lastCpsCheck;

    private IntPtr _kbHook = IntPtr.Zero;
    private IntPtr _mouseHook = IntPtr.Zero;
    private HookProc? _kbProc;
    private HookProc? _mouseProc;

    private readonly System.Windows.Forms.Timer _inputTimer;
    private readonly System.Windows.Forms.Timer _telemetryTimer;
    private bool _telemetryBusy;

    private string _robloxFps = "--";
    private string _robloxPing = "--";
    private string _serverLocation = "";
    private string _lastServerIp = "";
    private readonly Dictionary<string, string> _geoCache = new(StringComparer.OrdinalIgnoreCase);
    private double _fpsEma;
    private string _activeGameName = "Idle";
    private bool _robloxRunning;

    private string _spotifyRawTitle = "";
    private string _spotifySong = "Spotify Not Running";
    private string _spotifyArtist = "Open Spotify to sync";
    private string _spotifyAlbum = "";
    private bool _spotifyPlaying;
    private int _spotifyPausedMisses;
    private int _trackDurationSec = 210;
    private string _spotArtDataUrl = "";
    private string _spotTintRgb = "29, 185, 84";
    private string _spotDarkRgb = "16, 26, 20";
    private string _fetchedArtQuery = "";

    public event Action<OverlayConfig>? ConfigChanged;
    public event Action<string, string, string, bool>? TelemetryUpdated;

    public OverlayForm()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);

        var keyColor = Color.FromArgb(1, 2, 3);
        BackColor = keyColor;
        TransparencyKey = keyColor;

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.Transparent
        };
        Controls.Add(_webView);

        _inputTimer = new System.Windows.Forms.Timer { Interval = 33 };
        _inputTimer.Tick += (_, _) => FlushInputState();

        _telemetryTimer = new System.Windows.Forms.Timer { Interval = 1000 };
        _telemetryTimer.Tick += async (_, _) => await RefreshTelemetryAsync();
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= WsExLayered | WsExToolWindow | WsExTopMost | WsExNoActivate | WsExTransparent;
            return cp;
        }
    }

    protected override bool ShowWithoutActivation => true;

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WmNcHitTest && !_editMode)
        {
            m.Result = (IntPtr)HtTransparent;
            return;
        }
        base.WndProc(ref m);
    }

    public OverlayConfig CurrentConfig => _config;
    public string LatestFps => _robloxFps;
    public string LatestPing => _robloxPing;
    public string LatestSpotifyTrack => _spotifyPlaying ? $"{_spotifySong} — {_spotifyArtist}" : _spotifySong;

    public void SetPort(int port)
    {
        _serverPort = port;
    }

    private async Task EnsureWebViewAsync()
    {
        if (_webInitStarted || _serverPort <= 0) return;
        _webInitStarted = true;
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, AppPaths.WebViewUserData);
            await _webView.EnsureCoreWebView2Async(env);
            _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _webView.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _webView.CoreWebView2.WebMessageReceived += OnOverlayWebMessage;
            _webView.CoreWebView2.Navigate("http://127.0.0.1:" + _serverPort + "/overlay.html");
        }
        catch
        {
        }
    }

    private void OnOverlayWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (!root.TryGetProperty("type", out var tEl)) return;
            switch (tEl.GetString())
            {
                case "overlayReady":
                    _webReady = true;
                    PushConfigToWeb();
                    PushEditModeToWeb();
                    PushStatsToWeb();
                    PushSpotifyToWeb(false);
                    FlushInputState(true);
                    break;
                case "overlayPos":
                    if (root.TryGetProperty("keyX", out var kx)) _config.KeyX = kx.GetInt32();
                    if (root.TryGetProperty("keyY", out var ky)) _config.KeyY = ky.GetInt32();
                    if (root.TryGetProperty("statsX", out var sx)) _config.StatsX = sx.GetInt32();
                    if (root.TryGetProperty("statsY", out var sy)) _config.StatsY = sy.GetInt32();
                    if (root.TryGetProperty("spotifyX", out var spx)) _config.SpotifyX = spx.GetInt32();
                    if (root.TryGetProperty("spotifyY", out var spy)) _config.SpotifyY = spy.GetInt32();
                    ConfigChanged?.Invoke(_config);
                    break;
                case "mediaPrev":
                    SendMediaPrev();
                    break;
                case "mediaPlayPause":
                    SendMediaPlayPause();
                    _spotifyPlaying = !_spotifyPlaying;
                    PushSpotifyToWeb(false);
                    break;
                case "mediaNext":
                    SendMediaNext();
                    break;
            }
        }
        catch
        {
        }
    }

    private void PostWeb(object payload)
    {
        if (!_webReady || _webView.CoreWebView2 == null) return;
        try
        {
            _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(payload));
        }
        catch
        {
        }
    }

    private void PushConfigToWeb()
    {
        PostWeb(new
        {
            type = "config",
            config = new
            {
                enabled = _config.Enabled,
                showKeystrokes = _config.ShowKeystrokes,
                showStats = _config.ShowStats,
                showSpotify = _config.ShowSpotify,
                scale = _config.Scale,
                opacity = _config.Opacity,
                accentHex = _config.AccentHex,
                bgHex = _config.BgHex,
                fontFamily = _config.FontFamily,
                animationStyle = _config.AnimationStyle,
                editKeyName = _config.EditKeyName,
                keyX = _config.KeyX,
                keyY = _config.KeyY,
                statsX = _config.StatsX,
                statsY = _config.StatsY,
                spotifyX = _config.SpotifyX,
                spotifyY = _config.SpotifyY
            }
        });
    }

    private void PushEditModeToWeb()
    {
        PostWeb(new { type = "editMode", enabled = _editMode });
    }

    private void PushStatsToWeb()
    {
        var fpsDisplay = _robloxFps.Replace(" fps", "", StringComparison.OrdinalIgnoreCase).Replace(" FPS", "", StringComparison.OrdinalIgnoreCase);
        var pingDisplay = _robloxPing.Replace(" ms", "", StringComparison.OrdinalIgnoreCase);
        var loc = string.IsNullOrWhiteSpace(_serverLocation) ? _activeGameName : _serverLocation;
        PostWeb(new { type = "stats", fps = fpsDisplay, ping = pingDisplay, location = loc });
    }

    private void PushSpotifyToWeb(bool resetProgress)
    {
        var sub = string.IsNullOrWhiteSpace(_spotifyAlbum) ? _spotifyArtist : $"{_spotifyArtist} — {_spotifyAlbum}";
        PostWeb(new
        {
            type = "spotify",
            song = _spotifySong,
            sub,
            playing = _spotifyPlaying,
            durationSec = _trackDurationSec,
            resetProgress,
            tintRgb = _spotTintRgb,
            darkRgb = _spotDarkRgb,
            artDataUrl = string.IsNullOrWhiteSpace(_spotArtDataUrl) ? null : _spotArtDataUrl,
            clearArt = string.IsNullOrWhiteSpace(_spotArtDataUrl)
        });
    }

    public void ApplyConfig(OverlayConfig config)
    {
        _config = config;
        if (_config.Enabled)
        {
            InstallHooks();
            Bounds = Screen.PrimaryScreen?.Bounds ?? Bounds;
            if (!Visible) Show();
            _ = EnsureWebViewAsync();
            UpdateClickThrough();
            _inputTimer.Start();
            _telemetryTimer.Start();
            PushConfigToWeb();
            _ = RefreshTelemetryAsync();
        }
        else
        {
            _editMode = false;
            _inputTimer.Stop();
            _telemetryTimer.Stop();
            RemoveHooks();
            PushConfigToWeb();
            PushEditModeToWeb();
            if (Visible) Hide();
        }
    }

    public void SetEditMode(bool enabled)
    {
        _editMode = enabled;
        UpdateClickThrough();
        PushEditModeToWeb();
        if (enabled && Visible) Activate();
    }

    public void SetExternalContext(string gameName, bool robloxRunning)
    {
        var nextName = robloxRunning
            ? (string.IsNullOrWhiteSpace(gameName) ? "Roblox Home" : gameName)
            : "Idle";
        if (nextName != _activeGameName || robloxRunning != _robloxRunning)
        {
            _robloxRunning = robloxRunning;
            _activeGameName = nextName;
            if (!robloxRunning)
            {
                _robloxFps = "--";
                _robloxPing = "--";
                _serverLocation = "";
                _lastServerIp = "";
                _fpsEma = 0;
            }
            PushStatsToWeb();
        }
    }

    public static void SendMediaPrev() => TapMediaKey(VkMediaPrevTrack);
    public static void SendMediaPlayPause() => TapMediaKey(VkMediaPlayPause);
    public static void SendMediaNext() => TapMediaKey(VkMediaNextTrack);

    private static void TapMediaKey(byte vk)
    {
        try
        {
            keybd_event(vk, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, KeyeventfKeyup, UIntPtr.Zero);
        }
        catch
        {
        }
    }

    private void UpdateClickThrough()
    {
        if (!IsHandleCreated) return;
        var style = GetWindowLong(Handle, GwlExStyle);
        if (_editMode) style &= ~WsExTransparent;
        else style |= WsExTransparent;
        SetWindowLong(Handle, GwlExStyle, style);
    }

    private void InstallHooks()
    {
        if (_kbHook != IntPtr.Zero) return;
        _kbProc = KeyboardHookCallback;
        _mouseProc = MouseHookCallback;
        using var curProc = Process.GetCurrentProcess();
        using var curModule = curProc.MainModule;
        var mod = GetModuleHandle(curModule?.ModuleName);
        _kbHook = SetWindowsHookEx(WhKeyboardLl, _kbProc, mod, 0);
        _mouseHook = SetWindowsHookEx(WhMouseLl, _mouseProc, mod, 0);
    }

    private void RemoveHooks()
    {
        if (_kbHook != IntPtr.Zero) { UnhookWindowsHookEx(_kbHook); _kbHook = IntPtr.Zero; }
        if (_mouseHook != IntPtr.Zero) { UnhookWindowsHookEx(_mouseHook); _mouseHook = IntPtr.Zero; }
    }

    private bool MatchesEditKey(int vk)
    {
        var target = _config.EditVkCode <= 0 ? VkRShift : _config.EditVkCode;
        if (vk == target) return true;
        if (target == VkShift && (vk == VkLShift || vk == VkRShift)) return true;
        if (target == VkControl && (vk == VkLControl || vk == VkRControl)) return true;
        return false;
    }

    private IntPtr KeyboardHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            var info = Marshal.PtrToStructure<KbdLlHookStruct>(lParam);
            var msg = (int)wParam;
            var isDown = msg == WmKeyDown || msg == WmSysKeyDown;
            var isUp = msg == WmKeyUp || msg == WmSysKeyUp;
            var vk = (int)info.vkCode;

            if (MatchesEditKey(vk))
            {
                if (isDown && !_editKeyLatch)
                {
                    _editKeyLatch = true;
                    BeginInvoke(() => SetEditMode(!_editMode));
                }
                else if (isUp)
                {
                    _editKeyLatch = false;
                }
            }

            if (isDown || isUp)
            {
                lock (_inputGate)
                {
                    var changed = isDown ? _downKeys.Add(vk) : _downKeys.Remove(vk);
                    if (changed) _inputDirty = true;
                }
            }
        }
        return CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    private IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            var msg = (int)wParam;
            var now = Environment.TickCount64;
            var changed = false;
            if (msg == WmLButtonDown)
            {
                changed = !_lmbDown;
                _lmbDown = true;
                lock (_inputGate) { _lmbClicks.Enqueue(now); }
            }
            else if (msg == WmLButtonUp)
            {
                changed = _lmbDown;
                _lmbDown = false;
            }
            else if (msg == WmRButtonDown)
            {
                changed = !_rmbDown;
                _rmbDown = true;
                lock (_inputGate) { _rmbClicks.Enqueue(now); }
            }
            else if (msg == WmRButtonUp)
            {
                changed = _rmbDown;
                _rmbDown = false;
            }
            else if (msg == WmXButtonDown || msg == WmXButtonUp)
            {
                var info = Marshal.PtrToStructure<MsLlHookStruct>(lParam);
                var xb = (info.mouseData >> 16) & 0xFFFF;
                var down = msg == WmXButtonDown;
                if (xb == 1) { changed = _xb1Down != down; _xb1Down = down; }
                else if (xb == 2) { changed = _xb2Down != down; _xb2Down = down; }
            }
            if (changed) _inputDirty = true;
        }
        return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
    }

    private void FlushInputState(bool force = false)
    {
        if (!_webReady || (!_config.Enabled && !force) || !_config.ShowKeystrokes) return;
        var now = Environment.TickCount64;
        if (now - _lastCpsCheck > 110)
        {
            _lastCpsCheck = now;
            var cutoff = now - 1000;
            lock (_inputGate)
            {
                while (_lmbClicks.Count > 0 && _lmbClicks.Peek() < cutoff) _lmbClicks.Dequeue();
                while (_rmbClicks.Count > 0 && _rmbClicks.Peek() < cutoff) _rmbClicks.Dequeue();
                if (_lmbClicks.Count != _lastLmbCps || _rmbClicks.Count != _lastRmbCps)
                {
                    _lastLmbCps = _lmbClicks.Count;
                    _lastRmbCps = _rmbClicks.Count;
                    _inputDirty = true;
                }
            }
        }

        if (!_inputDirty && !force) return;
        int[] keys;
        lock (_inputGate)
        {
            _inputDirty = false;
            keys = _downKeys.ToArray();
        }
        PostWeb(new
        {
            type = "input",
            downKeys = keys,
            lmb = _lmbDown,
            rmb = _rmbDown,
            xb1 = _xb1Down,
            xb2 = _xb2Down,
            lmbCps = _lastLmbCps,
            rmbCps = _lastRmbCps
        });
    }

    private async Task RefreshTelemetryAsync()
    {
        if (_telemetryBusy) return;
        _telemetryBusy = true;
        try
        {
            var spotifyTitle = await Task.Run(() =>
            {
                try
                {
                    foreach (var p in Process.GetProcessesByName("Spotify"))
                    {
                        var title = p.MainWindowTitle;
                        if (!string.IsNullOrWhiteSpace(title)) return title;
                    }
                }
                catch
                {
                }
                return "";
            });

            UpdateSpotifyState(spotifyTitle);

            var rbxRunning = await Task.Run(() => Process.GetProcessesByName("RobloxPlayerBeta").Length > 0);
            _robloxRunning = rbxRunning;
            if (!rbxRunning)
            {
                if (_robloxFps != "Idle" || _robloxPing != "--")
                {
                    _robloxFps = "Idle";
                    _robloxPing = "--";
                    _serverLocation = "";
                    _lastServerIp = "";
                    _fpsEma = 0;
                    PushStatsToWeb();
                }
            }
            else
            {
                await ReadRobloxMemoryTelemetryAsync();
            }

            TelemetryUpdated?.Invoke(_robloxFps, _robloxPing, LatestSpotifyTrack, _spotifyPlaying);
        }
        catch
        {
        }
        finally
        {
            _telemetryBusy = false;
        }
    }

    private void UpdateSpotifyState(string spotifyTitle)
    {
        if (string.IsNullOrWhiteSpace(spotifyTitle))
        {
            _spotifyPausedMisses++;
            if (_spotifyPausedMisses >= 2 && _spotifySong != "Spotify Not Running")
            {
                _spotifyRawTitle = "";
                _spotifySong = "Spotify Not Running";
                _spotifyArtist = "Open Spotify to sync";
                _spotifyAlbum = "";
                _spotArtDataUrl = "";
                _spotifyPlaying = false;
                PushSpotifyToWeb(true);
            }
            return;
        }

        if (spotifyTitle.Equals("Spotify Free", StringComparison.OrdinalIgnoreCase) ||
            spotifyTitle.Equals("Spotify Premium", StringComparison.OrdinalIgnoreCase) ||
            spotifyTitle.Equals("Spotify", StringComparison.OrdinalIgnoreCase))
        {
            _spotifyPausedMisses++;
            if (_spotifyPausedMisses >= 2 && _spotifyPlaying)
            {
                _spotifyPlaying = false;
                if (_spotifySong == "Spotify Not Running")
                {
                    _spotifySong = "Paused";
                    _spotifyArtist = "Spotify";
                }
                PushSpotifyToWeb(false);
            }
            return;
        }

        _spotifyPausedMisses = 0;
        if (!_spotifyPlaying && string.Equals(_spotifyRawTitle, spotifyTitle, StringComparison.Ordinal))
        {
            _spotifyPlaying = true;
            PushSpotifyToWeb(false);
            return;
        }

        _spotifyPlaying = true;
        if (!string.Equals(_spotifyRawTitle, spotifyTitle, StringComparison.Ordinal))
        {
            _spotifyRawTitle = spotifyTitle;
            var sepIdx = spotifyTitle.IndexOf(" - ", StringComparison.Ordinal);
            if (sepIdx > 0)
            {
                _spotifyArtist = spotifyTitle[..sepIdx].Trim();
                _spotifySong = spotifyTitle[(sepIdx + 3)..].Trim();
            }
            else
            {
                _spotifySong = spotifyTitle.Trim();
                _spotifyArtist = "Spotify";
            }
            _spotifyAlbum = "";
            _trackDurationSec = 210;
            PushSpotifyToWeb(true);
            _ = FetchAlbumArtAsync(spotifyTitle);
        }
    }

    private async Task ReadRobloxMemoryTelemetryAsync()
    {
        try
        {
            var memJson = await Task.Run(() =>
            {
                if (!NativeBridge.MemoryAvailable()) return "";
                NativeBridge.MemoryInitialize();
                var res = NativeBridge.MemoryGetTelemetryJson();
                if (!res.Contains("\"attached\":1", StringComparison.Ordinal) &&
                    Process.GetProcessesByName("RobloxPlayerBeta").Length > 0)
                {
                    if (NativeBridge.MemoryAttach() != 0)
                    {
                        res = NativeBridge.MemoryGetTelemetryJson();
                    }
                }
                return res;
            });

            var serverIp = "";
            var region = "";
            var memPing = -1;
            var changed = false;

            if (!string.IsNullOrWhiteSpace(memJson))
            {
                using var doc = JsonDocument.Parse(memJson);
                var root = doc.RootElement;
                if (root.TryGetProperty("fps", out var fpsEl) && fpsEl.TryGetInt32(out var rawFps) && rawFps > 0 && rawFps < 2500)
                {
                    _fpsEma = _fpsEma <= 0 ? rawFps : (_fpsEma * 0.5 + rawFps * 0.5);
                    var nextFps = Math.Round(_fpsEma) + " fps";
                    if (nextFps != _robloxFps)
                    {
                        _robloxFps = nextFps;
                        changed = true;
                    }
                }
                if (root.TryGetProperty("pingMs", out var pmEl) && pmEl.TryGetInt32(out var pMs) && pMs > 0 && pMs < 9999)
                {
                    memPing = pMs;
                    var nextPing = pMs + " ms";
                    if (nextPing != _robloxPing)
                    {
                        _robloxPing = nextPing;
                        changed = true;
                    }
                }
                if (root.TryGetProperty("serverIp", out var ipEl) && ipEl.ValueKind == JsonValueKind.String)
                {
                    serverIp = (ipEl.GetString() ?? "").Trim();
                }
                if (root.TryGetProperty("serverRegion", out var regEl) && regEl.ValueKind == JsonValueKind.String)
                {
                    region = (regEl.GetString() ?? "").Trim();
                }
            }

            if (string.IsNullOrWhiteSpace(serverIp) || _robloxFps is "--" or "Idle")
            {
                var fallback = await ReadLogFallbackAsync();
                if (string.IsNullOrWhiteSpace(serverIp)) serverIp = fallback.ip;
                if ((_robloxFps is "--" or "Idle") && fallback.fps > 0)
                {
                    var nextFps = Math.Round(fallback.fps) + " fps";
                    if (nextFps != _robloxFps) { _robloxFps = nextFps; changed = true; }
                }
            }

            if (!string.IsNullOrWhiteSpace(serverIp))
            {
                var cleanIp = serverIp.Split(':')[0];
                if (memPing <= 0)
                {
                    var rtt = await MeasureServerLatencyAsync(cleanIp);
                    if (rtt > 0)
                    {
                        var nextPing = rtt + " ms";
                        if (nextPing != _robloxPing) { _robloxPing = nextPing; changed = true; }
                    }
                }

                if (!string.Equals(_lastServerIp, cleanIp, StringComparison.Ordinal))
                {
                    _lastServerIp = cleanIp;
                    _ = ResolveServerLocationAsync(cleanIp, region);
                }
                else if (!string.IsNullOrWhiteSpace(region) && string.IsNullOrWhiteSpace(_serverLocation))
                {
                    _serverLocation = region;
                    changed = true;
                }
            }
            else if (!string.IsNullOrWhiteSpace(region) && region != _serverLocation)
            {
                _serverLocation = region;
                changed = true;
            }

            if (changed) PushStatsToWeb();
        }
        catch
        {
        }
    }

    private static async Task<(string ip, double fps)> ReadLogFallbackAsync()
    {
        return await Task.Run(async () =>
        {
            var foundIp = "";
            var foundFps = 0.0;
            try
            {
                var logDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox", "logs");
                if (!Directory.Exists(logDir)) return (foundIp, foundFps);
                var latest = new DirectoryInfo(logDir).GetFiles("*.log").OrderByDescending(f => f.LastWriteTimeUtc).FirstOrDefault();
                if (latest == null) return (foundIp, foundFps);
                using var fs = new FileStream(latest.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                if (fs.Length > 49152) fs.Seek(-49152, SeekOrigin.End);
                using var sr = new StreamReader(fs);
                var chunk = await sr.ReadToEndAsync();
                var ipMatches = System.Text.RegularExpressions.Regex.Matches(chunk, @"serverIp=([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)|UDMUX\s+([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)");
                if (ipMatches.Count > 0)
                {
                    var m = ipMatches[^1];
                    foundIp = m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value;
                }
                var fpsMatches = System.Text.RegularExpressions.Regex.Matches(chunk, @"FPS:\s*([0-9]+(\.[0-9]+)?)");
                if (fpsMatches.Count > 0)
                {
                    double.TryParse(fpsMatches[^1].Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture, out foundFps);
                }
            }
            catch
            {
            }
            return (foundIp, foundFps);
        });
    }

    private static async Task<long> MeasureServerLatencyAsync(string ip)
    {
        try
        {
            using var ping = new Ping();
            var reply = await ping.SendPingAsync(ip, 700);
            if (reply.Status == IPStatus.Success && reply.RoundtripTime >= 0)
            {
                return Math.Max(1, reply.RoundtripTime);
            }
        }
        catch
        {
        }

        try
        {
            var sw = Stopwatch.StartNew();
            using var tcp = new TcpClient();
            var connTask = tcp.ConnectAsync(ip, 443);
            var completed = await Task.WhenAny(connTask, Task.Delay(700));
            sw.Stop();
            if (completed == connTask && sw.ElapsedMilliseconds > 0)
            {
                return sw.ElapsedMilliseconds;
            }
        }
        catch
        {
        }
        return -1;
    }

    private async Task ResolveServerLocationAsync(string ip, string regionFallback)
    {
        if (_geoCache.TryGetValue(ip, out var cached))
        {
            _serverLocation = cached;
            PushStatsToWeb();
            return;
        }
        try
        {
            var json = await Http.GetStringAsync($"http://ip-api.com/json/{Uri.EscapeDataString(ip)}?fields=status,city,countryCode");
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("status", out var st) && st.GetString() == "success")
            {
                var city = doc.RootElement.TryGetProperty("city", out var cEl) ? cEl.GetString() ?? "" : "";
                var cc = doc.RootElement.TryGetProperty("countryCode", out var ccEl) ? ccEl.GetString() ?? "" : "";
                var loc = string.IsNullOrWhiteSpace(city) ? cc : (string.IsNullOrWhiteSpace(cc) ? city : $"{city}, {cc}");
                if (!string.IsNullOrWhiteSpace(loc))
                {
                    _geoCache[ip] = loc;
                    _serverLocation = loc;
                    PushStatsToWeb();
                    return;
                }
            }
        }
        catch
        {
        }
        if (!string.IsNullOrWhiteSpace(regionFallback))
        {
            _serverLocation = regionFallback;
            PushStatsToWeb();
        }
    }

    private async Task FetchAlbumArtAsync(string query)
    {
        if (string.IsNullOrWhiteSpace(query) || string.Equals(_fetchedArtQuery, query, StringComparison.Ordinal)) return;
        _fetchedArtQuery = query;
        try
        {
            var url = "https://itunes.apple.com/search?term=" + Uri.EscapeDataString(query) + "&entity=song&limit=1";
            var json = await Http.GetStringAsync(url);
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("results", out var res) || res.ValueKind != JsonValueKind.Array || res.GetArrayLength() == 0)
            {
                return;
            }
            var item = res[0];
            var artUrl = item.TryGetProperty("artworkUrl100", out var artEl) ? artEl.GetString() : null;
            if (string.IsNullOrWhiteSpace(artUrl)) return;
            artUrl = artUrl.Replace("100x100bb", "300x300bb", StringComparison.OrdinalIgnoreCase);

            var albumName = item.TryGetProperty("collectionName", out var colEl) ? colEl.GetString() ?? "" : "";
            var durMs = item.TryGetProperty("trackTimeMillis", out var durEl) && durEl.TryGetInt32(out var ms) ? ms : 210000;

            var imgBytes = await Http.GetByteArrayAsync(artUrl);
            using var msStream = new MemoryStream(imgBytes);
            using var rawImg = Image.FromStream(msStream);
            using var bmp = new Bitmap(rawImg, 256, 256);
            var (vibrant, dark) = ComputeVibrantAlbumColors(bmp);
            var dataUrl = "data:image/jpeg;base64," + Convert.ToBase64String(imgBytes);

            BeginInvoke(() =>
            {
                _spotTintRgb = $"{vibrant.R}, {vibrant.G}, {vibrant.B}";
                _spotDarkRgb = $"{dark.R}, {dark.G}, {dark.B}";
                _spotArtDataUrl = dataUrl;
                _spotifyAlbum = albumName;
                _trackDurationSec = Math.Max(30, durMs / 1000);
                PushSpotifyToWeb(false);
            });
        }
        catch
        {
        }
    }

    private static (Color vibrant, Color dark) ComputeVibrantAlbumColors(Bitmap bmp)
    {
        double sumR = 0, sumG = 0, sumB = 0, totalWeight = 0;
        double darkR = 0, darkG = 0, darkB = 0, darkCount = 0;
        for (int y = 8; y < bmp.Height - 8; y += 8)
        {
            for (int x = 8; x < bmp.Width - 8; x += 8)
            {
                var c = bmp.GetPixel(x, y);
                var max = Math.Max(c.R, Math.Max(c.G, c.B));
                var min = Math.Min(c.R, Math.Min(c.G, c.B));
                var sat = max == 0 ? 0.0 : (double)(max - min) / max;
                var luma = (0.299 * c.R + 0.587 * c.G + 0.114 * c.B) / 255.0;
                var w = 0.25 + sat * 2.4 + (luma > 0.15 && luma < 0.85 ? 0.8 : 0.0);
                sumR += c.R * w;
                sumG += c.G * w;
                sumB += c.B * w;
                totalWeight += w;

                darkR += c.R * 0.42;
                darkG += c.G * 0.42;
                darkB += c.B * 0.42;
                darkCount++;
            }
        }
        if (totalWeight <= 0 || darkCount <= 0)
        {
            return (Color.FromArgb(29, 185, 84), Color.FromArgb(18, 28, 22));
        }
        return (
            Color.FromArgb(
                Math.Clamp((int)(sumR / totalWeight), 36, 240),
                Math.Clamp((int)(sumG / totalWeight), 36, 240),
                Math.Clamp((int)(sumB / totalWeight), 36, 240)),
            Color.FromArgb(
                Math.Clamp((int)(darkR / darkCount), 14, 145),
                Math.Clamp((int)(darkG / darkCount), 14, 145),
                Math.Clamp((int)(darkB / darkCount), 14, 145)));
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _inputTimer.Stop();
            _inputTimer.Dispose();
            _telemetryTimer.Stop();
            _telemetryTimer.Dispose();
            RemoveHooks();
            _webView.Dispose();
        }
        base.Dispose(disposing);
    }
}

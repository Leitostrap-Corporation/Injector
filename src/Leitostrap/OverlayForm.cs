using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text.Json;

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

internal sealed class HudWidgetWindow : Form
{
    private const int WsExLayered = 0x00080000;
    private const int WsExTransparent = 0x00000020;
    private const int WsExToolWindow = 0x00000080;
    private const int WsExTopMost = 0x00000008;
    private const int WsExNoActivate = 0x08000000;
    private const int GwlExStyle = -20;
    private const int WmNcHitTest = 0x0084;
    private const int HtTransparent = -1;
    private const int HtClient = 1;
    private const int UlwAlpha = 0x02;
    private const byte AcSrcOver = 0x00;
    private const byte AcSrcAlpha = 0x01;

    [StructLayout(LayoutKind.Sequential)]
    private struct PointStruct { public int X; public int Y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct SizeStruct { public int cx; public int cy; }

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct BlendFunction
    {
        public byte BlendOp;
        public byte BlendFlags;
        public byte SourceConstantAlpha;
        public byte AlphaFormat;
    }

    [DllImport("user32.dll")]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll")]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
    private static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref PointStruct pptDst, ref SizeStruct psize, IntPtr hdcSrc, ref PointStruct pprSrc, int crKey, ref BlendFunction pblend, int dwFlags);

    [DllImport("user32.dll", ExactSpelling = true, SetLastError = true)]
    private static extern IntPtr GetDC(IntPtr hWnd);

    [DllImport("user32.dll", ExactSpelling = true)]
    private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

    [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
    private static extern IntPtr CreateCompatibleDC(IntPtr hDC);

    [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
    private static extern bool DeleteDC(IntPtr hdc);

    [DllImport("gdi32.dll", ExactSpelling = true)]
    private static extern IntPtr SelectObject(IntPtr hDC, IntPtr hObject);

    [DllImport("gdi32.dll", ExactSpelling = true, SetLastError = true)]
    private static extern bool DeleteObject(IntPtr hObject);

    private bool _editMode;
    private bool _dragging;
    private Point _dragCursorStart;
    private Point _dragPosStart;
    private Bitmap? _bmp;
    private Graphics? _gfx;

    public event Action<int, int>? MovedByUser;

    public HudWidgetWindow()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Size = new Size(10, 10);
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
        if (m.Msg == WmNcHitTest)
        {
            m.Result = (IntPtr)(_editMode ? HtClient : HtTransparent);
            return;
        }
        base.WndProc(ref m);
    }

    public void SetEditMode(bool enabled)
    {
        _editMode = enabled;
        _dragging = false;
        if (!IsHandleCreated) return;
        var style = GetWindowLong(Handle, GwlExStyle);
        style |= WsExLayered | WsExToolWindow | WsExTopMost;
        if (_editMode)
        {
            style &= ~WsExTransparent;
            style &= ~WsExNoActivate;
        }
        else
        {
            style |= WsExTransparent | WsExNoActivate;
        }
        SetWindowLong(Handle, GwlExStyle, style);
        SetWindowPos(Handle, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0020);
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        base.OnMouseDown(e);
        if (!_editMode || e.Button != MouseButtons.Left) return;
        _dragging = true;
        _dragCursorStart = Cursor.Position;
        _dragPosStart = Location;
    }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        base.OnMouseMove(e);
        if (!_editMode || !_dragging) return;
        var cur = Cursor.Position;
        var scr = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
        int nx = Math.Clamp(_dragPosStart.X + (cur.X - _dragCursorStart.X), 0, Math.Max(0, scr.Width - Width));
        int ny = Math.Clamp(_dragPosStart.Y + (cur.Y - _dragCursorStart.Y), 0, Math.Max(0, scr.Height - Height));
        Location = new Point(nx, ny);
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        base.OnMouseUp(e);
        if (_dragging)
        {
            _dragging = false;
            MovedByUser?.Invoke(Left, Top);
        }
    }

    public void Render(int x, int y, int width, int height, Action<Graphics> draw)
    {
        if (IsDisposed || width <= 0 || height <= 0) return;
        if (!Visible) Show();
        if (!IsHandleCreated) return;

        if (_bmp == null || _bmp.Width != width || _bmp.Height != height || _gfx == null)
        {
            _gfx?.Dispose();
            _bmp?.Dispose();
            _bmp = new Bitmap(width, height, PixelFormat.Format32bppPArgb);
            _gfx = Graphics.FromImage(_bmp);
            _gfx.SmoothingMode = SmoothingMode.AntiAlias;
            _gfx.InterpolationMode = InterpolationMode.HighQualityBicubic;
            _gfx.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
        }

        _gfx.CompositingMode = CompositingMode.SourceCopy;
        _gfx.Clear(Color.Transparent);
        _gfx.CompositingMode = CompositingMode.SourceOver;
        draw(_gfx);

        if (Left != x || Top != y || Width != width || Height != height)
        {
            Bounds = new Rectangle(x, y, width, height);
        }

        IntPtr screenDc = GetDC(IntPtr.Zero);
        IntPtr memDc = CreateCompatibleDC(screenDc);
        IntPtr hBmp = _bmp.GetHbitmap(Color.FromArgb(0));
        IntPtr oldBmp = SelectObject(memDc, hBmp);
        try
        {
            var size = new SizeStruct { cx = width, cy = height };
            var srcPt = new PointStruct { X = 0, Y = 0 };
            var dstPt = new PointStruct { X = x, Y = y };
            var blend = new BlendFunction
            {
                BlendOp = AcSrcOver,
                BlendFlags = 0,
                SourceConstantAlpha = 255,
                AlphaFormat = AcSrcAlpha
            };
            UpdateLayeredWindow(Handle, screenDc, ref dstPt, ref size, memDc, ref srcPt, 0, ref blend, UlwAlpha);
        }
        finally
        {
            SelectObject(memDc, oldBmp);
            DeleteObject(hBmp);
            DeleteDC(memDc);
            ReleaseDC(IntPtr.Zero, screenDc);
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _gfx?.Dispose();
            _bmp?.Dispose();
        }
        base.Dispose(disposing);
    }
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

    [StructLayout(LayoutKind.Sequential)]
    private struct KbdLlHookStruct { public uint vkCode; public uint scanCode; public uint flags; public uint time; public IntPtr dwExtraInfo; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MibUdpRowOwnerPid
    {
        public uint localAddr;
        public uint localPort;
        public uint owningPid;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MibTcpRowOwnerPid
    {
        public uint state;
        public uint localAddr;
        public uint localPort;
        public uint remoteAddr;
        public uint remotePort;
        public uint owningPid;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint GetExtendedTcpTable(IntPtr pTcpTable, ref int dwOutBufLen, bool sort, int ipVersion, int tblClass, uint reserved);

    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(6) };

    private OverlayConfig _config = new();
    private MemoryFFlagsService? _memoryService;
    private bool _editMode;

    private readonly HudWidgetWindow _statsWin = new();
    private readonly HudWidgetWindow _keysWin = new();
    private readonly HudWidgetWindow _spotWin = new();
    private readonly HudWidgetWindow _bannerWin = new();

    private bool _statsDirty = true;
    private bool _keysDirty = true;
    private bool _spotDirty = true;

    private readonly HashSet<int> _downKeys = new();
    private bool _lmbDown;
    private bool _rmbDown;
    private bool _editKeyLatch;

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

    private readonly System.Windows.Forms.Timer _renderTimer;
    private readonly System.Windows.Forms.Timer _telemetryTimer;
    private bool _telemetryBusy;

    private string _robloxFps = "--";
    private string _robloxPing = "--";
    private double _fpsEma;
    private string _activeGameName = "Idle";
    private string _activeGameThumbUrl = "";
    private Bitmap? _gameThumbBmp;

    private string _spotifyRawTitle = "";
    private string _spotifySong = "Spotify Not Running";
    private string _spotifyArtist = "Open Spotify to sync";
    private bool _spotifyPlaying;
    private int _spotifyPausedMisses;
    private int _trackDurationSec = 210;
    private long _spotStartedTick = Environment.TickCount64;
    private Color _spotTint = Color.FromArgb(29, 185, 84);
    private Color _spotDark = Color.FromArgb(16, 26, 20);
    private Bitmap? _spotArtBmp;
    private string _fetchedArtQuery = "";
    private Image? _logoImg;

    public event Action<OverlayConfig>? ConfigChanged;
    public event Action<string, string, string, bool>? TelemetryUpdated;

    public OverlayForm()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        Opacity = 0;
        Size = new Size(1, 1);
        StartPosition = FormStartPosition.Manual;
        Location = new Point(-32000, -32000);

        LoadBrandLogo();

        _statsWin.MovedByUser += (x, y) => { _config.StatsX = x; _config.StatsY = y; ConfigChanged?.Invoke(_config); };
        _keysWin.MovedByUser += (x, y) => { _config.KeyX = x; _config.KeyY = y; ConfigChanged?.Invoke(_config); };
        _spotWin.MovedByUser += (x, y) => { _config.SpotifyX = x; _config.SpotifyY = y; ConfigChanged?.Invoke(_config); };

        _renderTimer = new System.Windows.Forms.Timer { Interval = 33 };
        _renderTimer.Tick += (_, _) => OnRenderTick();

        _telemetryTimer = new System.Windows.Forms.Timer { Interval = 1000 };
        _telemetryTimer.Tick += async (_, _) => await RefreshTelemetryAsync();
    }

    protected override bool ShowWithoutActivation => true;

    public OverlayConfig CurrentConfig => _config;
    public string LatestFps => _robloxFps;
    public string LatestPing => _robloxPing;
    public string LatestSpotifyTrack => _spotifyPlaying ? $"{_spotifySong} — {_spotifyArtist}" : _spotifySong;

    public void SetPort(int port) { _ = port; }

    internal void SetMemoryService(MemoryFFlagsService memoryService)
    {
        _memoryService = memoryService;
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
        catch { }
    }

    public void ApplyConfig(OverlayConfig config)
    {
        _config = config;
        _statsDirty = true;
        _keysDirty = true;
        _spotDirty = true;

        if (_config.Enabled)
        {
            if (!IsHandleCreated) CreateHandle();
            InstallHooks();
            if (!_config.ShowStats && _statsWin.Visible) _statsWin.Hide();
            if (!_config.ShowKeystrokes && _keysWin.Visible) _keysWin.Hide();
            if (!_config.ShowSpotify && _spotWin.Visible) _spotWin.Hide();

            _renderTimer.Start();
            if (_config.ShowStats || _config.ShowSpotify) _telemetryTimer.Start();
            else _telemetryTimer.Stop();

            RenderDirtyWidgets();
            if (_config.ShowStats || _config.ShowSpotify) _ = RefreshTelemetryAsync();
        }
        else
        {
            _editMode = false;
            _renderTimer.Stop();
            _telemetryTimer.Stop();
            RemoveHooks();
            _statsWin.Hide();
            _keysWin.Hide();
            _spotWin.Hide();
            _bannerWin.Hide();
        }
    }

    public void SetEditMode(bool enabled)
    {
        _editMode = enabled;
        _statsWin.SetEditMode(enabled);
        _keysWin.SetEditMode(enabled);
        _spotWin.SetEditMode(enabled);
        _statsDirty = true;
        _keysDirty = true;
        _spotDirty = true;
        if (enabled && _config.Enabled)
        {
            RenderEditBanner();
        }
        else
        {
            _bannerWin.Hide();
        }
        RenderDirtyWidgets();
    }

    public void SetExternalContext(string gameName, string gameThumbUrl, bool robloxRunning)
    {
        var nextName = robloxRunning
            ? (string.IsNullOrWhiteSpace(gameName) ? "Roblox Home" : gameName)
            : "Idle";
        if (nextName != _activeGameName || gameThumbUrl != _activeGameThumbUrl)
        {
            _activeGameName = nextName;
            if (!robloxRunning)
            {
                _robloxFps = "--";
                _robloxPing = "--";
                _fpsEma = 0;
                _activeGameThumbUrl = "";
                _gameThumbBmp?.Dispose();
                _gameThumbBmp = null;
            }
            else if (!string.Equals(_activeGameThumbUrl, gameThumbUrl, StringComparison.Ordinal))
            {
                _activeGameThumbUrl = gameThumbUrl ?? "";
                if (string.IsNullOrWhiteSpace(_activeGameThumbUrl))
                {
                    _gameThumbBmp?.Dispose();
                    _gameThumbBmp = null;
                }
                else
                {
                    _ = FetchGameThumbAsync(_activeGameThumbUrl);
                }
            }
            _statsDirty = true;
        }
    }

    private async Task FetchGameThumbAsync(string url)
    {
        try
        {
            var bytes = await Http.GetByteArrayAsync(url);
            using var ms = new MemoryStream(bytes);
            var bmp = new Bitmap(ms);
            if (IsDisposed || Disposing || !IsHandleCreated) { bmp.Dispose(); return; }
            BeginInvoke(() =>
            {
                if (_activeGameThumbUrl != url) { bmp.Dispose(); return; }
                _gameThumbBmp?.Dispose();
                _gameThumbBmp = bmp;
                _statsDirty = true;
            });
        }
        catch { }
    }

    private void LoadBrandLogo()
    {
        try
        {
            var path = Path.Combine(AppPaths.WebRoot, "assets", "logo-xmas.png");
            if (!File.Exists(path)) path = Path.Combine(AppPaths.WebRoot, "assets", "logo.png");
            if (File.Exists(path)) _logoImg = Image.FromFile(path);
        }
        catch { }
    }

    private void OnRenderTick()
    {
        if (!_config.Enabled) return;

        var now = Environment.TickCount64;
        if (now - _lastCpsCheck >= 95)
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
                    _keysDirty = true;
                }
            }
        }

        RenderDirtyWidgets();
    }

    private void RenderDirtyWidgets()
    {
        if (!_config.Enabled) return;
        float scale = Math.Clamp(_config.Scale, 0.7f, 1.6f);
        int alpha = Math.Clamp((int)Math.Round(_config.Opacity * 255f), 60, 255);
        Color baseBg = ParseColor(_config.BgHex, Color.FromArgb(14, 16, 20));
        Color accent = ParseColor(_config.AccentHex, Color.FromArgb(239, 68, 68));
        string fontName = string.IsNullOrWhiteSpace(_config.FontFamily) ? "Segoe UI" : _config.FontFamily;

        if (_config.ShowStats && _statsDirty)
        {
            _statsDirty = false;
            RenderStatsWidget(scale, alpha, baseBg, accent, fontName);
        }
        if (_config.ShowKeystrokes && _keysDirty)
        {
            _keysDirty = false;
            RenderKeystrokesWidget(scale, alpha, baseBg, accent, fontName);
        }
        if (_config.ShowSpotify && _spotDirty)
        {
            _spotDirty = false;
            RenderSpotifyWidget(scale, alpha, fontName);
        }
    }

    private void RenderEditBanner()
    {
        string text = $"HUD EDIT MODE — Drag widgets anywhere · Press {_config.EditKeyName} to lock";
        string fontName = string.IsNullOrWhiteSpace(_config.FontFamily) ? "Segoe UI" : _config.FontFamily;
        Color accent = ParseColor(_config.AccentHex, Color.FromArgb(239, 68, 68));
        int w = 440;
        int h = 34;
        var scr = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
        int x = Math.Max(0, (scr.Width - w) / 2);
        _bannerWin.Render(x, 14, w, h, g =>
        {
            var rect = new Rectangle(1, 1, w - 2, h - 2);
            using var path = RoundedRect(rect, 10);
            using var bg = new SolidBrush(Color.FromArgb(235, 12, 15, 24));
            using var pen = new Pen(Color.FromArgb(220, accent), 1.4f);
            using var font = new Font(fontName, 9f, FontStyle.Bold);
            using var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
            g.FillPath(bg, path);
            g.DrawPath(pen, path);
            g.DrawString(text, font, Brushes.White, rect, sf);
        });
    }

    private void RenderStatsWidget(float scale, int alpha, Color baseBg, Color accent, string fontName)
    {
        var fpsNum = _robloxFps.Replace(" fps", "", StringComparison.OrdinalIgnoreCase).Replace(" FPS", "", StringComparison.OrdinalIgnoreCase);
        var pingNum = _robloxPing.Replace(" ms", "", StringComparison.OrdinalIgnoreCase);
        var gameTxt = _activeGameName.Length > 26 ? _activeGameName[..25] + "…" : _activeGameName;

        string fpsFull = $"{fpsNum} fps";
        string pingFull = $"{pingNum} ms";
        int padX = (int)(12 * scale);
        int gap = (int)(12 * scale);
        int h = (int)(36 * scale);
        int logoSz = (int)(18 * scale);
        int thumbSz = (int)(22 * scale);

        int wFps, wPing, wGame;
        using (var fVal = new Font(fontName, 9.5f * scale, FontStyle.Bold))
        {
            wFps = Math.Max(46, TextRenderer.MeasureText(fpsFull, fVal).Width);
            wPing = Math.Max(44, TextRenderer.MeasureText(pingFull, fVal).Width);
            wGame = Math.Max(40, TextRenderer.MeasureText(gameTxt, fVal).Width);
        }
        int thumbPart = _gameThumbBmp != null ? thumbSz + (int)(6 * scale) : 0;
        int w = padX * 2 + logoSz + gap + wFps + gap + wPing + gap + thumbPart + wGame;

        _statsWin.Render(_config.StatsX, _config.StatsY, w, h, g =>
        {
            var rect = new Rectangle(0, 0, w - 1, h - 1);
            using var path = RoundedRect(rect, (int)(10 * scale));
            using var bg = new SolidBrush(Color.FromArgb(alpha, baseBg));
            using var border = new Pen(Color.FromArgb(_editMode ? 220 : 52, _editMode ? accent : Color.White), _editMode ? 1.5f : 1f);
            g.FillPath(bg, path);
            g.DrawPath(border, path);

            int cx = padX;
            if (_logoImg != null)
            {
                g.DrawImage(_logoImg, cx, (h - logoSz) / 2, logoSz, logoSz);
            }
            cx += logoSz + gap;

            using var fVal = new Font(fontName, 9.5f * scale, FontStyle.Bold);
            using var sf = new StringFormat { Alignment = StringAlignment.Near, LineAlignment = StringAlignment.Center };
            g.DrawString(fpsFull, fVal, Brushes.White, new RectangleF(cx, 0, wFps, h), sf);
            cx += wFps + gap;

            g.DrawString(pingFull, fVal, Brushes.White, new RectangleF(cx, 0, wPing, h), sf);
            cx += wPing + gap;

            if (_gameThumbBmp != null)
            {
                var tRect = new Rectangle(cx, (h - thumbSz) / 2, thumbSz, thumbSz);
                using var tPath = RoundedRect(tRect, (int)(5 * scale));
                g.SetClip(tPath);
                g.DrawImage(_gameThumbBmp, tRect);
                g.ResetClip();
                cx += thumbSz + (int)(6 * scale);
            }

            using var gameBrush = new SolidBrush(Color.FromArgb(230, 226, 232, 240));
            g.DrawString(gameTxt, fVal, gameBrush, new RectangleF(cx, 0, wGame, h), sf);
        });
    }

    private void RenderKeystrokesWidget(float scale, int alpha, Color baseBg, Color accent, string fontName)
    {
        int[] downSnapshot;
        lock (_inputGate) { downSnapshot = _downKeys.ToArray(); }

        float keySz = 42f * scale;
        float gap = 5f * scale;
        float spaceH = 22f * scale;
        float mouseH = 38f * scale;
        float totalW = keySz * 3 + gap * 2;
        float totalH = keySz * 2 + gap + spaceH + gap + mouseH;
        int w = (int)Math.Ceiling(totalW) + 2;
        int h = (int)Math.Ceiling(totalH) + 2;

        _keysWin.Render(_config.KeyX, _config.KeyY, w, h, g =>
        {
            using var fKey = new Font(fontName, 9.5f * scale, FontStyle.Bold);
            using var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };

            bool wDown = Array.IndexOf(downSnapshot, 0x57) >= 0;
            bool aDown = Array.IndexOf(downSnapshot, 0x41) >= 0;
            bool sDown = Array.IndexOf(downSnapshot, 0x53) >= 0;
            bool dDown = Array.IndexOf(downSnapshot, 0x44) >= 0;
            bool spDown = Array.IndexOf(downSnapshot, 0x20) >= 0;

            float x0 = 1f;
            float x1 = x0 + keySz + gap;
            float x2 = x1 + keySz + gap;
            float y0 = 1f;
            float y1 = y0 + keySz + gap;
            float ySpace = y1 + keySz + gap;
            float yMouse = ySpace + spaceH + gap;

            DrawKeyCap(g, new RectangleF(x1, y0, keySz, keySz), "W", wDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
            DrawKeyCap(g, new RectangleF(x0, y1, keySz, keySz), "A", aDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
            DrawKeyCap(g, new RectangleF(x1, y1, keySz, keySz), "S", sDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
            DrawKeyCap(g, new RectangleF(x2, y1, keySz, keySz), "D", dDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
            DrawKeyCap(g, new RectangleF(x0, ySpace, totalW, spaceH), "━━━", spDown, alpha, baseBg, accent, fKey, sf, 7f * scale);

            float halfMouse = (totalW - gap) / 2f;
            string lmbLabel = (_lmbDown || _lastLmbCps > 0) ? $"{Math.Max(1, _lastLmbCps)} CPS" : "LMB";
            string rmbLabel = (_rmbDown || _lastRmbCps > 0) ? $"{Math.Max(1, _lastRmbCps)} CPS" : "RMB";

            DrawKeyCap(g, new RectangleF(x0, yMouse, halfMouse, mouseH), lmbLabel, _lmbDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
            DrawKeyCap(g, new RectangleF(x0 + halfMouse + gap, yMouse, halfMouse, mouseH), rmbLabel, _rmbDown, alpha, baseBg, accent, fKey, sf, 8f * scale);
        });
    }

    private static void DrawKeyCap(Graphics g, RectangleF r, string label, bool down, int alpha, Color baseBg, Color accent, Font font, StringFormat sf, float radius)
    {
        using var path = RoundedRect(Rectangle.Round(r), (int)radius);
        Color fill = down ? Color.FromArgb(Math.Min(255, alpha + 20), accent) : Color.FromArgb(alpha, baseBg);
        Color border = down ? Color.FromArgb(245, accent) : Color.FromArgb(48, Color.White);
        using var b = new SolidBrush(fill);
        using var p = new Pen(border, down ? 1.5f : 1f);
        g.FillPath(b, path);
        g.DrawPath(p, path);
        g.DrawString(label, font, Brushes.White, r, sf);
    }

    private void RenderSpotifyWidget(float scale, int alpha, string fontName)
    {
        int w = (int)(340 * scale);
        int h = (int)(108 * scale);

        _spotWin.Render(_config.SpotifyX, _config.SpotifyY, w, h, g =>
        {
            var rect = new Rectangle(0, 0, w - 1, h - 1);
            using var path = RoundedRect(rect, (int)(14 * scale));
            using var grad = new LinearGradientBrush(rect, Color.FromArgb(alpha, _spotDark), Color.FromArgb(alpha, _spotTint), 15f);
            using var border = new Pen(Color.FromArgb(_editMode ? 220 : 75, _editMode ? Color.White : _spotTint), 1.3f);
            g.FillPath(grad, path);

            int pad = (int)(12 * scale);
            int artSz = h - pad * 2;
            var artRect = new Rectangle(pad, pad, artSz, artSz);

            if (_spotArtBmp != null)
            {
                using var artPath = RoundedRect(artRect, (int)(10 * scale));
                g.SetClip(artPath);
                g.DrawImage(_spotArtBmp, artRect);
                g.ResetClip();
            }
            else
            {
                using var artPath = RoundedRect(artRect, (int)(10 * scale));
                using var artBr = new SolidBrush(Color.FromArgb(140, _spotTint));
                g.FillPath(artBr, artPath);
            }
            g.DrawPath(border, path);

            int tx = artRect.Right + (int)(12 * scale);
            int tw = w - tx - pad;
            using var fTitle = new Font(fontName, 10.5f * scale, FontStyle.Bold);
            using var fSub = new Font(fontName, 8.5f * scale, FontStyle.Regular);
            using var sf = new StringFormat { Trimming = StringTrimming.EllipsisCharacter, FormatFlags = StringFormatFlags.NoWrap };

            g.DrawString(_spotifySong, fTitle, Brushes.White, new RectangleF(tx, pad + 6 * scale, tw, 22 * scale), sf);
            using var subBr = new SolidBrush(Color.FromArgb(225, 241, 245, 249));
            g.DrawString(_spotifyArtist, fSub, subBr, new RectangleF(tx, pad + 29 * scale, tw, 18 * scale), sf);

            int barY = h - pad - (int)(10 * scale);
            using var trackBr = new SolidBrush(Color.FromArgb(80, 255, 255, 255));
            g.FillRectangle(trackBr, tx, barY, tw, 4);

            double elapsedSec = _spotifyPlaying ? Math.Min(_trackDurationSec, (Environment.TickCount64 - _spotStartedTick) / 1000.0) : 0;
            float pct = _trackDurationSec > 0 ? Math.Clamp((float)(elapsedSec / _trackDurationSec), 0.04f, 1f) : 0.3f;
            using var fillBr = new SolidBrush(Color.White);
            g.FillRectangle(fillBr, tx, barY, (int)(tw * pct), 4);
        });
    }

    private static Color ParseColor(string hex, Color fallback)
    {
        try
        {
            var clean = (hex ?? "").Trim().TrimStart('#');
            if (clean.Length == 6 && int.TryParse(clean, System.Globalization.NumberStyles.HexNumber, null, out int rgb))
            {
                return Color.FromArgb(255, (rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255);
            }
        }
        catch { }
        return fallback;
    }

    private static GraphicsPath RoundedRect(Rectangle bounds, int radius)
    {
        int d = Math.Max(2, radius * 2);
        var path = new GraphicsPath();
        path.AddArc(bounds.X, bounds.Y, d, d, 180, 90);
        path.AddArc(bounds.Right - d, bounds.Y, d, d, 270, 90);
        path.AddArc(bounds.Right - d, bounds.Bottom - d, d, d, 0, 90);
        path.AddArc(bounds.X, bounds.Bottom - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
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
                    if (IsHandleCreated && !IsDisposed) BeginInvoke(() => SetEditMode(!_editMode));
                }
                else if (isUp) _editKeyLatch = false;
            }

            if (isDown || isUp)
            {
                lock (_inputGate)
                {
                    if (isDown ? _downKeys.Add(vk) : _downKeys.Remove(vk)) _keysDirty = true;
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
            if (msg == WmLButtonDown) { changed = !_lmbDown; _lmbDown = true; lock (_inputGate) { _lmbClicks.Enqueue(now); } }
            else if (msg == WmLButtonUp) { changed = _lmbDown; _lmbDown = false; }
            else if (msg == WmRButtonDown) { changed = !_rmbDown; _rmbDown = true; lock (_inputGate) { _rmbClicks.Enqueue(now); } }
            else if (msg == WmRButtonUp) { changed = _rmbDown; _rmbDown = false; }
            if (changed) _keysDirty = true;
        }
        return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
    }

    private async Task RefreshTelemetryAsync()
    {
        if (_telemetryBusy || (!_config.ShowStats && !_config.ShowSpotify)) return;
        _telemetryBusy = true;
        try
        {
            if (_config.ShowSpotify)
            {
                var spotifyTitle = await Task.Run(() =>
                {
                    try
                    {
                        foreach (var p in Process.GetProcessesByName("Spotify"))
                        {
                            try { if (!string.IsNullOrWhiteSpace(p.MainWindowTitle)) return p.MainWindowTitle; }
                            finally { p.Dispose(); }
                        }
                    }
                    catch { }
                    return "";
                });
                UpdateSpotifyState(spotifyTitle);
                if (_spotifyPlaying) _spotDirty = true;
            }

            if (_config.ShowStats)
            {
                int rbxPid = await Task.Run(() =>
                {
                    int pid = 0;
                    var procs = Process.GetProcessesByName("RobloxPlayerBeta");
                    if (procs.Length > 0) pid = procs[0].Id;
                    foreach (var p in procs) { try { p.Dispose(); } catch { } }
                    return pid;
                });

                if (rbxPid == 0)
                {
                    if (_robloxFps != "Idle" || _robloxPing != "--")
                    {
                        _robloxFps = "Idle";
                        _robloxPing = "--";
                        _fpsEma = 0;
                        _statsDirty = true;
                    }
                }
                else
                {
                    await ReadRobloxTelemetryAsync(rbxPid);
                }
            }

            TelemetryUpdated?.Invoke(_robloxFps, _robloxPing, LatestSpotifyTrack, _spotifyPlaying);
        }
        catch { }
        finally { _telemetryBusy = false; }
    }

    private async Task ReadRobloxTelemetryAsync(int pid)
    {
        var memJson = await Task.Run(() =>
        {
            if (_memoryService == null) return "";
            if (!_memoryService.IsAttached) _memoryService.Attach(pid);
            return _memoryService.GetTelemetryJson();
        });

        string serverIp = "";
        int memPing = -1;

        if (!string.IsNullOrWhiteSpace(memJson))
        {
            using var doc = JsonDocument.Parse(memJson);
            var root = doc.RootElement;
            if (root.TryGetProperty("fps", out var fpsEl) && fpsEl.TryGetInt32(out var rawFps) && rawFps > 0 && rawFps < 2500)
            {
                _fpsEma = _fpsEma <= 0 ? rawFps : (_fpsEma * 0.5 + rawFps * 0.5);
                var nextFps = Math.Round(_fpsEma) + " fps";
                if (nextFps != _robloxFps) { _robloxFps = nextFps; _statsDirty = true; }
            }
            if (root.TryGetProperty("pingMs", out var pmEl) && pmEl.TryGetInt32(out var pMs) && pMs > 0 && pMs < 9999)
            {
                memPing = pMs;
                var nextPing = pMs + " ms";
                if (nextPing != _robloxPing) { _robloxPing = nextPing; _statsDirty = true; }
            }
            if (root.TryGetProperty("serverIp", out var ipEl) && ipEl.ValueKind == JsonValueKind.String)
                serverIp = (ipEl.GetString() ?? "").Trim();
        }

        if (string.IsNullOrWhiteSpace(serverIp))
        {
            serverIp = await Task.Run(() => FindRobloxRemoteIpFromTcpTable(pid));
        }

        if (string.IsNullOrWhiteSpace(serverIp) || _robloxFps is "--" or "Idle")
        {
            var fallback = await ReadLogFallbackAsync();
            if (string.IsNullOrWhiteSpace(serverIp)) serverIp = fallback.ip;
            if ((_robloxFps is "--" or "Idle") && fallback.fps > 0)
            {
                _robloxFps = Math.Round(fallback.fps) + " fps";
                _statsDirty = true;
            }
        }

        if (!string.IsNullOrWhiteSpace(serverIp) && memPing <= 0)
        {
            var cleanIp = serverIp.Split(':')[0];
            var rtt = await MeasureServerLatencyAsync(cleanIp);
            if (rtt > 0)
            {
                var nextPing = rtt + " ms";
                if (nextPing != _robloxPing) { _robloxPing = nextPing; _statsDirty = true; }
            }
        }
    }

    private static string FindRobloxRemoteIpFromTcpTable(int pid)
    {
        int bufLen = 0;
        GetExtendedTcpTable(IntPtr.Zero, ref bufLen, true, 2, 5, 0);
        if (bufLen <= 0) return "";
        IntPtr ptr = Marshal.AllocHGlobal(bufLen);
        try
        {
            if (GetExtendedTcpTable(ptr, ref bufLen, true, 2, 5, 0) != 0) return "";
            int count = Marshal.ReadInt32(ptr);
            IntPtr rowPtr = IntPtr.Add(ptr, 4);
            int rowSize = Marshal.SizeOf<MibTcpRowOwnerPid>();
            for (int i = 0; i < count; i++)
            {
                var row = Marshal.PtrToStructure<MibTcpRowOwnerPid>(rowPtr);
                if (row.owningPid == pid && row.remoteAddr != 0 && row.state == 5)
                {
                    var ip = new IPAddress(row.remoteAddr).ToString();
                    if (!ip.StartsWith("127.", StringComparison.Ordinal) && !ip.StartsWith("10.", StringComparison.Ordinal) && !ip.StartsWith("192.168.", StringComparison.Ordinal))
                    {
                        return ip;
                    }
                }
                rowPtr = IntPtr.Add(rowPtr, rowSize);
            }
        }
        catch { }
        finally { Marshal.FreeHGlobal(ptr); }
        return "";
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
            catch { }
            return (foundIp, foundFps);
        });
    }

    private static async Task<long> MeasureServerLatencyAsync(string ip)
    {
        try
        {
            using var ping = new Ping();
            var reply = await ping.SendPingAsync(ip, 700);
            if (reply.Status == IPStatus.Success && reply.RoundtripTime >= 0) return Math.Max(1, reply.RoundtripTime);
        }
        catch { }

        try
        {
            var sw = Stopwatch.StartNew();
            using var tcp = new TcpClient();
            var connTask = tcp.ConnectAsync(ip, 443);
            var completed = await Task.WhenAny(connTask, Task.Delay(700));
            sw.Stop();
            if (completed == connTask && sw.ElapsedMilliseconds > 0) return sw.ElapsedMilliseconds;
        }
        catch { }
        return -1;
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
                _spotArtBmp?.Dispose();
                _spotArtBmp = null;
                _spotifyPlaying = false;
                _spotDirty = true;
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
                _spotDirty = true;
            }
            return;
        }

        _spotifyPausedMisses = 0;
        if (!_spotifyPlaying && string.Equals(_spotifyRawTitle, spotifyTitle, StringComparison.Ordinal))
        {
            _spotifyPlaying = true;
            _spotDirty = true;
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
            _spotStartedTick = Environment.TickCount64;
            _trackDurationSec = 210;
            _spotDirty = true;
            _ = FetchSpotifyArtworkAsync(_spotifyArtist, _spotifySong, spotifyTitle);
        }
    }

    private async Task FetchSpotifyArtworkAsync(string artist, string song, string key)
    {
        if (_fetchedArtQuery == key) return;
        _fetchedArtQuery = key;
        try
        {
            var term = Uri.EscapeDataString($"{artist} {song}".Trim());
            var json = await Http.GetStringAsync($"https://itunes.apple.com/search?term={term}&entity=song&limit=1");
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("results", out var res) || res.GetArrayLength() == 0) return;
            var first = res[0];
            var artUrl = first.TryGetProperty("artworkUrl100", out var aEl) ? aEl.GetString() ?? "" : "";
            var durMs = first.TryGetProperty("trackTimeMillis", out var dEl) ? dEl.GetInt32() : 210000;
            if (string.IsNullOrWhiteSpace(artUrl)) return;

            var bytes = await Http.GetByteArrayAsync(artUrl);
            using var ms = new MemoryStream(bytes);
            var bmp = new Bitmap(ms);
            var (vibrant, dark) = ComputeVibrantAlbumColors(bmp);
            if (IsDisposed || Disposing || !IsHandleCreated) { bmp.Dispose(); return; }
            BeginInvoke(() =>
            {
                if (_spotifyRawTitle != key) { bmp.Dispose(); return; }
                _spotArtBmp?.Dispose();
                _spotArtBmp = bmp;
                _spotTint = vibrant;
                _spotDark = dark;
                _trackDurationSec = Math.Max(30, durMs / 1000);
                _spotDirty = true;
            });
        }
        catch { }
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
                var w = 0.25 + sat * 2.4;
                sumR += c.R * w; sumG += c.G * w; sumB += c.B * w; totalWeight += w;
                darkR += c.R * 0.42; darkG += c.G * 0.42; darkB += c.B * 0.42; darkCount++;
            }
        }
        if (totalWeight <= 0 || darkCount <= 0) return (Color.FromArgb(29, 185, 84), Color.FromArgb(18, 28, 22));
        return (
            Color.FromArgb(Math.Clamp((int)(sumR / totalWeight), 36, 240), Math.Clamp((int)(sumG / totalWeight), 36, 240), Math.Clamp((int)(sumB / totalWeight), 36, 240)),
            Color.FromArgb(Math.Clamp((int)(darkR / darkCount), 14, 145), Math.Clamp((int)(darkG / darkCount), 14, 145), Math.Clamp((int)(darkB / darkCount), 14, 145)));
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _renderTimer.Stop();
            _renderTimer.Dispose();
            _telemetryTimer.Stop();
            _telemetryTimer.Dispose();
            _statsWin.Dispose();
            _keysWin.Dispose();
            _spotWin.Dispose();
            _bannerWin.Dispose();
            _spotArtBmp?.Dispose();
            _gameThumbBmp?.Dispose();
            _logoImg?.Dispose();
            RemoveHooks();
        }
        base.Dispose(disposing);
    }
}

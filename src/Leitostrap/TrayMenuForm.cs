using System.Drawing.Drawing2D;
using System.Reflection;
using System.Runtime.InteropServices;

namespace Leitostrap;

public sealed class TrayStatusSnapshot
{
    public bool RobloxRunning { get; set; }
    public bool InGame { get; set; }
    public string GameName { get; set; } = "";
    public long PlaceId { get; set; }
    public string JobId { get; set; } = "";
    public string VersionId { get; set; } = "";
    public string Fps { get; set; } = "--";
    public string Ping { get; set; } = "--";
    public int FFlagsCount { get; set; }
    public string DiscordUser { get; set; } = "";
    public bool OverlayEnabled { get; set; }
    public string SpotifyTrack { get; set; } = "";
    public bool SpotifyPlaying { get; set; }
}

public sealed class TrayMenuForm : Form
{
    private readonly Func<TrayStatusSnapshot> _getSnapshot;
    private readonly Action _openMain;
    private readonly Action _launchRoblox;
    private readonly Action _rejoinServer;
    private readonly Action _toggleOverlay;
    private readonly Action _toggleOverlayEdit;
    private readonly Action _exitApp;
    private readonly Image? _logo;

    private TrayStatusSnapshot _snap = new();
    private Rectangle _rOpen;
    private Rectangle _rLaunch;
    private Rectangle _rRejoin;
    private Rectangle _rOverlay;
    private Rectangle _rEditHud;
    private Rectangle _rExit;
    private Rectangle _rSpotPrev;
    private Rectangle _rSpotPlay;
    private Rectangle _rSpotNext;
    private int _hoverIdx = -1;
    private long _shownTick;

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    public TrayMenuForm(
        Func<TrayStatusSnapshot> getSnapshot,
        Action openMain,
        Action launchRoblox,
        Action rejoinServer,
        Action toggleOverlay,
        Action toggleOverlayEdit,
        Action exitApp)
    {
        _getSnapshot = getSnapshot;
        _openMain = openMain;
        _launchRoblox = launchRoblox;
        _rejoinServer = rejoinServer;
        _toggleOverlay = toggleOverlay;
        _toggleOverlayEdit = toggleOverlayEdit;
        _exitApp = exitApp;

        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Size = new Size(318, 376);
        BackColor = Color.FromArgb(14, 15, 19);
        DoubleBuffered = true;

        try
        {
            using var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Leitostrap.Assets.Logo.png");
            if (s is not null) _logo = Image.FromStream(s);
        }
        catch
        {
        }

        Deactivate += (_, _) =>
        {
            if (Environment.TickCount64 - _shownTick > 160)
            {
                Hide();
            }
        };
        MouseMove += OnTrayMouseMove;
        MouseLeave += (_, _) => { _hoverIdx = -1; Invalidate(); };
        MouseClick += OnTrayMouseClick;
    }

    public void ShowAtCursor()
    {
        _snap = _getSnapshot();
        var pt = Cursor.Position;
        var wa = Screen.FromPoint(pt).WorkingArea;
        var x = Math.Clamp(pt.X - Width + 28, wa.Left + 8, wa.Right - Width - 8);
        var y = Math.Clamp(pt.Y - Height - 12, wa.Top + 8, wa.Bottom - Height - 8);
        Location = new Point(x, y);
        ApplyRoundedRegion();
        _shownTick = Environment.TickCount64;
        Invalidate();
        if (!Visible) Show();
        SetForegroundWindow(Handle);
        Activate();
    }

    private void ApplyRoundedRegion()
    {
        using var gp = RoundedRect(new Rectangle(0, 0, Width, Height), 14);
        Region = new Region(gp);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

        using (var bg = new SolidBrush(Color.FromArgb(14, 15, 19)))
        {
            g.FillRectangle(bg, ClientRectangle);
        }
        using (var borderPath = RoundedRect(new Rectangle(0, 0, Width - 1, Height - 1), 14))
        using (var pen = new Pen(Color.FromArgb(46, 255, 255, 255), 1.2f))
        {
            g.DrawPath(pen, borderPath);
        }

        using var fHead = new Font("Segoe UI", 10.5f, FontStyle.Bold);
        using var fSub = new Font("Segoe UI", 8.2f, FontStyle.Regular);
        using var fLabel = new Font("Segoe UI", 9f, FontStyle.Bold);
        using var fMono = new Font("Consolas", 8f, FontStyle.Regular);
        using var white = new SolidBrush(Color.FromArgb(244, 245, 248));
        using var muted = new SolidBrush(Color.FromArgb(156, 163, 175));
        using var red = new SolidBrush(Color.FromArgb(239, 68, 68));
        using var green = new SolidBrush(Color.FromArgb(52, 211, 153));
        using var cardBg = new SolidBrush(Color.FromArgb(22, 24, 30));

        if (_logo is not null)
        {
            g.DrawImage(_logo, new Rectangle(16, 14, 24, 24));
        }
        g.DrawString("Leitostrap V8.0.1", fHead, white, 48, 13);
        var subHeader = string.IsNullOrWhiteSpace(_snap.DiscordUser)
            ? $"FFlags: {_snap.FFlagsCount}"
            : $"{_snap.DiscordUser} · FFlags: {_snap.FFlagsCount}";
        g.DrawString(subHeader, fSub, muted, 48, 32);

        var cardRect = new Rectangle(14, 58, Width - 28, 112);
        using (var cp = RoundedRect(cardRect, 11))
        {
            g.FillPath(cardBg, cp);
            using var cpen = new Pen(Color.FromArgb(30, 255, 255, 255), 1f);
            g.DrawPath(cpen, cp);
        }

        var statusTitle = !_snap.RobloxRunning
            ? "Roblox Not Running"
            : _snap.InGame ? Trim(_snap.GameName, 26) : "Roblox Home Menu";
        var statusBrush = !_snap.RobloxRunning ? muted : _snap.InGame ? green : white;
        var dotColor = !_snap.RobloxRunning ? Color.FromArgb(113, 113, 122) : _snap.InGame ? Color.FromArgb(34, 197, 94) : Color.FromArgb(56, 189, 248);

        using (var dotBrush = new SolidBrush(dotColor))
        {
            g.FillEllipse(dotBrush, 26, 73, 8, 8);
        }
        g.DrawString(statusTitle, fLabel, statusBrush, 40, 68);

        var verLine = string.IsNullOrWhiteSpace(_snap.VersionId) ? "Build: Not detected" : $"Build: {_snap.VersionId}";
        g.DrawString(verLine, fMono, muted, 26, 90);

        if (_snap.InGame && _snap.PlaceId > 0)
        {
            var jobShort = string.IsNullOrWhiteSpace(_snap.JobId) ? "N/A" : (_snap.JobId.Length > 14 ? _snap.JobId[..14] + "…" : _snap.JobId);
            g.DrawString($"Place: {_snap.PlaceId}  ·  Server: {jobShort}", fMono, muted, 26, 108);
            g.DrawString($"FPS: {_snap.Fps}  ·  Ping: {_snap.Ping}", fMono, green, 26, 126);
            _rRejoin = new Rectangle(cardRect.Right - 92, 134, 82, 26);
            DrawButton(g, _rRejoin, "Rejoin", Color.FromArgb(239, 68, 68), _hoverIdx == 2, fSub);
        }
        else
        {
            g.DrawString(_snap.RobloxRunning ? $"FPS: {_snap.Fps}  ·  In Home Screen" : "Ready to launch with active FFlags", fSub, muted, 26, 110);
            _rRejoin = Rectangle.Empty;
        }

        var yCursor = 180;
        var spotCard = new Rectangle(14, yCursor, Width - 28, 36);
        using (var sp = RoundedRect(spotCard, 9))
        {
            g.FillPath(cardBg, sp);
        }
        var spotText = string.IsNullOrWhiteSpace(_snap.SpotifyTrack) ? "Spotify Idle" : Trim(_snap.SpotifyTrack, 24);
        g.DrawString(spotText, fSub, muted, 24, yCursor + 10);
        _rSpotPrev = new Rectangle(spotCard.Right - 78, yCursor + 6, 22, 24);
        _rSpotPlay = new Rectangle(spotCard.Right - 53, yCursor + 6, 22, 24);
        _rSpotNext = new Rectangle(spotCard.Right - 28, yCursor + 6, 22, 24);
        DrawButton(g, _rSpotPrev, "⏮", Color.FromArgb(36, 40, 50), false, fSub);
        DrawButton(g, _rSpotPlay, _snap.SpotifyPlaying ? "⏸" : "▶", Color.FromArgb(29, 185, 84), false, fSub);
        DrawButton(g, _rSpotNext, "⏭", Color.FromArgb(36, 40, 50), false, fSub);

        yCursor += 44;
        _rOpen = new Rectangle(14, yCursor, Width - 28, 32);
        DrawMenuRow(g, _rOpen, "Open Leitostrap Window", _hoverIdx == 0, false, fLabel);

        yCursor += 36;
        _rLaunch = new Rectangle(14, yCursor, Width - 28, 32);
        DrawMenuRow(g, _rLaunch, "Launch Roblox", _hoverIdx == 1, false, fLabel);

        yCursor += 36;
        _rOverlay = new Rectangle(14, yCursor, (Width - 34) / 2, 32);
        _rEditHud = new Rectangle(_rOverlay.Right + 6, yCursor, (Width - 34) / 2, 32);
        DrawMenuRow(g, _rOverlay, _snap.OverlayEnabled ? "Overlay: ON" : "Overlay: OFF", _hoverIdx == 3, false, fSub);
        DrawMenuRow(g, _rEditHud, "Move HUD", _hoverIdx == 4, false, fSub);

        yCursor += 38;
        _rExit = new Rectangle(14, yCursor, Width - 28, 32);
        DrawMenuRow(g, _rExit, "Exit Leitostrap Completely", _hoverIdx == 5, true, fLabel);
    }

    private void OnTrayMouseMove(object? sender, MouseEventArgs e)
    {
        var idx = -1;
        if (_rOpen.Contains(e.Location)) idx = 0;
        else if (_rLaunch.Contains(e.Location)) idx = 1;
        else if (!_rRejoin.IsEmpty && _rRejoin.Contains(e.Location)) idx = 2;
        else if (_rOverlay.Contains(e.Location)) idx = 3;
        else if (_rEditHud.Contains(e.Location)) idx = 4;
        else if (_rExit.Contains(e.Location)) idx = 5;
        if (idx != _hoverIdx) { _hoverIdx = idx; Invalidate(); }
    }

    private void OnTrayMouseClick(object? sender, MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left) return;
        if (_rSpotPrev.Contains(e.Location)) { OverlayForm.SendMediaPrev(); return; }
        if (_rSpotPlay.Contains(e.Location)) { OverlayForm.SendMediaPlayPause(); _snap.SpotifyPlaying = !_snap.SpotifyPlaying; Invalidate(); return; }
        if (_rSpotNext.Contains(e.Location)) { OverlayForm.SendMediaNext(); return; }

        Hide();
        if (_rOpen.Contains(e.Location)) _openMain();
        else if (_rLaunch.Contains(e.Location)) _launchRoblox();
        else if (!_rRejoin.IsEmpty && _rRejoin.Contains(e.Location)) _rejoinServer();
        else if (_rOverlay.Contains(e.Location)) _toggleOverlay();
        else if (_rEditHud.Contains(e.Location)) _toggleOverlayEdit();
        else if (_rExit.Contains(e.Location)) _exitApp();
    }

    private static void DrawMenuRow(Graphics g, Rectangle rect, string text, bool hovered, bool danger, Font font)
    {
        var bg = danger
            ? (hovered ? Color.FromArgb(75, 239, 68, 68) : Color.FromArgb(32, 239, 68, 68))
            : (hovered ? Color.FromArgb(44, 48, 58) : Color.FromArgb(24, 27, 34));
        using var gp = RoundedRect(rect, 9);
        using var brush = new SolidBrush(bg);
        g.FillPath(brush, gp);
        using var fg = new SolidBrush(danger ? Color.FromArgb(252, 165, 165) : Color.White);
        var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
        g.DrawString(text, font, fg, rect, sf);
    }

    private static void DrawButton(Graphics g, Rectangle rect, string text, Color fill, bool hovered, Font font)
    {
        var c = hovered ? ControlPaint.Light(fill, 0.12f) : fill;
        using var gp = RoundedRect(rect, 7);
        using var brush = new SolidBrush(c);
        g.FillPath(brush, gp);
        using var fg = new SolidBrush(Color.White);
        var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
        g.DrawString(text, font, fg, rect, sf);
    }

    private static GraphicsPath RoundedRect(Rectangle rect, int radius)
    {
        var path = new GraphicsPath();
        var d = radius * 2;
        path.AddArc(rect.X, rect.Y, d, d, 180, 90);
        path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
        path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
        path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }

    private static string Trim(string s, int max) => s.Length <= max ? s : s[..(max - 1)] + "…";
}

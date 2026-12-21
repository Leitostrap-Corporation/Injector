using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Leitostrap;

public sealed class BootstrapForm : Form
{
    public event Action? LaunchMain;
    public event Action? Cancelled;

    private const int WmNcLButtonDown = 0xA1;
    private const int HtCaption = 0x2;
    private const int CsDropShadow = 0x00020000;
    private const int CornerRadius = 12;

    private readonly StaticServer server;
    private readonly WebView2 webView;
    private readonly CancellationTokenSource cancellation = new();
    private string title;
    private string description;
    private int? percent;
    private bool ready;
    private bool done;
    private long readyAt;
    private readonly Task<bool> initTask;

    public BootstrapForm(StaticServer server)
    {
        this.server = server;
        Text = "Leitostrap";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(720, 420);
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.Black;
        AppIconHelper.ApplyToForm(this);
        SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.AllPaintingInWmPaint, true);
        Region = CreateRoundedRegion();
        if (!string.IsNullOrWhiteSpace(AppPaths.ReadInstalledVersion()))
        {
            title = "Checking Updates...";
            description = "Checking for the latest version...";
            percent = null;
        }
        else
        {
            title = "Installing...";
            description = "Preparing installation...";
            percent = 0;
        }
        webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.Black
        };
        Controls.Add(webView);
        initTask = InitializeWebViewAsync();
        Load += OnBootstrapLoad;
        FormClosing += (_, _) =>
        {
            if (!done) cancellation.Cancel();
        };
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var parameters = base.CreateParams;
            parameters.ClassStyle |= CsDropShadow;
            return parameters;
        }
    }

    private async Task<bool> InitializeWebViewAsync()
    {
        try
        {
            var userDataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LeitostrapBootstrap");
            var environment = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
            await webView.EnsureCoreWebView2Async(environment);
            webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            webView.CoreWebView2.Settings.IsZoomControlEnabled = false;
            webView.CoreWebView2.WebMessageReceived += OnWebMessage;
            webView.CoreWebView2.Navigate("http://127.0.0.1:" + server.Port + "/installer.html");
            return true;
        }
        catch (Exception ex)
        {
            if (!IsDisposed && !Disposing)
            {
                MessageBox.Show(
                    this,
                    "The Microsoft Edge WebView2 Runtime is required to run Leitostrap." + Environment.NewLine + Environment.NewLine + ex.Message,
                    "Leitostrap",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }
            Application.Exit();
            return false;
        }
    }

    private async void OnBootstrapLoad(object? sender, EventArgs e)
    {
        try
        {
            await Task.Delay(40);
            var runner = new BootstrapRunner();
            runner.ProgressChanged += OnProgress;
            var runTask = Task.Run(() => runner.RunAsync(cancellation.Token));
            var initialized = await initTask;
            if (!initialized)
            {
                cancellation.Cancel();
                try { await runTask; } catch (Exception) { }
                return;
            }
            var outcome = await runTask;
            if (IsDisposed || Disposing) return;
            if (outcome == BootstrapOutcome.Launch)
            {
                var readyWaited = 0;
                while (!ready && readyWaited < 8000 && !IsDisposed && !Disposing)
                {
                    await Task.Delay(50);
                    readyWaited += 50;
                }
                var pageElapsed = readyAt > 0 ? Environment.TickCount64 - readyAt : 0;
                if (pageElapsed < 1800)
                {
                    await Task.Delay((int)(1800 - pageElapsed));
                }
                if (IsDisposed || Disposing) return;
                SetProgress(new BootstrapProgress(title, description, 100));
                await Task.Delay(580);
            }
            if (IsDisposed || Disposing) return;
            SendClosing();
            await Task.Delay(420);
            if (IsDisposed || Disposing) return;
            done = true;
            if (outcome == BootstrapOutcome.Launch) LaunchMain?.Invoke();
            else Cancelled?.Invoke();
        }
        catch (OperationCanceledException)
        {
            if (IsDisposed || Disposing) return;
            done = true;
            Cancelled?.Invoke();
        }
        catch (Exception ex)
        {
            if (IsDisposed || Disposing) return;
            done = true;
            SetProgress(new BootstrapProgress("Something went wrong", ex.Message, percent));
        }
    }

    private void OnProgress(object? sender, BootstrapProgress progress)
    {
        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                SetProgress(progress);
            });
        }
        catch (InvalidOperationException)
        {
        }
    }

    private void SetProgress(BootstrapProgress progress)
    {
        title = progress.Title;
        description = progress.Description;
        percent = progress.Percent;
        if (ready) SendProgress();
    }

    private void SendProgress()
    {
        var payload = JsonSerializer.Serialize(new
        {
            type = "progress",
            title,
            description,
            percent
        });
        PostToPage(payload);
    }

    private void SendClosing()
    {
        PostToPage("{\"type\":\"closing\"}");
    }

    private void PostToPage(string payload)
    {
        if (IsDisposed || Disposing) return;
        if (InvokeRequired)
        {
            try
            {
                BeginInvoke(() => PostToPage(payload));
            }
            catch (InvalidOperationException)
            {
            }
            return;
        }
        var core = webView.CoreWebView2;
        if (core == null) return;
        try
        {
            core.PostWebMessageAsJson(payload);
        }
        catch (ObjectDisposedException)
        {
        }
        catch (InvalidOperationException)
        {
        }
        catch (COMException)
        {
        }
    }

    private void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(e.WebMessageAsJson);
        }
        catch (JsonException)
        {
            return;
        }
        using (document)
        {
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;
            if (!root.TryGetProperty("type", out var typeElement) || typeElement.ValueKind != JsonValueKind.String) return;
            switch (typeElement.GetString())
            {
                case "ready":
                    ready = true;
                    readyAt = Environment.TickCount64;
                    SendProgress();
                    break;
                case "cancel":
                    RequestCancel();
                    break;
                case "minimize":
                    WindowState = FormWindowState.Minimized;
                    break;
                case "close":
                    CloseWindow();
                    break;
                case "discord":
                    OpenDiscord();
                    break;
                case "drag":
                    BeginDrag();
                    break;
            }
        }
    }

    private void RequestCancel()
    {
        if (done) return;
        cancellation.Cancel();
    }

    private void CloseWindow()
    {
        if (done)
        {
            Cancelled?.Invoke();
            return;
        }
        cancellation.Cancel();
    }

    private static void OpenDiscord()
    {
        try
        {
            Process.Start(new ProcessStartInfo("https://discord.gg/tdJ3qemESs") { UseShellExecute = true });
        }
        catch
        {
        }
    }

    private void BeginDrag()
    {
        ReleaseCapture();
        SendMessage(Handle, WmNcLButtonDown, (IntPtr)HtCaption, IntPtr.Zero);
    }

    private Region CreateRoundedRegion()
    {
        var bounds = new Rectangle(0, 0, Width, Height);
        var path = new GraphicsPath();
        var diameter = CornerRadius * 2;
        path.AddArc(bounds.X, bounds.Y, diameter, diameter, 180, 90);
        path.AddArc(bounds.Right - diameter, bounds.Y, diameter, diameter, 270, 90);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(bounds.X, bounds.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return new Region(path);
    }

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
}

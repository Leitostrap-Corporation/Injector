using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Leitostrap;

public sealed class MainForm : Form
{
    private const int WmNcLButtonDown = 0xA1;
    private const int HtCaption = 0x2;
    private const string DiscordClientId = "1477025781522759721";
    private const string DiscordClientSecret = "YOUR_DISCORD_CLIENT_SECRET";
    private const int DiscordCallbackPort = 48155;
    private const string DiscordRedirectUri = "http://127.0.0.1:48155/callback";
    private const string OffsetsHppUrl = "https://leitos-offsets.github.io/Latest%20Offsets-FFlags%20(Overview)/FFlags.hpp";
    private const string OffsetsArchiveBaseUrl = "https://leitos-offsets.github.io/Version%20Offsets-FFlags%20(Archive)/";
    private const string SupabaseUrl = "https://YOUR_PROJECT_ID.supabase.co";
    private const string SupabaseKey = "sb_publishable_YOUR_PUBLISHABLE_KEY";
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    private int cornerRadius = 12;
    private readonly StaticServer server;
    private readonly WebView2 webView;
    private readonly DiscordRpcService discordRpc = new();
    private readonly MemoryFFlagsService memoryService = new();
    private readonly RobloxModsService modsService;
    private readonly LagSwitchService lagSwitch = new();
    private readonly OverlayForm overlayForm = new();
    private readonly NotifyIcon trayIcon;
    private readonly TrayMenuForm trayMenu;
    private bool minimizeToTray = true;
    private bool allowRealExit;
    private Rectangle normalBounds;
    private bool maximized;
    private CancellationTokenSource? discordAuthCts;
    private System.Windows.Forms.Timer? trackerTimer;
    private System.Windows.Forms.Timer? nativeLogTimer;
    private DateTime lastOuttopWriteUtc = DateTime.MinValue;
    private bool trackerBusy;

    private string activeSectionName = "Home";
    private string rpcDetailsTemplate = "Active in {section}";
    private string rpcPlayingTemplate = "Playing {game}";
    private string rpcRobloxHomeLabel = "Roblox Home";
    private string rpcFFlagsTemplate = "FFlags Imported: {count}";
    private string rpcPlayingFFlagsTemplate = "FFlags Imported: {count} - {version}";
    private int activeFFlagsCount;
    private string installedRobloxVersionLabel = "";
    private bool rpcEnabled = true;
    private bool rpcShowGame = true;
    private bool rpcShowFFlags = true;
    private bool rpcShowTimestamp = true;
    private string currentPlayingGameName = "";
    private string currentPlayingGameThumb = "";
    private long currentPlayingPlaceId;
    private string currentPlayingJobId = "";
    private bool currentLiveInGame;
    private bool currentRobloxOpen;

    private string pendingFflagsJson = "";
    private readonly SemaphoreSlim memoryGate = new(1, 1);
    private System.Windows.Forms.Timer? autoApplyTimer;
    private readonly HashSet<int> autoAppliedPids = new();
    private bool autoApplyBusy;
    private bool settingAutoApply = true;
    private bool settingApplyAllInstances = true;
    private bool settingSequentialApply;
    private bool settingSkipVersionCheck;
    private bool settingLaunchRobloxOnStart;
    private int settingApplyTimeoutSec = 10;
    private string selectedRobloxVersionId = "";
    private bool launchOnStartExecuted;

    public MainForm(StaticServer server)
    {
        this.server = server;
        modsService = new RobloxModsService(memoryService);
        overlayForm.SetPort(server.Port);
        overlayForm.SetMemoryService(memoryService);
        lagSwitch.StateChanged += active => PostWebJson(new { type = "lagSwitchState", active });
        Text = "Leitostrap";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.None;
        Size = new Size(1153, 640);
        MinimumSize = new Size(1153, 640);
        BackColor = Color.Black;
        AppIconHelper.ApplyToForm(this);
        SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.AllPaintingInWmPaint, true);
        Region = CreateRoundedRegion();
        normalBounds = Bounds;

        webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.Black
        };
        Controls.Add(webView);

        overlayForm.ConfigChanged += cfg =>
        {
            SaveOverlayConfig(cfg);
            if (!IsDisposed && !Disposing)
            {
                BeginInvoke(() =>
                {
                    webView.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "overlayPosUpdated", config = cfg }));
                });
            }
        };

        trayMenu = new TrayMenuForm(
            BuildTraySnapshot,
            RestoreFromTray,
            () => LaunchRobloxClient("", ""),
            RejoinCurrentGameFromTray,
            ToggleOverlayFromTray,
            () => { if (overlayForm.Visible) overlayForm.SetEditMode(true); },
            ForceExitFromTray);

        trayIcon = new NotifyIcon
        {
            Icon = AppIconHelper.GetAppIcon() ?? SystemIcons.Application,
            Text = "Leitostrap V8.0.1",
            Visible = true
        };
        trayIcon.MouseClick += (_, me) =>
        {
            if (me.Button == MouseButtons.Right || me.Button == MouseButtons.Left)
            {
                trayMenu.ShowAtCursor();
            }
        };
        trayIcon.DoubleClick += (_, _) =>
        {
            trayMenu.Hide();
            RestoreFromTray();
        };

        Load += OnMainLoad;
        FormClosing += (_, e) =>
        {
            if (!allowRealExit && minimizeToTray && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                try { nativeLogTimer?.Stop(); } catch { }
                try { GC.Collect(1, GCCollectionMode.Optimized); } catch { }
                return;
            }
            try { trayMenu.Hide(); } catch { }
            try { trayIcon.Visible = false; } catch { }
            try { overlayForm.Hide(); } catch { }
        };
        FormClosed += (_, _) =>
        {
            try { nativeLogTimer?.Stop(); nativeLogTimer?.Dispose(); } catch { }
            try { trayIcon.Visible = false; trayIcon.Dispose(); } catch { }
            try { trayMenu.Dispose(); } catch { }
            try { trackerTimer?.Stop(); trackerTimer?.Dispose(); } catch { }
            try { lagSwitch.Dispose(); } catch { }
            try { modsService.Dispose(); } catch { }
            try { memoryService.Dispose(); } catch { }
            try { discordRpc.Dispose(); } catch { }
            try { overlayForm.Dispose(); } catch { }
            try { server.Dispose(); } catch { }
            Application.Exit();
        };
    }

    private async void OnMainLoad(object? sender, EventArgs e)
    {
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(null, AppPaths.WebViewUserData);
            await webView.EnsureCoreWebView2Async(environment);
            webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            webView.CoreWebView2.Settings.IsZoomControlEnabled = false;
            webView.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = false;
            webView.CoreWebView2.Settings.IsSwipeNavigationEnabled = false;
            webView.CoreWebView2.Settings.IsGeneralAutofillEnabled = false;
            webView.CoreWebView2.Settings.IsPasswordAutosaveEnabled = false;
            webView.CoreWebView2.WebMessageReceived += OnWebMessage;
            webView.CoreWebView2.ProcessFailed += OnWebViewProcessFailed;
            webView.CoreWebView2.NavigationCompleted += (_, args) =>
            {
                if (args.IsSuccess) webReloadAttempts = 0;
            };
            var language = ReadSavedLanguage();
            var discordUser = AppPaths.ReadDiscordUser();
            var isAuthed = discordUser != null && !string.IsNullOrWhiteSpace(discordUser["id"]?.GetValue<string>());
            var queryParts = new List<string>();
            if (!string.IsNullOrEmpty(language)) queryParts.Add("lang=" + Uri.EscapeDataString(language));
            queryParts.Add("authed=" + (isAuthed ? "1" : "0"));
            var suffix = "?" + string.Join("&", queryParts);
            webView.CoreWebView2.Navigate("http://127.0.0.1:" + server.Port + "/index.html" + suffix);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                this,
                "The Microsoft Edge WebView2 Runtime is required to run Leitostrap." + Environment.NewLine + Environment.NewLine + ex.Message,
                "Leitostrap",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Application.Exit();
        }
    }

    // A renderer OOM/kill (a 2000+ FFlag import used to cause one) leaves the
    // window permanently blank: with no handler nothing ever navigates again.
    // Reload a few times instead of dying silently, and reset once a load
    // succeeds so the recovery budget never runs out during a session.
    private int webReloadAttempts;

    private void OnWebViewProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
    {
        try
        {
            if (IsDisposed || Disposing || !IsHandleCreated) return;
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) return;
            if (webReloadAttempts >= 3) return;
            webReloadAttempts++;
            BeginInvoke(new Action(() =>
            {
                try { webView.Reload(); } catch { }
            }));
        }
        catch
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
            if (!root.TryGetProperty("type", out var typeElement)) return;
            switch (typeElement.GetString())
            {
                case "minimize":
                    WindowState = FormWindowState.Minimized;
                    break;
                case "maximize":
                    MaximizeWindow();
                    break;
                case "restore":
                    RestoreWindow();
                    break;
                case "toggleMaximize":
                    if (maximized) RestoreWindow();
                    else MaximizeWindow();
                    break;
                case "close":
                    Close();
                    break;
                case "drag":
                    BeginDrag();
                    break;
                case "ready":
                    SendWindowState();
                    SendSavedDiscordUser();
                    SendEditorFilesSnapshot();
                    StartNativeLogTimer();
                    _ = FetchAndSendGlobalClockAsync();
                    _ = FetchAndSendSupabaseUserStateAsync();
                    _ = FetchAndSendRobloxVersionAsync();
                    _ = FetchAndSendRobloxVersionsInfoAsync();
                    _ = FetchAndSendOffsetsAsync();
                    _ = FetchAndSendCommunityFFlagsAsync();
                    _ = FetchAndSendLeaderboardAsync();
                    StartGameTracker();
                    StartAutoApplyWatcher();
                    ApplySavedOverlayOnStartup();
                    RefreshDiscordRpc();
                    break;
                case "getEditorFiles":
                    SendEditorFilesSnapshot();
                    break;
                case "saveEditorFiles":
                    if (root.TryGetProperty("files", out var filesEl) && filesEl.ValueKind == JsonValueKind.Object)
                    {
                        SaveEditorFilesToDisk(filesEl);
                    }
                    break;
                case "getOuttopReport":
                    PollAndSendNativeLogs(true);
                    break;
                case "getGlobalClock":
                    _ = FetchAndSendGlobalClockAsync();
                    break;
                case "loadUserState":
                    _ = FetchAndSendSupabaseUserStateAsync();
                    break;
                case "rpcUpdate":
                    HandleRpcUpdate(root);
                    break;
                case "overlayConfig":
                    HandleOverlayConfig(root);
                    break;
                case "overlayToggleEdit":
                    if (overlayForm.Visible)
                    {
                        var em = root.TryGetProperty("editMode", out var emEl) && emEl.ValueKind == JsonValueKind.True;
                        overlayForm.SetEditMode(em);
                    }
                    break;
                case "overlayResetPos":
                    var curCfg = LoadOverlayConfig();
                    curCfg.KeyX = 28; curCfg.KeyY = 28;
                    curCfg.StatsX = 28; curCfg.StatsY = 246;
                    curCfg.SpotifyX = 28; curCfg.SpotifyY = 310;
                    SaveOverlayConfig(curCfg);
                    overlayForm.ApplyConfig(curCfg);
                    break;
                case "setMinimizeToTray":
                    if (root.TryGetProperty("value", out var mttEl) && (mttEl.ValueKind == JsonValueKind.True || mttEl.ValueKind == JsonValueKind.False))
                    {
                        minimizeToTray = mttEl.GetBoolean();
                    }
                    break;
                case "installLatestRoblox":
                    _ = InstallLatestRobloxAsync();
                    break;
                case "getRobloxVersion":
                    _ = FetchAndSendRobloxVersionAsync();
                    _ = FetchAndSendRobloxVersionsInfoAsync();
                    break;
                case "launchRoblox":
                    var targetVer = root.TryGetProperty("versionId", out var lvEl) ? lvEl.GetString() ?? "" : "";
                    var fflagsPayload = root.TryGetProperty("fflags", out var ffEl) ? ffEl.GetString() ?? "" : "";
                    LaunchRobloxClient(targetVer, fflagsPayload);
                    break;
                case "uninstallRobloxVersion":
                    if (root.TryGetProperty("versionId", out var uvEl))
                    {
                        var verToRemove = uvEl.GetString() ?? "";
                        UninstallRobloxVersion(verToRemove);
                        _ = FetchAndSendRobloxVersionsInfoAsync();
                    }
                    break;
                case "syncPendingFlags":
                case "applyClientSettings":
                    if (root.TryGetProperty("fflags", out var acsEl))
                    {
                        var syncedFlags = acsEl.GetString() ?? "";
                        if (!string.IsNullOrWhiteSpace(syncedFlags))
                        {
                            pendingFflagsJson = syncedFlags;
                        }
                    }
                    break;
                case "lagSwitchConfig":
                    {
                        var lsEn = root.TryGetProperty("enabled", out var lsEnEl) && lsEnEl.ValueKind == JsonValueKind.True;
                        var lsMode = root.TryGetProperty("mode", out var lsModeEl) ? lsModeEl.GetString() ?? "toggle" : "toggle";
                        var lsMs = root.TryGetProperty("durationMs", out var lsMsEl) && lsMsEl.TryGetInt32(out var msVal) ? msVal : 450;
                        var lsInf = root.TryGetProperty("infinite", out var lsInfEl) && lsInfEl.ValueKind == JsonValueKind.True;
                        var lsAll = !root.TryGetProperty("allInstances", out var lsAllEl) || lsAllEl.ValueKind == JsonValueKind.True;
                        var lsVk = root.TryGetProperty("hotkeyVk", out var lsVkEl) && lsVkEl.TryGetInt32(out var vkVal) ? vkVal : 0x70;
                        lagSwitch.UpdateConfig(lsEn, lsMode, lsMs, lsInf, lsAll, lsVk);
                    }
                    break;
                case "lagSwitchTrigger":
                    {
                        var freeze = root.TryGetProperty("freeze", out var frEl) && frEl.ValueKind == JsonValueKind.True;
                        lagSwitch.TriggerManual(freeze);
                    }
                    break;
                case "modsConfig":
                    {
                        var st = new RobloxModState
                        {
                            Korblox = root.TryGetProperty("korblox", out var kbEl) && kbEl.ValueKind == JsonValueKind.True,
                            Headless = root.TryGetProperty("headless", out var hlEl) && hlEl.ValueKind == JsonValueKind.True
                        };
                        var applyNow = !root.TryGetProperty("applyNow", out var anEl) || anEl.ValueKind != JsonValueKind.False;
                        _ = Task.Run(() =>
                        {
                            var ok = false;
                            try
                            {
                                modsService.UpdateState(st, applyNow && IsRobloxRunning());
                                ok = IsRobloxRunning();
                            }
                            catch { }
                            if (applyNow && ok)
                            {
                                PostWebJson(new { type = "modsApplied", ok = true });
                            }
                        });
                    }
                    break;
                case "applyFFlagsFlow":
                    if (root.TryGetProperty("fflags", out var affEl))
                    {
                        _ = RunApplyFlagsFlowAsync(affEl.GetString() ?? "");
                    }
                    break;
                case "clientApplyConfig":
                    HandleClientApplyConfig(root);
                    break;
                case "startRobloxSpoof":
                    _ = RunRobloxSpoofAsync(root);
                    break;
                case "syncAccountStats":
                    SaveAccountStatsToDisk(root);
                    _ = UpsertSupabaseUserAsync(root.Clone());
                    break;
                case "getLeaderboardData":
                    _ = FetchAndSendLeaderboardAsync();
                    break;
                case "getOffsetsFFlags":
                    _ = FetchAndSendOffsetsAsync();
                    break;
                case "getCommunityFFlags":
                    _ = FetchAndSendCommunityFFlagsAsync();
                    break;
                case "incrementCommunityDownload":
                    if (root.TryGetProperty("id", out var dlIdEl) && root.TryGetProperty("downloads", out var dlCountEl))
                    {
                        var cid = dlIdEl.GetString() ?? "";
                        var nextDl = dlCountEl.TryGetInt32(out var dlVal) ? dlVal : 1;
                        if (!string.IsNullOrWhiteSpace(cid)) _ = IncrementCommunityDownloadAsync(cid, nextDl);
                    }
                    break;
                case "getTrackedGames":
                    _ = ScanAndSendTrackedGamesAsync(true);
                    break;
                case "discord":
                    OpenExternalUrl("https://discord.gg/tdJ3qemESs");
                    break;
                case "website":
                    OpenExternalUrl("https://leitostrap.netlify.app/");
                    break;
                case "discordLogin":
                    _ = StartDiscordOAuthAsync();
                    break;
                case "discordCancel":
                    CancelDiscordOAuth();
                    break;
                case "discordSignOut":
                    AppPaths.WriteDiscordUser(null);
                    SendSavedDiscordUser();
                    break;
                case "youtube":
                    OpenExternalUrl("https://www.youtube.com/@leitostrap");
                    break;
                case "openUrl":
                    if (root.TryGetProperty("url", out var urlElement))
                    {
                        var url = urlElement.GetString();
                        if (!string.IsNullOrWhiteSpace(url) && (
                            url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
                            url.StartsWith("roblox://", StringComparison.OrdinalIgnoreCase) ||
                            url.StartsWith("roblox-player:", StringComparison.OrdinalIgnoreCase)))
                        {
                            OpenExternalUrl(url);
                        }
                    }
                    break;
                case "setAlwaysOnTop":
                    if (root.TryGetProperty("value", out var topMostElement) && (topMostElement.ValueKind == JsonValueKind.True || topMostElement.ValueKind == JsonValueKind.False))
                    {
                        TopMost = topMostElement.GetBoolean();
                    }
                    break;
                case "setCornerRadius":
                    if (root.TryGetProperty("value", out var radiusElement) && radiusElement.TryGetInt32(out var radius))
                    {
                        cornerRadius = Math.Clamp(radius, 0, 28);
                        if (!maximized) Region = cornerRadius > 0 ? CreateRoundedRegion() : null;
                    }
                    break;
                case "language":
                    if (root.TryGetProperty("code", out var codeElement))
                    {
                        var code = codeElement.GetString();
                        if (!string.IsNullOrWhiteSpace(code)) AppPaths.WriteLanguage(code);
                    }
                    break;
                case "setUncapFps":
                    if (root.TryGetProperty("value", out var uncapElement))
                    {
                        ApplyUncapFps(uncapElement.GetString() ?? "");
                    }
                    break;
            }
        }
    }

    private void SendSavedDiscordUser()
    {
        var core = webView.CoreWebView2;
        if (core == null) return;
        var saved = AppPaths.ReadDiscordUser();
        core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "discordUser", user = saved }));
    }

    private void CancelDiscordOAuth()
    {
        try
        {
            discordAuthCts?.Cancel();
            discordAuthCts?.Dispose();
        }
        catch
        {
        }
        discordAuthCts = null;
    }

    private async Task StartDiscordOAuthAsync()
    {
        CancelDiscordOAuth();
        var cts = new CancellationTokenSource(TimeSpan.FromMinutes(3));
        discordAuthCts = cts;
        TcpListener? listener = null;

        try
        {
            listener = new TcpListener(IPAddress.Loopback, DiscordCallbackPort);
            listener.Start();

            var authUrl = "https://discord.com/oauth2/authorize"
                + "?client_id=" + Uri.EscapeDataString(DiscordClientId)
                + "&response_type=code"
                + "&redirect_uri=" + Uri.EscapeDataString(DiscordRedirectUri)
                + "&scope=" + Uri.EscapeDataString("identify email")
                + "&prompt=consent";

            OpenExternalUrl(authUrl);

            string? code = null;
            string? authError = null;

            while (!cts.IsCancellationRequested)
            {
                using var client = await listener.AcceptTcpClientAsync(cts.Token);
                using var stream = client.GetStream();
                using var reader = new StreamReader(stream, Encoding.ASCII, false, 4096, true);
                var requestLine = await reader.ReadLineAsync(cts.Token);
                if (string.IsNullOrWhiteSpace(requestLine)) continue;

                while (true)
                {
                    var headerLine = await reader.ReadLineAsync(cts.Token);
                    if (string.IsNullOrEmpty(headerLine)) break;
                }

                var parts = requestLine.Split(' ');
                var target = parts.Length > 1 ? parts[1] : "/";

                if (!target.StartsWith("/callback", StringComparison.OrdinalIgnoreCase))
                {
                    await WriteHttpResponseAsync(stream, "<html><body style='background:#0b0b0f;color:#fff;font-family:sans-serif;text-align:center;padding-top:60px'>Leitostrap Discord Auth</body></html>");
                    continue;
                }

                var qIndex = target.IndexOf('?');
                var query = qIndex >= 0 ? target[(qIndex + 1)..] : "";
                foreach (var pair in query.Split('&', StringSplitOptions.RemoveEmptyEntries))
                {
                    var kv = pair.Split('=', 2);
                    var key = Uri.UnescapeDataString(kv[0]);
                    var val = kv.Length > 1 ? Uri.UnescapeDataString(kv[1].Replace('+', ' ')) : "";
                    if (key == "code") code = val;
                    else if (key == "error" || key == "error_description") authError = val;
                }

                var okHtml = string.IsNullOrEmpty(code)
                    ? "<html><body style='background:#09090b;color:#f4f4f5;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'><div><h2>Sign-in cancelled</h2><p>You can close this tab and return to Leitostrap.</p></div></body></html>"
                    : "<html><body style='background:#09090b;color:#f4f4f5;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'><div><h2>Signed in to Leitostrap</h2><p>You can close this tab and return to the app.</p></div></body></html>";

                await WriteHttpResponseAsync(stream, okHtml);
                break;
            }

            if (string.IsNullOrEmpty(code))
            {
                PostDiscordAuthResult(false, null, authError ?? "Authorization cancelled");
                return;
            }

            using var tokenReq = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = DiscordClientId,
                ["client_secret"] = DiscordClientSecret,
                ["grant_type"] = "authorization_code",
                ["code"] = code,
                ["redirect_uri"] = DiscordRedirectUri
            });

            using var tokenRes = await Http.PostAsync("https://discord.com/api/v10/oauth2/token", tokenReq, cts.Token);
            var tokenBody = await tokenRes.Content.ReadAsStringAsync(cts.Token);
            if (!tokenRes.IsSuccessStatusCode)
            {
                PostDiscordAuthResult(false, null, "Discord token exchange failed. Ensure redirect URI " + DiscordRedirectUri + " is configured.");
                return;
            }

            using var tokenDoc = JsonDocument.Parse(tokenBody);
            var accessToken = tokenDoc.RootElement.TryGetProperty("access_token", out var atEl) ? atEl.GetString() : null;
            if (string.IsNullOrEmpty(accessToken))
            {
                PostDiscordAuthResult(false, null, "Missing Discord access token");
                return;
            }

            using var userReq = new HttpRequestMessage(HttpMethod.Get, "https://discord.com/api/v10/users/@me");
            userReq.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
            using var userRes = await Http.SendAsync(userReq, cts.Token);
            var userBody = await userRes.Content.ReadAsStringAsync(cts.Token);
            if (!userRes.IsSuccessStatusCode)
            {
                PostDiscordAuthResult(false, null, "Failed to load Discord user profile");
                return;
            }

            using var userDoc = JsonDocument.Parse(userBody);
            var uRoot = userDoc.RootElement;
            var id = uRoot.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? "" : "";
            var username = uRoot.TryGetProperty("username", out var unEl) ? unEl.GetString() ?? "" : "";
            var globalName = uRoot.TryGetProperty("global_name", out var gnEl) && gnEl.ValueKind == JsonValueKind.String ? gnEl.GetString() ?? "" : "";
            var email = uRoot.TryGetProperty("email", out var emEl) && emEl.ValueKind == JsonValueKind.String ? emEl.GetString() ?? "" : "";
            var avatarHash = uRoot.TryGetProperty("avatar", out var avEl) && avEl.ValueKind == JsonValueKind.String ? avEl.GetString() ?? "" : "";
            var avatarUrl = !string.IsNullOrEmpty(id) && !string.IsNullOrEmpty(avatarHash)
                ? $"https://cdn.discordapp.com/avatars/{id}/{avatarHash}.png?size=128"
                : "";

            var userObj = new JsonObject
            {
                ["id"] = id,
                ["username"] = username,
                ["globalName"] = string.IsNullOrEmpty(globalName) ? username : globalName,
                ["email"] = email,
                ["avatarUrl"] = avatarUrl
            };

            AppPaths.WriteDiscordUser(userObj);
            PostDiscordAuthResult(true, userObj, "");
            _ = FetchAndSendGlobalClockAsync();
            _ = FetchAndSendSupabaseUserStateAsync();
        }
        catch (OperationCanceledException)
        {
            PostDiscordAuthResult(false, null, "cancelled");
        }
        catch (Exception ex)
        {
            PostDiscordAuthResult(false, null, ex.Message);
        }
        finally
        {
            try { listener?.Stop(); } catch { }
            if (ReferenceEquals(discordAuthCts, cts)) discordAuthCts = null;
            cts.Dispose();
        }
    }

    private static async Task WriteHttpResponseAsync(NetworkStream stream, string html)
    {
        var bodyBytes = Encoding.UTF8.GetBytes(html);
        var header = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + bodyBytes.Length + "\r\nConnection: close\r\n\r\n";
        var headerBytes = Encoding.ASCII.GetBytes(header);
        await stream.WriteAsync(headerBytes);
        await stream.WriteAsync(bodyBytes);
        await stream.FlushAsync();
    }

    private void PostDiscordAuthResult(bool success, JsonObject? user, string error)
    {
        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "discordAuth", success, user, error }));
            });
        }
        catch
        {
        }
    }

    private static (string ClientVersion, int TotalOffsets, List<object> Items) ParseOffsetsHpp(string text)
    {
        var items = new List<object>();
        var clientVersion = "";
        var totalOffsets = 0;

        var verMatch = Regex.Match(text, @"ClientVersion\s*=\s*""([^""]+)""");
        if (verMatch.Success) clientVersion = verMatch.Groups[1].Value;

        var countMatch = Regex.Match(text, @"Total Offsets\s*:\s*(\d+)");
        if (countMatch.Success && int.TryParse(countMatch.Groups[1].Value, out var parsedTotal))
        {
            totalOffsets = parsedTotal;
        }

        var fflagsStart = text.IndexOf("namespace FFlags", StringComparison.Ordinal);
        var body = fflagsStart >= 0 ? text[fflagsStart..] : text;
        var rx = new Regex(@"uintptr_t\s+([A-Za-z0-9_]+)\s*=\s*(0x[0-9a-fA-F]+)\s*;");
        foreach (Match m in rx.Matches(body))
        {
            items.Add(new { name = m.Groups[1].Value, offset = m.Groups[2].Value });
        }
        if (items.Count > 0) totalOffsets = items.Count;

        return (clientVersion, totalOffsets, items);
    }

    private async Task<string?> TryFetchUrlTextAsync(string url)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.TryAddWithoutValidation("User-Agent", "Leitostrap/8.0");
            using var res = await Http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                return await res.Content.ReadAsStringAsync();
            }
        }
        catch
        {
        }
        return null;
    }

    private async Task FetchAndSendOffsetsAsync()
    {
        var items = new List<object>();
        var clientVersion = "";
        var latestVersion = "";
        var totalOffsets = 0;
        var isArchive = false;

        var latestText = await TryFetchUrlTextAsync(OffsetsHppUrl);
        if (!string.IsNullOrEmpty(latestText))
        {
            var parsed = ParseOffsetsHpp(latestText);
            clientVersion = parsed.ClientVersion;
            latestVersion = parsed.ClientVersion;
            totalOffsets = parsed.TotalOffsets;
            items = parsed.Items;
        }

        var targetVersion = !string.IsNullOrWhiteSpace(selectedRobloxVersionId)
            ? selectedRobloxVersionId
            : (FindInstalledRobloxBuilds().FirstOrDefault().VersionId ?? "");

        if (!string.IsNullOrWhiteSpace(targetVersion) &&
            targetVersion.StartsWith("version-", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(targetVersion, latestVersion, StringComparison.OrdinalIgnoreCase))
        {
            var archiveUrl = $"{OffsetsArchiveBaseUrl}{Uri.EscapeDataString(targetVersion)}/FFlags.hpp";
            var archiveText = await TryFetchUrlTextAsync(archiveUrl);
            if (!string.IsNullOrEmpty(archiveText))
            {
                var archiveParsed = ParseOffsetsHpp(archiveText);
                if (archiveParsed.Items.Count > 0)
                {
                    items = archiveParsed.Items;
                    totalOffsets = archiveParsed.TotalOffsets;
                    clientVersion = !string.IsNullOrWhiteSpace(archiveParsed.ClientVersion)
                        ? archiveParsed.ClientVersion
                        : targetVersion;
                    isArchive = true;
                }
            }
        }

        var engineUrl = isArchive
            ? $"{OffsetsArchiveBaseUrl}{Uri.EscapeDataString(targetVersion)}/Offsets.hpp"
            : OffsetsHppUrl.Replace("FFlags.hpp", "Offsets.hpp", StringComparison.OrdinalIgnoreCase);
        var engineText = await TryFetchUrlTextAsync(engineUrl);
        if (string.IsNullOrEmpty(engineText) && isArchive)
        {
            engineText = await TryFetchUrlTextAsync(OffsetsHppUrl.Replace("FFlags.hpp", "Offsets.hpp", StringComparison.OrdinalIgnoreCase));
        }
        var engineItems = new List<object>();
        if (!string.IsNullOrEmpty(engineText))
        {
            var nsStack = new List<string>();
            foreach (var rawLine in engineText.Split('\n'))
            {
                var line = rawLine.Trim();
                var nsMatch = System.Text.RegularExpressions.Regex.Match(line, @"namespace\s+([A-Za-z0-9_]+)");
                if (nsMatch.Success)
                {
                    var nsName = nsMatch.Groups[1].Value;
                    if (!string.Equals(nsName, "Offsets", StringComparison.OrdinalIgnoreCase)) nsStack.Add(nsName);
                    continue;
                }
                if (line.StartsWith("}", StringComparison.Ordinal) && nsStack.Count > 0)
                {
                    nsStack.RemoveAt(nsStack.Count - 1);
                    continue;
                }
                var offMatch = System.Text.RegularExpressions.Regex.Match(line, @"uintptr_t\s+([A-Za-z0-9_]+)\s*=\s*(0x[0-9a-fA-F]+)\s*;");
                if (offMatch.Success)
                {
                    var fullName = nsStack.Count > 0 ? $"{string.Join("::", nsStack)}::{offMatch.Groups[1].Value}" : offMatch.Groups[1].Value;
                    engineItems.Add(new { name = fullName, offset = offMatch.Groups[2].Value });
                }
            }
        }
        var engineCount = engineItems.Count;

        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "offsetsFFlags",
                    count = totalOffsets,
                    engineCount,
                    engineItems,
                    clientVersion,
                    latestVersion,
                    isArchive,
                    items
                }));
            });
        }
        catch
        {
        }
    }

    private async Task FetchAndSendCommunityFFlagsAsync()
    {
        var rowsJson = "[]";
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, SupabaseUrl + "/rest/v1/fflags?select=*&order=created_at.desc&limit=60");
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            req.Headers.TryAddWithoutValidation("User-Agent", "Leitostrap/8.0");
            using var res = await Http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                rowsJson = await res.Content.ReadAsStringAsync();
            }
        }
        catch
        {
        }

        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson("{\"type\":\"communityFFlags\",\"rows\":" + rowsJson + "}");
            });
        }
        catch
        {
        }
    }

    private async Task IncrementCommunityDownloadAsync(string id, int nextDownloads)
    {
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Patch, SupabaseUrl + "/rest/v1/fflags?id=eq." + Uri.EscapeDataString(id));
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            req.Headers.TryAddWithoutValidation("Prefer", "return=minimal");
            req.Content = new StringContent(JsonSerializer.Serialize(new { downloads = nextDownloads }), Encoding.UTF8, "application/json");
            await Http.SendAsync(req);
        }
        catch
        {
        }
    }

    private void StartGameTracker()
    {
        if (trackerTimer == null)
        {
            trackerTimer = new System.Windows.Forms.Timer { Interval = 8000 };
            trackerTimer.Tick += (_, _) => _ = ScanAndSendTrackedGamesAsync(false);
            trackerTimer.Start();
        }
        _ = ScanAndSendTrackedGamesAsync(true);
    }

    private sealed class TrackedGameEntry
    {
        public long PlaceId { get; set; }
        public long UniverseId { get; set; }
        public string JobId { get; set; } = "";
        public string Name { get; set; } = "";
        public string Creator { get; set; } = "";
        public string Description { get; set; } = "";
        public string ThumbnailUrl { get; set; } = "";
        public long Playing { get; set; }
        public long Visits { get; set; }
        public string LastPlayedUtc { get; set; } = "";
        public bool ServerExists { get; set; }
    }

    private async Task ScanAndSendTrackedGamesAsync(bool forceServerCheck)
    {
        if (trackerBusy || IsDisposed || Disposing) return;
        trackerBusy = true;
        try
        {
            var rbxProcs = Process.GetProcessesByName("RobloxPlayerBeta");
            var isRobloxOpen = rbxProcs.Length > 0;
            DateTime rbxStartUtc = DateTime.MinValue;
            if (isRobloxOpen)
            {
                try
                {
                    rbxStartUtc = rbxProcs[0].StartTime.ToUniversalTime();
                    var exePath = rbxProcs[0].MainModule?.FileName;
                    if (!string.IsNullOrEmpty(exePath))
                    {
                        var folderVer = Path.GetFileName(Path.GetDirectoryName(exePath) ?? "");
                        if (folderVer.StartsWith("version-", StringComparison.OrdinalIgnoreCase))
                        {
                            installedRobloxVersionLabel = folderVer;
                        }
                    }
                }
                catch
                {
                }
            }

            var savedList = LoadTrackedGames();
            var logDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox", "logs");
            var latestSessionJobId = "";
            long latestSessionPlaceId = 0;
            var liveInGame = false;

            if (Directory.Exists(logDir))
            {
                var joinRx = new Regex(@"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[^\s,]*).*?!\s+Joining game '([0-9a-fA-F-]+)' place (\d+) at");
                var univRx = new Regex(@"placeid:(\d+)\s+universeid:(\d+)");
                var leaveRx = new Regex(@"Time to disconnect|Replicator disconnected|Destroying DataModel|Stopping game|Leave game|Unbinding", RegexOptions.IgnoreCase);
                var logFiles = new DirectoryInfo(logDir)
                    .GetFiles("*.log")
                    .OrderByDescending(f => f.LastWriteTimeUtc)
                    .Take(8)
                    .ToList();

                for (int fi = 0; fi < logFiles.Count; fi++)
                {
                    var lf = logFiles[fi];
                    try
                    {
                        using var fs = new FileStream(lf.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                        using var sr = new StreamReader(fs, Encoding.UTF8, true);
                        var content = await sr.ReadToEndAsync();
                        var lines = content.Split('\n');
                        long lastPid = 0;
                        string lastJob = "";
                        string lastTs = "";
                        bool logInGame = false;
                        var univMap = new Dictionary<long, long>();

                        foreach (var rawLine in lines)
                        {
                            var jm = joinRx.Match(rawLine);
                            if (jm.Success && long.TryParse(jm.Groups[3].Value, out var pid))
                            {
                                lastTs = jm.Groups[1].Value;
                                lastJob = jm.Groups[2].Value;
                                lastPid = pid;
                                logInGame = true;
                            }
                            else if (logInGame && leaveRx.IsMatch(rawLine))
                            {
                                logInGame = false;
                            }
                            var um = univRx.Match(rawLine);
                            if (um.Success && long.TryParse(um.Groups[1].Value, out var uPid) && long.TryParse(um.Groups[2].Value, out var uid))
                            {
                                univMap[uPid] = uid;
                            }
                        }

                        if (fi == 0 && isRobloxOpen)
                        {
                            var logFresh = rbxStartUtc == DateTime.MinValue || lf.LastWriteTimeUtc >= rbxStartUtc.AddSeconds(-8);
                            if (logFresh && logInGame && lastPid > 0)
                            {
                                liveInGame = true;
                                latestSessionPlaceId = lastPid;
                                latestSessionJobId = lastJob;
                            }
                        }

                        if (lastPid > 0 && !string.IsNullOrEmpty(lastJob))
                        {
                            var existing = savedList.FirstOrDefault(x => x.PlaceId == lastPid);
                            var tsVal = string.IsNullOrEmpty(lastTs) ? lf.LastWriteTimeUtc.ToString("o") : lastTs;
                            if (existing == null)
                            {
                                savedList.Add(new TrackedGameEntry
                                {
                                    PlaceId = lastPid,
                                    UniverseId = univMap.GetValueOrDefault(lastPid, 0),
                                    JobId = lastJob,
                                    LastPlayedUtc = tsVal,
                                    ServerExists = isRobloxOpen && lf == logFiles[0]
                                });
                            }
                            else if (string.CompareOrdinal(tsVal, existing.LastPlayedUtc) >= 0)
                            {
                                existing.JobId = lastJob;
                                existing.LastPlayedUtc = tsVal;
                                if (univMap.TryGetValue(lastPid, out var uVal) && uVal > 0) existing.UniverseId = uVal;
                            }
                        }
                    }
                    catch
                    {
                    }
                }
            }

            savedList = savedList
                .OrderByDescending(x => x.LastPlayedUtc)
                .Take(12)
                .ToList();

            foreach (var entry in savedList)
            {
                if (entry.UniverseId == 0)
                {
                    try
                    {
                        var uJson = await Http.GetStringAsync($"https://apis.roblox.com/universes/v1/places/{entry.PlaceId}/universe");
                        using var uDoc = JsonDocument.Parse(uJson);
                        if (uDoc.RootElement.TryGetProperty("universeId", out var uEl) && uEl.TryGetInt64(out var uid))
                        {
                            entry.UniverseId = uid;
                        }
                    }
                    catch
                    {
                    }
                }
            }

            var missingMetaUids = savedList
                .Where(x => x.UniverseId > 0 && (string.IsNullOrEmpty(x.Name) || forceServerCheck))
                .Select(x => x.UniverseId)
                .Distinct()
                .ToList();

            if (missingMetaUids.Count > 0)
            {
                try
                {
                    var uParam = string.Join(",", missingMetaUids);
                    var gJson = await Http.GetStringAsync($"https://games.roblox.com/v1/games?universeIds={uParam}");
                    using var gDoc = JsonDocument.Parse(gJson);
                    if (gDoc.RootElement.TryGetProperty("data", out var dataArr) && dataArr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var g in dataArr.EnumerateArray())
                        {
                            if (!g.TryGetProperty("id", out var gidEl) || !gidEl.TryGetInt64(out var gid)) continue;
                            foreach (var entry in savedList.Where(x => x.UniverseId == gid))
                            {
                                entry.Name = g.TryGetProperty("name", out var nEl) ? nEl.GetString() ?? entry.Name : entry.Name;
                                entry.Description = g.TryGetProperty("description", out var dEl) ? dEl.GetString() ?? "" : entry.Description;
                                entry.Playing = g.TryGetProperty("playing", out var pEl) && pEl.TryGetInt64(out var pv) ? pv : entry.Playing;
                                entry.Visits = g.TryGetProperty("visits", out var vEl) && vEl.TryGetInt64(out var vv) ? vv : entry.Visits;
                                if (g.TryGetProperty("creator", out var crEl) && crEl.TryGetProperty("name", out var cnEl))
                                {
                                    entry.Creator = cnEl.GetString() ?? entry.Creator;
                                }
                            }
                        }
                    }
                }
                catch
                {
                }

                var missingThumbs = savedList.Where(x => x.UniverseId > 0 && string.IsNullOrEmpty(x.ThumbnailUrl)).Select(x => x.UniverseId).Distinct().ToList();
                if (missingThumbs.Count > 0)
                {
                    try
                    {
                        var tParam = string.Join(",", missingThumbs);
                        var tJson = await Http.GetStringAsync($"https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds={tParam}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false");
                        using var tDoc = JsonDocument.Parse(tJson);
                        if (tDoc.RootElement.TryGetProperty("data", out var tArr) && tArr.ValueKind == JsonValueKind.Array)
                        {
                            foreach (var item in tArr.EnumerateArray())
                            {
                                if (!item.TryGetProperty("universeId", out var uidEl) || !uidEl.TryGetInt64(out var uid)) continue;
                                if (!item.TryGetProperty("thumbnails", out var thumbs) || thumbs.ValueKind != JsonValueKind.Array) continue;
                                var first = thumbs.EnumerateArray().FirstOrDefault();
                                var imgUrl = first.ValueKind == JsonValueKind.Object && first.TryGetProperty("imageUrl", out var urlEl) ? urlEl.GetString() ?? "" : "";
                                if (!string.IsNullOrEmpty(imgUrl))
                                {
                                    foreach (var entry in savedList.Where(x => x.UniverseId == uid))
                                    {
                                        entry.ThumbnailUrl = imgUrl;
                                    }
                                }
                            }
                        }
                    }
                    catch
                    {
                    }
                }
            }

            foreach (var entry in savedList.Take(6))
            {
                if (isRobloxOpen && liveInGame && entry.PlaceId == latestSessionPlaceId && entry.JobId == latestSessionJobId)
                {
                    entry.ServerExists = true;
                    continue;
                }
                if (forceServerCheck && entry.PlaceId > 0 && !string.IsNullOrEmpty(entry.JobId))
                {
                    entry.ServerExists = await CheckRobloxServerExistsAsync(entry.PlaceId, entry.JobId);
                }
            }

            SaveTrackedGames(savedList);

            var activeEntry = (isRobloxOpen && liveInGame && latestSessionPlaceId > 0)
                ? savedList.FirstOrDefault(x => x.PlaceId == latestSessionPlaceId)
                : null;
            var robloxWasOpen = currentRobloxOpen;
            currentRobloxOpen = isRobloxOpen;
            currentLiveInGame = isRobloxOpen && liveInGame && latestSessionPlaceId > 0;
            if (isRobloxOpen && !robloxWasOpen)
            {
                // Fresh client: re-arm sky/ambient/korblox and the flag set.
                _ = OnRobloxOpenedAsync();
            }
            currentPlayingPlaceId = currentLiveInGame ? latestSessionPlaceId : 0;
            currentPlayingJobId = currentLiveInGame ? latestSessionJobId : "";
            currentPlayingGameName = currentLiveInGame
                ? (activeEntry != null && !string.IsNullOrWhiteSpace(activeEntry.Name) ? activeEntry.Name : $"Roblox Place {latestSessionPlaceId}")
                : "";
            currentPlayingGameThumb = currentLiveInGame && activeEntry != null ? activeEntry.ThumbnailUrl : "";

            if (IsDisposed || Disposing) return;
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                overlayForm.SetExternalContext(currentPlayingGameName, currentPlayingGameThumb, isRobloxOpen);
                RefreshDiscordRpc();
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "trackedGames",
                    playingNow = isRobloxOpen,
                    games = savedList.Select(g => new
                    {
                        placeId = g.PlaceId,
                        universeId = g.UniverseId,
                        jobId = g.JobId,
                        name = string.IsNullOrEmpty(g.Name) ? $"Roblox Experience ({g.PlaceId})" : g.Name,
                        creator = string.IsNullOrEmpty(g.Creator) ? "Roblox Creator" : g.Creator,
                        description = g.Description,
                        thumbnailUrl = g.ThumbnailUrl,
                        playing = g.Playing,
                        visits = g.Visits,
                        lastPlayedUtc = g.LastPlayedUtc,
                        serverExists = g.ServerExists
                    })
                }));
            });
        }
        catch
        {
        }
        finally
        {
            trackerBusy = false;
        }
    }

    private static async Task<bool> CheckRobloxServerExistsAsync(long placeId, string jobId)
    {
        try
        {
            var json = await Http.GetStringAsync($"https://games.roblox.com/v1/games/{placeId}/servers/Public?sortOrder=Desc&limit=100");
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("data", out var arr) && arr.ValueKind == JsonValueKind.Array)
            {
                foreach (var s in arr.EnumerateArray())
                {
                    if (s.TryGetProperty("id", out var idEl) && string.Equals(idEl.GetString(), jobId, StringComparison.OrdinalIgnoreCase))
                    {
                        return true;
                    }
                }
            }
        }
        catch
        {
        }
        return false;
    }

    private static List<TrackedGameEntry> LoadTrackedGames()
    {
        try
        {
            if (!File.Exists(AppPaths.TrackedGamesFile)) return new List<TrackedGameEntry>();
            var list = JsonSerializer.Deserialize<List<TrackedGameEntry>>(File.ReadAllText(AppPaths.TrackedGamesFile));
            return list ?? new List<TrackedGameEntry>();
        }
        catch
        {
            return new List<TrackedGameEntry>();
        }
    }

    private static void SaveTrackedGames(List<TrackedGameEntry> list)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            File.WriteAllText(AppPaths.TrackedGamesFile, JsonSerializer.Serialize(list, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
        }
    }

    private async Task FetchAndSendRobloxVersionAsync()
    {
        var version = "";
        try
        {
            using var response = await Http.GetAsync("https://clientsettings.roblox.com/v2/client-version/WindowsPlayer");
            if (response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(body);
                if (doc.RootElement.TryGetProperty("clientVersionUpload", out var uploadEl) && uploadEl.ValueKind == JsonValueKind.String)
                {
                    version = uploadEl.GetString() ?? "";
                }
            }
        }
        catch
        {
        }

        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "robloxVersion", version }));
            });
        }
        catch
        {
        }
    }

    // Roblox lands in a different root depending on how it was installed (the
    // current bootstrapper uses Program Files, older ones LocalAppData) and a
    // machine can hold both at once — search every known root instead of
    // assuming one, or an installed build never shows up in the list and
    // StartRobloxProcess silently falls back to the protocol handler.
    private static List<string> GetRobloxVersionsRoots()
    {
        var roots = new List<string>();

        void Add(string? candidate)
        {
            if (string.IsNullOrWhiteSpace(candidate)) return;
            try
            {
                var full = Path.GetFullPath(candidate);
                if (Directory.Exists(full) &&
                    !roots.Any(r => string.Equals(r, full, StringComparison.OrdinalIgnoreCase)))
                {
                    roots.Add(full);
                }
            }
            catch
            {
            }
        }

        Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox", "Versions"));
        Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Roblox", "Versions"));
        Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Roblox", "Versions"));

        // Whatever is running right now may live in a root we don't know about.
        try
        {
            foreach (var p in Process.GetProcessesByName("RobloxPlayerBeta"))
            {
                try
                {
                    var exe = p.MainModule?.FileName;
                    if (!string.IsNullOrEmpty(exe))
                    {
                        Add(Path.GetDirectoryName(Path.GetDirectoryName(exe)));
                    }
                }
                catch
                {
                }
                finally
                {
                    p.Dispose();
                }
            }
        }
        catch
        {
        }

        return roots;
    }

    private static HashSet<string> GetRunningRobloxVersionIds()
    {
        var running = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            foreach (var p in Process.GetProcessesByName("RobloxPlayerBeta"))
            {
                try
                {
                    var exe = p.MainModule?.FileName;
                    var folder = exe == null ? null : Path.GetDirectoryName(exe);
                    if (!string.IsNullOrEmpty(folder))
                    {
                        running.Add(Path.GetFileName(folder));
                    }
                }
                catch
                {
                }
                finally
                {
                    p.Dispose();
                }
            }
        }
        catch
        {
        }
        return running;
    }

    private static List<(string VersionId, string ExePath, string FileVersion, string ModifiedUtc)> FindInstalledRobloxBuilds()
    {
        var list = new List<(string VersionId, string ExePath, string FileVersion, string ModifiedUtc)>();

        foreach (var r in GetRobloxVersionsRoots())
        {
            try
            {
                foreach (var dir in Directory.GetDirectories(r))
                {
                    var exe = Path.Combine(dir, "RobloxPlayerBeta.exe");
                    if (!File.Exists(exe)) continue;
                    var verId = Path.GetFileName(dir);
                    if (list.Any(x => string.Equals(x.VersionId, verId, StringComparison.OrdinalIgnoreCase))) continue;
                    var fvi = FileVersionInfo.GetVersionInfo(exe);
                    var fver = !string.IsNullOrWhiteSpace(fvi.ProductVersion) ? fvi.ProductVersion : (fvi.FileVersion ?? "");
                    var modUtc = Directory.GetLastWriteTimeUtc(dir).ToString("o");
                    list.Add((verId, exe, fver, modUtc));
                }
            }
            catch
            {
            }
        }

        // Several roots can hold builds simultaneously: put the one Roblox is
        // actually running first and the rest newest-first, so the stale
        // LocalAppData copy never shadows the current install.
        var running = GetRunningRobloxVersionIds();
        return list
            .OrderByDescending(b => running.Contains(b.VersionId))
            .ThenByDescending(b => b.ModifiedUtc, StringComparer.Ordinal)
            .ToList();
    }

    // UnCap Fps: the limit the player picks is written straight into Roblox's
    // global settings XML (FramerateCap, a plain int and not an FFlag) and the
    // file is then set read-only so the client cannot lower the cap again.
    private static string? FindGlobalSettingsXml()
    {
        var robloxDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Roblox");
        var primary = Path.Combine(robloxDir, "GlobalBasicSettings_13.xml");
        if (File.Exists(primary)) return primary;
        try
        {
            return Directory.GetFiles(robloxDir, "GlobalBasicSettings_*.xml")
                .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
                .FirstOrDefault();
        }
        catch
        {
            return null;
        }
    }

    private static int ParseUncapFpsValue(string value)
    {
        var v = (value ?? "").Trim().ToLowerInvariant();
        if (v.Length == 0) return 0;
        // "unlimited" is stored as a cap no monitor can reach, so every engine
        // interpretation of FramerateCap behaves as uncapped.
        if (v == "unlimited" || v == "uncapped") return 100000;
        if (int.TryParse(v, out var n) && n > 0) return Math.Min(n, 100000);
        return 0;
    }

    private void ApplyUncapFps(string value)
    {
        var fps = ParseUncapFpsValue(value);
        if (fps <= 0)
        {
            SendUncapFpsResult(false, 0, "Invalid FPS value");
            return;
        }

        var path = FindGlobalSettingsXml();
        if (path == null)
        {
            SendUncapFpsResult(false, fps, "Roblox global settings XML not found yet — run Roblox once and retry");
            return;
        }

        try
        {
            var info = new FileInfo(path);
            if (info.IsReadOnly) info.IsReadOnly = false;

            var text = File.ReadAllText(path);
            var newline = text.Contains("\r\n") ? "\r\n" : "\n";
            var tag = "<int name=\"FramerateCap\">" + fps + "</int>";
            var updated = Regex.Replace(text, "<int name=\"FramerateCap\">-?[0-9]+</int>", tag);

            if (updated.IndexOf(tag, StringComparison.Ordinal) < 0)
            {
                // No FramerateCap entry yet: add one inside <Properties>.
                var close = updated.IndexOf("</Properties>", StringComparison.Ordinal);
                if (close < 0)
                {
                    SendUncapFpsResult(false, fps, "FramerateCap entry missing from the settings XML");
                    return;
                }
                var lineStart = close;
                while (lineStart > 0 && (updated[lineStart - 1] == '\t' || updated[lineStart - 1] == ' ')) lineStart--;
                updated = updated.Insert(lineStart, "\t\t\t" + tag + newline);
            }

            File.WriteAllText(path, updated);
            new FileInfo(path).IsReadOnly = true;
            SendUncapFpsResult(true, fps, null);
        }
        catch (Exception ex)
        {
            SendUncapFpsResult(false, fps, ex.Message);
        }
    }

    private void SendUncapFpsResult(bool ok, int fps, string? error)
    {
        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "uncapFpsResult",
                    ok,
                    fps,
                    error = error ?? ""
                }));
            });
        }
        catch
        {
        }
    }

    private void HandleClientApplyConfig(JsonElement root)
    {
        var prevVer = selectedRobloxVersionId;
        if (root.TryGetProperty("autoApply", out var aaEl) && (aaEl.ValueKind == JsonValueKind.True || aaEl.ValueKind == JsonValueKind.False))
        {
            settingAutoApply = aaEl.GetBoolean();
        }
        if (root.TryGetProperty("applyAllInstances", out var allEl) && (allEl.ValueKind == JsonValueKind.True || allEl.ValueKind == JsonValueKind.False))
        {
            settingApplyAllInstances = allEl.GetBoolean();
        }
        if (root.TryGetProperty("sequentialApply", out var seqEl) && (seqEl.ValueKind == JsonValueKind.True || seqEl.ValueKind == JsonValueKind.False))
        {
            settingSequentialApply = seqEl.GetBoolean();
        }
        if (root.TryGetProperty("skipVersionCheck", out var skipEl) && (skipEl.ValueKind == JsonValueKind.True || skipEl.ValueKind == JsonValueKind.False))
        {
            settingSkipVersionCheck = skipEl.GetBoolean();
        }
        if (root.TryGetProperty("launchRobloxOnStart", out var lrEl) && (lrEl.ValueKind == JsonValueKind.True || lrEl.ValueKind == JsonValueKind.False))
        {
            settingLaunchRobloxOnStart = lrEl.GetBoolean();
        }
        if (root.TryGetProperty("applyTimeout", out var toEl) && toEl.TryGetInt32(out var timeoutVal))
        {
            settingApplyTimeoutSec = Math.Clamp(timeoutVal, 1, 60);
        }
        if (root.TryGetProperty("selectedRobloxVersion", out var svEl) && svEl.ValueKind == JsonValueKind.String)
        {
            selectedRobloxVersionId = svEl.GetString() ?? "";
        }

        if (!string.Equals(prevVer, selectedRobloxVersionId, StringComparison.OrdinalIgnoreCase))
        {
            _ = FetchAndSendOffsetsAsync();
        }

        if (settingLaunchRobloxOnStart && !launchOnStartExecuted)
        {
            launchOnStartExecuted = true;
            if (!IsRobloxRunning())
            {
                LaunchRobloxClient(selectedRobloxVersionId, pendingFflagsJson);
            }
        }
    }

    private async Task RunRobloxSpoofAsync(JsonElement root)
    {
        var mac = root.TryGetProperty("mac", out var macEl) && macEl.ValueKind == JsonValueKind.True;
        var driver = root.TryGetProperty("driver", out var drvEl) && drvEl.ValueKind == JsonValueKind.True;
        var cleaner = root.TryGetProperty("cleaner", out var clnEl) && clnEl.ValueKind == JsonValueKind.True;
        var result = await Task.Run(() => RobloxSpooferService.Execute(mac, driver, cleaner));
        PostWebJson(new
        {
            type = "robloxSpoofResult",
            ok = result.Ok,
            closedRoblox = result.ClosedRoblox,
            modifiedFiles = result.ModifiedFiles,
            randomizedIds = result.RandomizedIds,
            cleanedItems = result.CleanedItems,
            summary = result.Summary
        });
    }

    private void StartAutoApplyWatcher()
    {
        if (autoApplyTimer != null) return;
        autoApplyTimer = new System.Windows.Forms.Timer { Interval = 2000 };
        autoApplyTimer.Tick += (_, _) => _ = RunAutoApplyTickAsync();
        autoApplyTimer.Start();
    }

    private async Task RunAutoApplyTickAsync()
    {
        if (!settingAutoApply || autoApplyBusy || IsDisposed || Disposing) return;
        if (string.IsNullOrWhiteSpace(pendingFflagsJson)) return;

        autoApplyBusy = true;
        try
        {
            var pids = GetRunningRobloxPids();
            if (pids.Count == 0)
            {
                autoAppliedPids.Clear();
                return;
            }

            autoAppliedPids.RemoveWhere(id => !pids.Contains(id));
            var targets = settingApplyAllInstances
                ? pids.Where(id => !autoAppliedPids.Contains(id)).ToList()
                : (autoAppliedPids.Count == 0 ? pids.Take(1).ToList() : new List<int>());

            if (targets.Count == 0) return;

            await Task.Delay(1500);
            if (IsDisposed || Disposing) return;

            foreach (var pid in targets)
            {
                if (await ApplyMemoryMethodToPidAsync(pid, pendingFflagsJson))
                {
                    autoAppliedPids.Add(pid);
                }
                if (settingSequentialApply && targets.Count > 1)
                {
                    await Task.Delay(400);
                }
            }
        }
        catch
        {
        }
        finally
        {
            autoApplyBusy = false;
        }
    }

    private static List<int> GetRunningRobloxPids()
    {
        var pids = new List<int>();
        try
        {
            foreach (var p in Process.GetProcessesByName("RobloxPlayerBeta"))
            {
                try
                {
                    if (!p.HasExited) pids.Add(p.Id);
                }
                catch
                {
                }
                finally
                {
                    p.Dispose();
                }
            }
        }
        catch
        {
        }
        return pids;
    }

    private static bool IsRobloxRunning()
    {
        try
        {
            return Process.GetProcessesByName("RobloxPlayerBeta").Length > 0;
        }
        catch
        {
            return false;
        }
    }

    private void PostWebJson(object payload)
    {
        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(payload));
            });
        }
        catch
        {
        }
    }

    private async Task RunApplyFlagsFlowAsync(string fflagsJson)
    {
        if (string.IsNullOrWhiteSpace(fflagsJson)) return;
        pendingFflagsJson = fflagsJson;

        if (!IsRobloxRunning())
        {
            PostWebJson(new { type = "fflagApplyStatus", state = "needRoblox" });
            return;
        }

        foreach (var proc in Process.GetProcessesByName("RobloxPlayerBeta"))
        {
            try { proc.Kill(); } catch { }
            finally { proc.Dispose(); }
        }
        autoAppliedPids.Clear();
        PostWebJson(new { type = "fflagApplyStatus", state = "closed" });

        for (var i = 0; i < 100 && IsRobloxRunning(); i++)
        {
            await Task.Delay(100);
        }

        var (launched, _, launchError) = StartRobloxProcess(selectedRobloxVersionId);
        if (!launched)
        {
            PostWebJson(new { type = "fflagApplyStatus", state = "needRoblox", error = launchError });
            return;
        }

        var waitLimit = Math.Clamp(settingApplyTimeoutSec, 2, 60) * 2;
        for (var i = 0; i < waitLimit && !IsRobloxRunning(); i++)
        {
            await Task.Delay(500);
        }
        if (!IsRobloxRunning())
        {
            PostWebJson(new { type = "fflagApplyStatus", state = "needRoblox" });
            return;
        }

        PostWebJson(new { type = "fflagApplyStatus", state = "launched" });
        await ApplyMemoryMethodAsync(fflagsJson);
    }

    private async Task ApplyMemoryMethodAsync(string fflagsJson)
    {
        var pids = GetRunningRobloxPids();
        if (pids.Count == 0)
        {
            await ApplyMemoryMethodToPidAsync(0, fflagsJson);
            return;
        }

        var targets = settingApplyAllInstances ? pids : pids.Take(1).ToList();
        foreach (var pid in targets)
        {
            if (await ApplyMemoryMethodToPidAsync(pid, fflagsJson))
            {
                autoAppliedPids.Add(pid);
            }
            if (settingSequentialApply && targets.Count > 1)
            {
                await Task.Delay(350);
            }
        }
    }

    private static int CountFflags(string fflagsJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(fflagsJson);
            if (doc.RootElement.ValueKind != JsonValueKind.Object) return 0;
            var count = 0;
            foreach (var _ in doc.RootElement.EnumerateObject()) count++;
            return count;
        }
        catch
        {
            return 0;
        }
    }

    private async Task<bool> ApplyMemoryMethodToPidAsync(int pid, string fflagsJson)
    {
        await memoryGate.WaitAsync();
        try
        {
            PostWebJson(new { type = "fflagApplyStatus", state = "applying" });
            var outcome = await Task.Run(() =>
            {
                var attempts = Math.Max(6, Math.Clamp(settingApplyTimeoutSec, 3, 60) * 2);
                var attached = false;
                for (var i = 0; i < attempts; i++)
                {
                    if (memoryService.Attach(pid))
                    {
                        attached = true;
                        break;
                    }
                    System.Threading.Thread.Sleep(500);
                }
                if (!attached)
                {
                    return (Attached: false, Applied: 0, Failed: 0, Version: "");
                }

                var (applied, failed) = memoryService.ApplyFlagsJson(fflagsJson);
                memoryService.StartWatchdog(fflagsJson);
                return (Attached: true, Applied: applied, Failed: failed, Version: memoryService.AttachedVersion);
            });

            if (!outcome.Attached) return false;

            var total = CountFflags(fflagsJson);
            var allApplied = total > 0 && outcome.Applied > 0;

            PostWebJson(new
            {
                type = "fflagApplyStatus",
                state = allApplied ? "applied" : "failed",
                applied = outcome.Applied,
                total,
                watchdog = true,
                status = string.IsNullOrEmpty(outcome.Version) ? "attached" : outcome.Version
            });

            return outcome.Applied > 0;
        }
        finally
        {
            memoryGate.Release();
            if (!IsDisposed && !Disposing) BeginInvoke(() => PollAndSendNativeLogs(true));
        }
    }

    private async Task OnRobloxOpenedAsync()
    {
        try
        {
            await Task.Delay(2500);
            if (IsDisposed || Disposing || !IsRobloxRunning()) return;
            _ = Task.Run(() => modsService.ApplyAll());
            if (!settingAutoApply) return;

            if (!string.IsNullOrWhiteSpace(pendingFflagsJson))
            {
                await ApplyMemoryMethodAsync(pendingFflagsJson);
            }
        }
        catch
        {
        }
    }

    private static (bool Launched, string VersionId, string Error) StartRobloxProcess(string targetVersionId)
    {
        var builds = FindInstalledRobloxBuilds();
        var match = !string.IsNullOrWhiteSpace(targetVersionId)
            ? builds.FirstOrDefault(b => string.Equals(b.VersionId, targetVersionId, StringComparison.OrdinalIgnoreCase))
            : default;

        if (string.IsNullOrEmpty(match.ExePath) && builds.Count > 0)
        {
            match = builds[0];
        }

        var versionId = string.IsNullOrEmpty(match.VersionId) ? targetVersionId : match.VersionId;

        if (!string.IsNullOrEmpty(match.ExePath) && File.Exists(match.ExePath))
        {
            try
            {
                Process.Start(new ProcessStartInfo(match.ExePath, "--app")
                {
                    UseShellExecute = true,
                    WorkingDirectory = Path.GetDirectoryName(match.ExePath) ?? ""
                });
                return (true, versionId, "");
            }
            catch (Exception ex)
            {
                // Fall through to the protocol handler with the first error kept.
                try
                {
                    Process.Start(new ProcessStartInfo("roblox-player:1+launchmode:app") { UseShellExecute = true });
                    return (true, versionId, "");
                }
                catch (Exception protocolEx)
                {
                    return (false, versionId, string.IsNullOrEmpty(ex.Message) ? protocolEx.Message : ex.Message);
                }
            }
        }

        try
        {
            Process.Start(new ProcessStartInfo("roblox-player:1+launchmode:app") { UseShellExecute = true });
            return (true, versionId, "");
        }
        catch (Exception ex)
        {
            return (false, versionId, ex.Message);
        }
    }

    private void LaunchRobloxClient(string targetVersionId, string fflagsJson)
    {
        if (!string.IsNullOrWhiteSpace(fflagsJson))
        {
            pendingFflagsJson = fflagsJson;
        }

        var (launched, versionId, err) = StartRobloxProcess(targetVersionId);

        if (IsDisposed || Disposing) return;
        BeginInvoke(() =>
        {
            var core = webView.CoreWebView2;
            if (core == null) return;
            core.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "robloxLaunchResult",
                success = launched,
                versionId = string.IsNullOrEmpty(versionId) ? targetVersionId : versionId,
                error = err
            }));
        });
    }

    private static void UninstallRobloxVersion(string versionId)
    {
        if (string.IsNullOrWhiteSpace(versionId)) return;
        var name = Path.GetFileName(versionId);
        if (string.IsNullOrEmpty(name)) return;

        // The version list spans every install root, so removal has to as well:
        // otherwise the entry reappears on the next refresh and looks broken.
        foreach (var root in GetRobloxVersionsRoots())
        {
            try
            {
                var dir = Path.Combine(root, name);
                if (Directory.Exists(dir) && File.Exists(Path.Combine(dir, "RobloxPlayerBeta.exe")))
                {
                    Directory.Delete(dir, true);
                }
            }
            catch
            {
            }
        }
    }

    private async Task FetchAndSendRobloxVersionsInfoAsync()
    {
        var latestVersion = "";
        var latestFileVer = "";
        try
        {
            using var res = await Http.GetAsync("https://clientsettings.roblox.com/v2/client-version/WindowsPlayer");
            if (res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(body);
                if (doc.RootElement.TryGetProperty("clientVersionUpload", out var upEl)) latestVersion = upEl.GetString() ?? "";
                if (doc.RootElement.TryGetProperty("version", out var fvEl)) latestFileVer = fvEl.GetString() ?? "";
            }
        }
        catch
        {
        }

        var history = new List<object>();
        try
        {
            var dh = await Http.GetStringAsync("https://setup.rbxcdn.com/DeployHistory.txt");
            var lines = dh.Split('\n');
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var rx = new Regex(@"New WindowsPlayer\s+(version-[a-zA-Z0-9]+|version-hidden)\s+at\s+([^,]+),\s*file version:\s*([0-9,\s]+)");
            for (int i = lines.Length - 1; i >= 0 && history.Count < 8; i--)
            {
                var m = rx.Match(lines[i]);
                if (!m.Success) continue;
                var fv = Regex.Replace(m.Groups[3].Value.Trim(), @"\s*,\s*", ".");
                if (!seen.Add(fv)) continue;
                history.Add(new
                {
                    versionId = m.Groups[1].Value == "version-hidden" ? "" : m.Groups[1].Value,
                    fileVersion = fv,
                    date = m.Groups[2].Value.Trim()
                });
            }
        }
        catch
        {
        }

        var installed = FindInstalledRobloxBuilds().Select(b => new
        {
            versionId = b.VersionId,
            fileVersion = b.FileVersion,
            modifiedUtc = b.ModifiedUtc,
            isLatest = !string.IsNullOrEmpty(latestVersion) && string.Equals(b.VersionId, latestVersion, StringComparison.OrdinalIgnoreCase)
        }).ToList();

        if (installed.Count > 0 && string.IsNullOrWhiteSpace(installedRobloxVersionLabel))
        {
            installedRobloxVersionLabel = installed[0].versionId;
            RefreshDiscordRpc();
        }

        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "robloxVersionsInfo",
                    latestVersion,
                    fileVersion = latestFileVer,
                    installed,
                    history
                }));
            });
        }
        catch
        {
        }
    }

    private sealed class StoredDiscordAccount
    {
        public string Id { get; set; } = "";
        public string Username { get; set; } = "";
        public string GlobalName { get; set; } = "";
        public string AvatarUrl { get; set; } = "";
        public string Frame { get; set; } = "none";
        public string NameStyle { get; set; } = "none";
        public int TotalMinutes { get; set; }
        public int TodayMinutes { get; set; }
        public int WeeklyMinutes { get; set; }
        public int MonthlyMinutes { get; set; }
        public int FFlagsCount { get; set; }
        public int Candies { get; set; }
        public string LastSeenUtc { get; set; } = "";
    }

    private static List<StoredDiscordAccount> LoadDiscordAccountsList()
    {
        try
        {
            if (!File.Exists(AppPaths.LeaderboardAccountsFile)) return new List<StoredDiscordAccount>();
            return JsonSerializer.Deserialize<List<StoredDiscordAccount>>(File.ReadAllText(AppPaths.LeaderboardAccountsFile)) ?? new List<StoredDiscordAccount>();
        }
        catch
        {
            return new List<StoredDiscordAccount>();
        }
    }

    private static void SaveDiscordAccountsList(List<StoredDiscordAccount> list)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            File.WriteAllText(AppPaths.LeaderboardAccountsFile, JsonSerializer.Serialize(list, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
        }
    }

    private static void SaveAccountStatsToDisk(JsonElement root)
    {
        try
        {
            var id = root.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(id)) return;
            var list = LoadDiscordAccountsList();
            var item = list.FirstOrDefault(x => string.Equals(x.Id, id, StringComparison.OrdinalIgnoreCase));
            if (item == null)
            {
                item = new StoredDiscordAccount { Id = id };
                list.Add(item);
            }
            if (root.TryGetProperty("username", out var unEl)) item.Username = unEl.GetString() ?? item.Username;
            if (root.TryGetProperty("globalName", out var gnEl)) item.GlobalName = gnEl.GetString() ?? item.GlobalName;
            if (root.TryGetProperty("avatarUrl", out var avEl)) item.AvatarUrl = avEl.GetString() ?? item.AvatarUrl;
            if (root.TryGetProperty("frame", out var frEl)) item.Frame = frEl.GetString() ?? "none";
            if (root.TryGetProperty("nameStyle", out var nsEl)) item.NameStyle = nsEl.GetString() ?? "none";
            if (root.TryGetProperty("totalMinutes", out var tmEl) && tmEl.TryGetInt32(out var tm)) item.TotalMinutes = tm;
            if (root.TryGetProperty("todayMinutes", out var tdEl) && tdEl.TryGetInt32(out var td)) item.TodayMinutes = td;
            if (root.TryGetProperty("weeklyMinutes", out var wmEl) && wmEl.TryGetInt32(out var wm)) item.WeeklyMinutes = wm;
            if (root.TryGetProperty("monthlyMinutes", out var mmEl) && mmEl.TryGetInt32(out var mm)) item.MonthlyMinutes = mm;
            if (root.TryGetProperty("fflagsCount", out var ffEl) && ffEl.TryGetInt32(out var ff)) item.FFlagsCount = ff;
            if (root.TryGetProperty("candies", out var cnEl) && cnEl.TryGetInt32(out var cn)) item.Candies = cn;
            item.LastSeenUtc = DateTime.UtcNow.ToString("o");
            SaveDiscordAccountsList(list);
        }
        catch
        {
        }
    }

    private async Task FetchAndSendLeaderboardAsync()
    {
        var remoteAccounts = new List<object>();
        try
        {
            var url = SupabaseUrl + "/rest/v1/leitostrap_users?select=discord_id,username,global_name,avatar_url,equipped_frame,equipped_name_style,total_minutes,today_minutes,weekly_minutes,monthly_minutes,fflags_count,candies,lifetime_candies,updated_at&order=total_minutes.desc&limit=100";
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            using var res = await Http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(body);
                if (doc.RootElement.ValueKind == JsonValueKind.Array)
                {
                    foreach (var row in doc.RootElement.EnumerateArray())
                    {
                        remoteAccounts.Add(new
                        {
                            id = row.TryGetProperty("discord_id", out var idEl) ? idEl.GetString() ?? "" : "",
                            username = row.TryGetProperty("username", out var unEl) ? unEl.GetString() ?? "" : "",
                            globalName = row.TryGetProperty("global_name", out var gnEl) ? gnEl.GetString() ?? "" : "",
                            avatarUrl = row.TryGetProperty("avatar_url", out var avEl) ? avEl.GetString() ?? "" : "",
                            frame = row.TryGetProperty("equipped_frame", out var frEl) ? frEl.GetString() ?? "none" : "none",
                            nameStyle = row.TryGetProperty("equipped_name_style", out var nsEl) ? nsEl.GetString() ?? "none" : "none",
                            totalMinutes = row.TryGetProperty("total_minutes", out var tmEl) && tmEl.TryGetDouble(out var tm) ? tm : 0,
                            todayMinutes = row.TryGetProperty("today_minutes", out var tdEl) && tdEl.TryGetDouble(out var td) ? td : 0,
                            weeklyMinutes = row.TryGetProperty("weekly_minutes", out var wmEl) && wmEl.TryGetDouble(out var wm) ? wm : 0,
                            monthlyMinutes = row.TryGetProperty("monthly_minutes", out var mmEl) && mmEl.TryGetDouble(out var mm) ? mm : 0,
                            fflagsCount = row.TryGetProperty("fflags_count", out var ffEl) && ffEl.TryGetInt32(out var ff) ? ff : 0,
                            candies = row.TryGetProperty("lifetime_candies", out var lcEl) && lcEl.TryGetInt32(out var lc) ? lc : (row.TryGetProperty("candies", out var cEl) && cEl.TryGetInt32(out var cn) ? cn : 0),
                            lastSeenUtc = row.TryGetProperty("updated_at", out var uEl) ? uEl.GetString() ?? "" : ""
                        });
                    }
                }
            }
        }
        catch
        {
        }

        if (remoteAccounts.Count == 0)
        {
            var list = LoadDiscordAccountsList();
            remoteAccounts.AddRange(list.Take(100).Select(x => (object)new
            {
                id = x.Id,
                username = x.Username,
                globalName = x.GlobalName,
                avatarUrl = x.AvatarUrl,
                frame = x.Frame,
                nameStyle = x.NameStyle,
                totalMinutes = (double)x.TotalMinutes,
                todayMinutes = (double)x.TodayMinutes,
                weeklyMinutes = (double)x.WeeklyMinutes,
                monthlyMinutes = (double)x.MonthlyMinutes,
                fflagsCount = x.FFlagsCount,
                candies = x.Candies,
                lastSeenUtc = x.LastSeenUtc
            }));
        }

        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "leaderboardData",
                    accounts = remoteAccounts
                }));
            });
        }
        catch
        {
        }
    }

    private async Task UpsertSupabaseUserAsync(JsonElement root)
    {
        try
        {
            var id = root.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(id)) return;

            var payload = new Dictionary<string, object?>
            {
                ["discord_id"] = id,
                ["username"] = root.TryGetProperty("username", out var unEl) ? unEl.GetString() ?? "" : "",
                ["global_name"] = root.TryGetProperty("globalName", out var gnEl) ? gnEl.GetString() ?? "" : "",
                ["avatar_url"] = root.TryGetProperty("avatarUrl", out var avEl) ? avEl.GetString() ?? "" : "",
                ["updated_at"] = DateTime.UtcNow.ToString("o")
            };

            // Everything below is only pushed when it actually carries data: a fresh
            // install (or a local state that was never hydrated) must never wipe
            // what the account already owns on the server.
            var frame = root.TryGetProperty("frame", out var frEl) ? frEl.GetString() ?? "none" : "none";
            if (!string.IsNullOrEmpty(frame) && !string.Equals(frame, "none", StringComparison.OrdinalIgnoreCase))
                payload["equipped_frame"] = frame;

            var nameStyle = root.TryGetProperty("nameStyle", out var nsEl) ? nsEl.GetString() ?? "none" : "none";
            if (!string.IsNullOrEmpty(nameStyle) && !string.Equals(nameStyle, "none", StringComparison.OrdinalIgnoreCase))
                payload["equipped_name_style"] = nameStyle;

            if (TryReadMinutes(root, "totalMinutesExact", "totalMinutes", out var totalMinutes) && totalMinutes > 0)
                payload["total_minutes"] = totalMinutes;
            if (TryReadMinutes(root, "todayMinutesExact", "todayMinutes", out var todayMinutes) && todayMinutes > 0)
                payload["today_minutes"] = todayMinutes;
            if (TryReadMinutes(root, "weeklyMinutesExact", "weeklyMinutes", out var weeklyMinutes) && weeklyMinutes > 0)
                payload["weekly_minutes"] = weeklyMinutes;
            if (TryReadMinutes(root, "monthlyMinutesExact", "monthlyMinutes", out var monthlyMinutes) && monthlyMinutes > 0)
                payload["monthly_minutes"] = monthlyMinutes;

            if (root.TryGetProperty("fflagsCount", out var ffEl) && ffEl.TryGetInt32(out var ff) && ff > 0)
                payload["fflags_count"] = ff;
            if (root.TryGetProperty("candiesCurrent", out var ccEl) && ccEl.TryGetInt32(out var cc) && cc > 0)
                payload["candies"] = cc;
            if (root.TryGetProperty("candies", out var lcEl) && lcEl.TryGetInt32(out var lc) && lc > 0)
                payload["lifetime_candies"] = lc;

            if (HasOwnValues(root, "unlockedFrames", ignoreNone: true))
                payload["unlocked_frames"] = JsonSerializer.Deserialize<object>(root.GetProperty("unlockedFrames").GetRawText());
            if (HasOwnValues(root, "unlockedNames", ignoreNone: true))
                payload["unlocked_names"] = JsonSerializer.Deserialize<object>(root.GetProperty("unlockedNames").GetRawText());
            if (HasOwnValues(root, "claimedAdvent", ignoreNone: false))
                payload["claimed_advent"] = JsonSerializer.Deserialize<object>(root.GetProperty("claimedAdvent").GetRawText());
            if (HasOwnValues(root, "claimedMissions", ignoreNone: false))
                payload["claimed_missions"] = JsonSerializer.Deserialize<object>(root.GetProperty("claimedMissions").GetRawText());
            if (root.TryGetProperty("missionProgress", out var mpEl) && mpEl.ValueKind == JsonValueKind.Object && HasMissionProgress(mpEl))
                payload["mission_progress"] = JsonSerializer.Deserialize<object>(mpEl.GetRawText());
            if (HasOwnValues(root, "weeklyDailyMinutes", ignoreNone: false))
                payload["weekly_daily_minutes"] = JsonSerializer.Deserialize<object>(root.GetProperty("weeklyDailyMinutes").GetRawText());
            if (root.TryGetProperty("dayKey", out var dkEl)) payload["day_key"] = dkEl.GetString() ?? "";
            if (root.TryGetProperty("weekKey", out var wkEl)) payload["week_key"] = wkEl.GetString() ?? "";
            if (root.TryGetProperty("monthKey", out var mkEl)) payload["month_key"] = mkEl.GetString() ?? "";
            if (root.TryGetProperty("resetCycleDay", out var rcEl)) payload["reset_cycle_day"] = rcEl.GetString() ?? "";

            using var req = new HttpRequestMessage(HttpMethod.Post, SupabaseUrl + "/rest/v1/leitostrap_users?on_conflict=discord_id");
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            req.Headers.TryAddWithoutValidation("Prefer", "resolution=merge-duplicates,return=minimal");
            req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            await Http.SendAsync(req);
        }
        catch
        {
        }
    }

    private static bool TryReadMinutes(JsonElement root, string exactKey, string fallbackKey, out double value)
    {
        if (root.TryGetProperty(exactKey, out var exact) && exact.TryGetDouble(out value)) return true;
        if (root.TryGetProperty(fallbackKey, out var fallback) && fallback.TryGetDouble(out value)) return true;
        value = 0;
        return false;
    }

    // True when the array exists and holds something other than the "none" placeholder.
    private static bool HasOwnValues(JsonElement root, string key, bool ignoreNone)
    {
        if (!root.TryGetProperty(key, out var element) || element.ValueKind != JsonValueKind.Array) return false;
        foreach (var item in element.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.String)
            {
                var text = item.GetString();
                if (string.IsNullOrEmpty(text)) continue;
                if (ignoreNone && string.Equals(text, "none", StringComparison.OrdinalIgnoreCase)) continue;
                return true;
            }

            return true;
        }

        return false;
    }

    // Mission progress counts as real only once something moved off the defaults.
    private static bool HasMissionProgress(JsonElement progress)
    {
        static int Read(JsonElement element, string key, int fallback)
            => element.TryGetProperty(key, out var value) && value.TryGetInt32(out var parsed) ? parsed : fallback;

        return Read(progress, "roblox", 0) != 0
            || Read(progress, "fflags", 0) != 0
            || Read(progress, "minutes", 0) != 0
            || Read(progress, "checkin", 1) != 1;
    }

    private async Task FetchAndSendSupabaseUserStateAsync()
    {
        // Always answers, even with a null row: the web side waits for this reply
        // before it is allowed to push local state back to the server.
        try
        {
            var user = AppPaths.ReadDiscordUser();
            var id = user?["id"]?.GetValue<string>() ?? "";
            if (string.IsNullOrWhiteSpace(id))
            {
                PostSupabaseUserState(null);
                return;
            }

            using var req = new HttpRequestMessage(HttpMethod.Get, SupabaseUrl + "/rest/v1/leitostrap_users?discord_id=eq." + Uri.EscapeDataString(id) + "&select=*");
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            using var res = await Http.SendAsync(req);
            if (!res.IsSuccessStatusCode)
            {
                PostSupabaseUserState(null);
                return;
            }
            var body = await res.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() == 0)
            {
                PostSupabaseUserState(null);
                return;
            }

            PostSupabaseUserState(doc.RootElement[0].Clone());
        }
        catch
        {
            PostSupabaseUserState(null);
        }
    }

    private void PostSupabaseUserState(JsonElement? row)
    {
        if (IsDisposed || Disposing) return;
        try
        {
            BeginInvoke(() =>
            {
                if (IsDisposed || Disposing) return;
                var core = webView.CoreWebView2;
                if (core == null) return;
                core.PostWebMessageAsJson(JsonSerializer.Serialize(new
                {
                    type = "supabaseUserState",
                    userState = row
                }));
            });
        }
        catch
        {
        }
    }

    private async Task FetchAndSendGlobalClockAsync()
    {
        object? clockObj = null;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, SupabaseUrl + "/rest/v1/rpc/get_leitostrap_utc_clock");
            req.Headers.TryAddWithoutValidation("apikey", SupabaseKey);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + SupabaseKey);
            req.Content = new StringContent("{}", Encoding.UTF8, "application/json");
            using var res = await Http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadAsStringAsync();
                clockObj = JsonSerializer.Deserialize<object>(body);
            }
        }
        catch
        {
        }

        if (clockObj == null)
        {
            var now = DateTime.UtcNow;
            var nextMidnight = new DateTime(now.Year, now.Month, now.Day, 0, 0, 0, DateTimeKind.Utc).AddDays(1);
            var mondayOffset = ((int)now.DayOfWeek + 6) % 7;
            var monday = now.Date.AddDays(-mondayOffset);
            clockObj = new
            {
                utc_now_ms = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                day_key = now.ToString("yyyy-MM-dd"),
                week_key = monday.ToString("yyyy-MM-dd"),
                month_key = now.ToString("yyyy-MM"),
                next_utc_reset_ms = new DateTimeOffset(nextMidnight).ToUnixTimeMilliseconds(),
                day_of_month = now.Day
            };
        }

        if (IsDisposed || Disposing) return;
        BeginInvoke(() =>
        {
            webView.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "globalClock",
                clock = clockObj
            }));
        });
    }

    private void HandleRpcUpdate(JsonElement root)
    {
        if (root.TryGetProperty("section", out var sEl) && sEl.ValueKind == JsonValueKind.String)
            activeSectionName = sEl.GetString() ?? activeSectionName;
        if (root.TryGetProperty("fflagsCount", out var cEl) && cEl.TryGetInt32(out var fc))
            activeFFlagsCount = Math.Max(0, fc);
        if (root.TryGetProperty("detailsTpl", out var dtEl) && dtEl.ValueKind == JsonValueKind.String)
            rpcDetailsTemplate = dtEl.GetString() ?? rpcDetailsTemplate;
        if (root.TryGetProperty("playingTpl", out var ptEl) && ptEl.ValueKind == JsonValueKind.String)
            rpcPlayingTemplate = ptEl.GetString() ?? rpcPlayingTemplate;
        if (root.TryGetProperty("robloxHomeTpl", out var rhEl) && rhEl.ValueKind == JsonValueKind.String)
            rpcRobloxHomeLabel = rhEl.GetString() ?? rpcRobloxHomeLabel;
        if (root.TryGetProperty("fflagsTpl", out var ftEl) && ftEl.ValueKind == JsonValueKind.String)
            rpcFFlagsTemplate = ftEl.GetString() ?? rpcFFlagsTemplate;
        if (root.TryGetProperty("playingFFlagsTpl", out var pftEl) && pftEl.ValueKind == JsonValueKind.String)
            rpcPlayingFFlagsTemplate = pftEl.GetString() ?? rpcPlayingFFlagsTemplate;
        if (root.TryGetProperty("enabled", out var enEl) && (enEl.ValueKind == JsonValueKind.True || enEl.ValueKind == JsonValueKind.False))
            rpcEnabled = enEl.GetBoolean();
        if (root.TryGetProperty("showGame", out var sgEl) && (sgEl.ValueKind == JsonValueKind.True || sgEl.ValueKind == JsonValueKind.False))
            rpcShowGame = sgEl.GetBoolean();
        if (root.TryGetProperty("showFFlags", out var sfEl) && (sfEl.ValueKind == JsonValueKind.True || sfEl.ValueKind == JsonValueKind.False))
            rpcShowFFlags = sfEl.GetBoolean();
        if (root.TryGetProperty("showTimestamp", out var stEl) && (stEl.ValueKind == JsonValueKind.True || stEl.ValueKind == JsonValueKind.False))
            rpcShowTimestamp = stEl.GetBoolean();

        RefreshDiscordRpc();
    }

    private void RefreshDiscordRpc()
    {
        if (!rpcEnabled)
        {
            discordRpc.Configure(false, rpcShowTimestamp);
            return;
        }
        discordRpc.Configure(true, rpcShowTimestamp);
        var verText = string.IsNullOrWhiteSpace(installedRobloxVersionLabel)
            ? (FindInstalledRobloxBuilds().FirstOrDefault().VersionId ?? "version-unknown")
            : installedRobloxVersionLabel;

        if (currentRobloxOpen && rpcShowGame)
        {
            if (currentLiveInGame && currentPlayingPlaceId > 0 && !string.IsNullOrWhiteSpace(currentPlayingGameName))
            {
                var details = rpcPlayingTemplate.Replace("{game}", currentPlayingGameName);
                var state = rpcShowFFlags
                    ? rpcPlayingFFlagsTemplate.Replace("{count}", activeFFlagsCount.ToString()).Replace("{version}", verText)
                    : verText;
                var img = string.IsNullOrWhiteSpace(currentPlayingGameThumb) ? DiscordRpcService.RobloxLogoUrl : currentPlayingGameThumb;
                discordRpc.UpdateActivity(details, state, img, currentPlayingGameName, DiscordRpcService.LeitostrapLogoUrl, "Leitostrap V8.0.1");
            }
            else
            {
                var details = string.IsNullOrWhiteSpace(rpcRobloxHomeLabel) ? "Roblox Home" : rpcRobloxHomeLabel;
                var state = rpcShowFFlags
                    ? rpcPlayingFFlagsTemplate.Replace("{count}", activeFFlagsCount.ToString()).Replace("{version}", verText)
                    : verText;
                discordRpc.UpdateActivity(details, state, DiscordRpcService.RobloxLogoUrl, "Roblox", DiscordRpcService.LeitostrapLogoUrl, "Leitostrap V8.0.1");
            }
        }
        else
        {
            var details = rpcDetailsTemplate.Replace("{section}", activeSectionName);
            var state = rpcShowFFlags
                ? rpcFFlagsTemplate.Replace("{count}", activeFFlagsCount.ToString())
                : "Leitostrap V8.0.1";
            discordRpc.UpdateActivity(details, state, null, null, null, null);
        }
    }

    private void HandleOverlayConfig(JsonElement root)
    {
        var cfg = LoadOverlayConfig();
        if (root.TryGetProperty("enabled", out var enEl) && (enEl.ValueKind == JsonValueKind.True || enEl.ValueKind == JsonValueKind.False))
            cfg.Enabled = enEl.GetBoolean();
        if (root.TryGetProperty("showKeystrokes", out var skEl) && (skEl.ValueKind == JsonValueKind.True || skEl.ValueKind == JsonValueKind.False))
            cfg.ShowKeystrokes = skEl.GetBoolean();
        if (root.TryGetProperty("showStats", out var ssEl) && (ssEl.ValueKind == JsonValueKind.True || ssEl.ValueKind == JsonValueKind.False))
            cfg.ShowStats = ssEl.GetBoolean();
        if (root.TryGetProperty("showSpotify", out var spEl) && (spEl.ValueKind == JsonValueKind.True || spEl.ValueKind == JsonValueKind.False))
            cfg.ShowSpotify = spEl.GetBoolean();
        if (root.TryGetProperty("scale", out var scEl) && scEl.TryGetSingle(out var sc))
            cfg.Scale = Math.Clamp(sc, 0.7f, 1.6f);
        if (root.TryGetProperty("opacity", out var opEl) && opEl.TryGetSingle(out var op))
            cfg.Opacity = Math.Clamp(op, 0.25f, 1.0f);
        if (root.TryGetProperty("accent", out var acEl) && acEl.ValueKind == JsonValueKind.String)
            cfg.AccentHex = acEl.GetString() ?? cfg.AccentHex;
        if (root.TryGetProperty("bgHex", out var bgEl) && bgEl.ValueKind == JsonValueKind.String)
            cfg.BgHex = bgEl.GetString() ?? cfg.BgHex;
        if (root.TryGetProperty("fontFamily", out var ffEl) && ffEl.ValueKind == JsonValueKind.String)
            cfg.FontFamily = ffEl.GetString() ?? cfg.FontFamily;
        if (root.TryGetProperty("animationStyle", out var anEl) && anEl.ValueKind == JsonValueKind.String)
            cfg.AnimationStyle = anEl.GetString() ?? cfg.AnimationStyle;
        if (root.TryGetProperty("editVkCode", out var vkEl) && vkEl.TryGetInt32(out var vk) && vk > 0)
            cfg.EditVkCode = vk;
        if (root.TryGetProperty("editKeyName", out var knEl) && knEl.ValueKind == JsonValueKind.String)
            cfg.EditKeyName = knEl.GetString() ?? cfg.EditKeyName;

        SaveOverlayConfig(cfg);
        overlayForm.ApplyConfig(cfg);
    }

    private TrayStatusSnapshot BuildTraySnapshot()
    {
        var user = AppPaths.ReadDiscordUser();
        var userName = user?["globalName"]?.GetValue<string>() ?? user?["username"]?.GetValue<string>() ?? "";
        var ver = string.IsNullOrWhiteSpace(installedRobloxVersionLabel)
            ? (FindInstalledRobloxBuilds().FirstOrDefault().VersionId ?? "")
            : installedRobloxVersionLabel;
        return new TrayStatusSnapshot
        {
            RobloxRunning = currentRobloxOpen,
            InGame = currentLiveInGame,
            GameName = currentPlayingGameName,
            PlaceId = currentPlayingPlaceId,
            JobId = currentPlayingJobId,
            VersionId = ver,
            Fps = overlayForm.LatestFps,
            Ping = overlayForm.LatestPing,
            FFlagsCount = activeFFlagsCount,
            DiscordUser = userName,
            OverlayEnabled = overlayForm.CurrentConfig.Enabled,
            SpotifyTrack = overlayForm.LatestSpotifyTrack,
            SpotifyPlaying = overlayForm.CurrentConfig.ShowSpotify && !string.IsNullOrWhiteSpace(overlayForm.LatestSpotifyTrack) && overlayForm.LatestSpotifyTrack != "Spotify Not Running"
        };
    }

    private void RestoreFromTray()
    {
        if (!Visible) Show();
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        try { nativeLogTimer?.Start(); } catch { }
        SetForegroundWindow(Handle);
        Activate();
    }

    private void RejoinCurrentGameFromTray()
    {
        if (currentPlayingPlaceId <= 0) return;
        var url = !string.IsNullOrWhiteSpace(currentPlayingJobId)
            ? $"roblox://experiences/start?placeId={currentPlayingPlaceId}&gameInstanceId={Uri.EscapeDataString(currentPlayingJobId)}"
            : $"roblox://experiences/start?placeId={currentPlayingPlaceId}";
        OpenExternalUrl(url);
    }

    private void ToggleOverlayFromTray()
    {
        var cfg = LoadOverlayConfig();
        cfg.Enabled = !cfg.Enabled;
        SaveOverlayConfig(cfg);
        overlayForm.ApplyConfig(cfg);
    }

    private void ForceExitFromTray()
    {
        allowRealExit = true;
        Close();
    }

    private void ApplySavedOverlayOnStartup()
    {
        var cfg = LoadOverlayConfig();
        if (cfg.Enabled)
        {
            overlayForm.ApplyConfig(cfg);
        }
    }

    private static OverlayConfig LoadOverlayConfig()
    {
        try
        {
            if (File.Exists(AppPaths.ConfigFile))
            {
                var node = JsonNode.Parse(File.ReadAllText(AppPaths.ConfigFile)) as JsonObject;
                if (node?["overlay"] is JsonObject ov)
                {
                    return JsonSerializer.Deserialize<OverlayConfig>(ov.ToJsonString()) ?? new OverlayConfig();
                }
            }
        }
        catch
        {
        }
        return new OverlayConfig();
    }

    private static void SaveOverlayConfig(OverlayConfig cfg)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.InstallRoot);
            JsonObject? root = null;
            if (File.Exists(AppPaths.ConfigFile))
            {
                root = JsonNode.Parse(File.ReadAllText(AppPaths.ConfigFile)) as JsonObject;
            }
            root ??= new JsonObject();
            root["overlay"] = JsonSerializer.SerializeToNode(cfg);
            File.WriteAllText(AppPaths.ConfigFile, root.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
        }
    }

    private async Task InstallLatestRobloxAsync()
    {
        var ok = false;
        var errorMsg = "";
        try
        {
            var tempExe = Path.Combine(Path.GetTempPath(), "RobloxPlayerInstaller.exe");
            using var res = await Http.GetAsync("https://setup.rbxcdn.com/RobloxPlayerInstaller.exe");
            res.EnsureSuccessStatusCode();
            await using (var fs = new FileStream(tempExe, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                await res.Content.CopyToAsync(fs);
            }
            var proc = Process.Start(new ProcessStartInfo(tempExe) { UseShellExecute = true });
            ok = true;
            if (proc != null)
            {
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await proc.WaitForExitAsync();
                        await FetchAndSendRobloxVersionAsync();
                        await FetchAndSendRobloxVersionsInfoAsync();
                    }
                    catch
                    {
                    }
                });
            }
        }
        catch (Exception ex)
        {
            errorMsg = ex.Message;
        }

        if (IsDisposed || Disposing) return;
        BeginInvoke(() =>
        {
            webView.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new
            {
                type = "robloxInstallResult",
                success = ok,
                error = errorMsg
            }));
        });
    }

    private static void OpenExternalUrl(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
        }
    }

    private static string ReadSavedLanguage()
    {
        try
        {
            if (!File.Exists(AppPaths.ConfigFile)) return "";
            using var document = JsonDocument.Parse(File.ReadAllText(AppPaths.ConfigFile));
            if (document.RootElement.TryGetProperty("language", out var element))
            {
                return element.GetString() ?? "";
            }
        }
        catch (Exception)
        {
        }
        return "";
    }

    private void SendWindowState()
    {
        var core = webView.CoreWebView2;
        if (core == null) return;
        var payload = maximized
            ? "{\"type\":\"windowState\",\"maximized\":true}"
            : "{\"type\":\"windowState\",\"maximized\":false}";
        core.PostWebMessageAsJson(payload);
    }

    private void MaximizeWindow()
    {
        if (maximized) return;
        normalBounds = Bounds;
        maximized = true;
        Region = null;
        Bounds = Screen.FromHandle(Handle).WorkingArea;
        SendWindowState();
    }

    private void RestoreWindow()
    {
        if (!maximized) return;
        maximized = false;
        Bounds = normalBounds;
        Region = cornerRadius > 0 ? CreateRoundedRegion() : null;
        SendWindowState();
    }

    private void BeginDrag()
    {
        if (maximized) return;
        ReleaseCapture();
        SendMessage(Handle, WmNcLButtonDown, (IntPtr)HtCaption, IntPtr.Zero);
    }

    private Region CreateRoundedRegion()
    {
        var bounds = new Rectangle(0, 0, Width, Height);
        var path = new GraphicsPath();
        var diameter = cornerRadius * 2;
        path.AddArc(bounds.X, bounds.Y, diameter, diameter, 180, 90);
        path.AddArc(bounds.Right - diameter, bounds.Y, diameter, diameter, 270, 90);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(bounds.X, bounds.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return new Region(path);
    }

    private void StartNativeLogTimer()
    {
        if (nativeLogTimer != null) return;
        nativeLogTimer = new System.Windows.Forms.Timer { Interval = 1500 };
        nativeLogTimer.Tick += (_, _) => PollAndSendNativeLogs(false);
        nativeLogTimer.Start();
    }

    private void PollAndSendNativeLogs(bool forceOuttop)
    {
        try
        {
            var lines = memoryService.DrainLogs(48);
            var outtopText = "";
            var outtopChanged = false;
            var outtopPath = Path.Combine(AppPaths.InstallRoot, "outtop");
            if (File.Exists(outtopPath))
            {
                var wt = File.GetLastWriteTimeUtc(outtopPath);
                if (forceOuttop || wt != lastOuttopWriteUtc)
                {
                    lastOuttopWriteUtc = wt;
                    outtopChanged = true;
                    outtopText = File.ReadAllText(outtopPath);
                }
            }
            if (lines.Count > 0 || outtopChanged)
            {
                PostWebJson(new
                {
                    type = "nativeLogs",
                    lines,
                    outtop = outtopChanged ? outtopText : null
                });
            }
        }
        catch
        {
        }
    }

    private void SendEditorFilesSnapshot()
    {
        try
        {
            var fflagsDir = Path.Combine(AppPaths.InstallRoot, "FFlags");
            var presetsDir = Path.Combine(AppPaths.InstallRoot, "Presets");
            var autoExecDir = Path.Combine(AppPaths.InstallRoot, "AutoExec");
            if (Directory.Exists(autoExecDir))
            {
                try { Directory.Delete(autoExecDir, true); } catch { }
            }
            Directory.CreateDirectory(fflagsDir);
            Directory.CreateDirectory(presetsDir);

            var legacyPath = Path.Combine(fflagsDir, "ClientAppSettings.json");
            var defaultPath = Path.Combine(fflagsDir, "FFlag-1.json");
            if (File.Exists(legacyPath) && !File.Exists(defaultPath))
            {
                try { File.Move(legacyPath, defaultPath); } catch { }
            }
            var fflags = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var file in Directory.GetFiles(fflagsDir, "*.json", SearchOption.TopDirectoryOnly))
            {
                var name = Path.GetFileName(file);
                if (string.Equals(name, "ClientAppSettings.json", StringComparison.OrdinalIgnoreCase)) continue;
                try { fflags[name] = File.ReadAllText(file); } catch { }
            }
            if (fflags.Count == 0)
            {
                const string emptyJson = "{\n}";
                try { File.WriteAllText(defaultPath, emptyJson); } catch { }
                fflags["FFlag-1.json"] = emptyJson;
            }

            var presets = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var file in Directory.GetFiles(presetsDir, "*.json", SearchOption.TopDirectoryOnly))
            {
                var name = Path.GetFileName(file);
                if (string.Equals(name, "FPS_Unlocker.json", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(name, "Low_Latency.json", StringComparison.OrdinalIgnoreCase))
                {
                    try { File.Delete(file); } catch { }
                    continue;
                }
                try { presets[name] = File.ReadAllText(file); } catch { }
            }

            PostWebJson(new
            {
                type = "editorFilesDisk",
                files = new { FFlags = fflags, Presets = presets }
            });
        }
        catch
        {
        }
    }

    private static void SaveEditorFilesToDisk(JsonElement filesEl)
    {
        try
        {
            foreach (var folderName in new[] { "FFlags", "Presets" })
            {
                var folderPath = Path.Combine(AppPaths.InstallRoot, folderName);
                Directory.CreateDirectory(folderPath);
                if (!filesEl.TryGetProperty(folderName, out var folderObj) || folderObj.ValueKind != JsonValueKind.Object)
                {
                    continue;
                }
                var keep = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var prop in folderObj.EnumerateObject())
                {
                    var safeName = Path.GetFileName(prop.Name);
                    if (string.IsNullOrWhiteSpace(safeName) || !safeName.EndsWith(".json", StringComparison.OrdinalIgnoreCase)) continue;
                    keep.Add(safeName);
                    var content = prop.Value.ValueKind == JsonValueKind.String ? (prop.Value.GetString() ?? "{}") : prop.Value.GetRawText();
                    try { File.WriteAllText(Path.Combine(folderPath, safeName), content); } catch { }
                }
                foreach (var existing in Directory.GetFiles(folderPath, "*.json", SearchOption.TopDirectoryOnly))
                {
                    if (!keep.Contains(Path.GetFileName(existing)))
                    {
                        try { File.Delete(existing); } catch { }
                    }
                }
            }
        }
        catch
        {
        }
    }

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
}

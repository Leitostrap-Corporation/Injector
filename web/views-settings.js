window.mountSettingsView = function (root) {
  let activeSub = "roblox";
  let searchQuery = "";

  const subtabs = [
    { id: "roblox", label: "Roblox", icon: window.ICONS.roblox, color: "#335fff" },
    { id: "client", label: "Client", icon: window.ICONS.desktop, color: "#5e5ce6" },
    { id: "appearance", label: "Appearance", icon: window.ICONS.paintBrush, color: "#bf5af2" },
    { id: "window", label: "Window", icon: window.ICONS.window, color: "#5ac8fa" },
    { id: "behavior", label: "Behavior", icon: window.ICONS.adjustments, color: "#64d2ff" }
  ];

  root.innerHTML = "";
  const sidebar = window.APP.mountSidebar({
    container: root,
    title: "Settings",
    sectionIcon: window.ICONS.cog,
    storageKey: "leito_settings_sidebar_collapsed",
    items: subtabs,
    activeId: activeSub,
    searchPlaceholder: "Search...",
    onSearch: (q) => {
      searchQuery = q.trim().toLowerCase();
      renderBody();
    },
    onSelect: (id) => {
      activeSub = id;
      renderBody();
    }
  });

  const body = document.createElement("div");
  body.className = "section-body";
  root.appendChild(body);
  window.APP.attachSmoothScroll(body);

  function rowSwitch(key, label, desc, icon, color, onChange) {
    const val = window.APP.get(key);
    return `
      <div class="item-row is-clickable" data-sw-key="${key}">
        <div class="item-icon" style="--icon-color:${color}">${icon}</div>
        <div class="item-info">
          <div class="item-label">${label}</div>
          ${desc ? `<div class="item-desc">${desc}</div>` : ""}
        </div>
        <div class="item-ctrl">
          <button type="button" class="switch${val ? " is-on" : ""}" data-key="${key}" aria-pressed="${val}"></button>
        </div>
      </div>`;
  }

  function rowRange(key, label, desc, icon, color, min, max, step, unit = "") {
    const val = window.APP.get(key);
    return `
      <div class="item-row">
        <div class="item-icon" style="--icon-color:${color}">${icon}</div>
        <div class="item-info">
          <div class="item-label">${label}</div>
          ${desc ? `<div class="item-desc">${desc}</div>` : ""}
        </div>
        <div class="item-ctrl">
          <div class="srange-wrap">
            <input type="range" class="srange" data-range-key="${key}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${val}">
            <span class="srange-val" id="rv-${key}">${val}${unit}</span>
          </div>
        </div>
      </div>`;
  }

  const selectRegistry = new Map();

  function rowSelect(key, label, desc, icon, color, options) {
    selectRegistry.set(key, options);
    return `
      <div class="item-row">
        <div class="item-icon" style="--icon-color:${color}">${icon}</div>
        <div class="item-info">
          <div class="item-label">${label}</div>
          ${desc ? `<div class="item-desc">${desc}</div>` : ""}
        </div>
        <div class="item-ctrl">
          <div class="cselect-slot" data-sel-key="${key}"></div>
        </div>
      </div>`;
  }

  function rowSeg(key, label, desc, icon, color, options) {
    const val = window.APP.get(key);
    return `
      <div class="item-row">
        <div class="item-icon" style="--icon-color:${color}">${icon}</div>
        <div class="item-info">
          <div class="item-label">${label}</div>
          ${desc ? `<div class="item-desc">${desc}</div>` : ""}
        </div>
        <div class="item-ctrl">
          <div class="seg-group" data-seg-key="${key}" style="flex-wrap:wrap;justify-content:flex-end;">
            ${options.map((o) => `<button type="button" class="seg-btn${String(val) === String(o.value) ? " is-on" : ""}" data-seg-val="${o.value}">${o.label}</button>`).join("")}
          </div>
        </div>
      </div>`;
  }

  function section(title, content) {
    return `
      <div class="custom-section">
        <div class="custom-section-title">${title}</div>
        <div class="custom-section-body">${content}</div>
      </div>`;
  }

  function getTargetVersionLabel() {
    const verChan = window.APP.get("setting_versionChannel") || "supported";
    const customHash = window.APP.get("setting_customVersionHash") || "";
    const info = window.APP.robloxVersionsInfo || { latestVersion: "", installed: [], history: [] };
    const latest = info.latestVersion || window.APP.robloxVersion || "version-latest";
    if (verChan === "latest") return latest;
    if (verChan === "previous") {
      const prev = (info.history || []).find((h) => h.versionId && h.versionId !== latest);
      return prev ? prev.versionId : ((info.history && info.history[1] && info.history[1].fileVersion) || "Previous Build");
    }
    if (verChan === "custom") return customHash || "Custom version hash";
    if (info.installed && info.installed.length > 0) return info.installed[0].versionId;
    return latest && latest !== "Loading..." && latest !== "Unavailable" ? latest : "version-supported";
  }

  function buildRobloxPane() {
    const t = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
    const verChan = window.APP.get("setting_versionChannel") || "supported";
    const targetVer = getTargetVersionLabel();
    const info = window.APP.robloxVersionsInfo || { latestVersion: "", fileVersion: "", installed: [], history: [] };
    const installedList = info.installed || [];
    const hasInstalled = installedList.length > 0;
    const offsetsVer = (window.APP.offsetsData && window.APP.offsetsData.clientVersion) || "";
    const activeVer = targetVer || (hasInstalled ? installedList[0].versionId : "");
    const cleanAct = String(activeVer).toLowerCase();
    const cleanOff = String(offsetsVer).toLowerCase();
    const matchesOffsets = !offsetsVer || !activeVer || cleanAct.includes(cleanOff) || cleanOff.includes(cleanAct);
    const isSupported = matchesOffsets && verChan !== "custom" && verChan !== "previous";
    const badgeText = verChan === "custom" ? t("custom") : verChan === "previous" ? t("previous") : isSupported ? t("supported") : t("unsupported");
    const badgeWarn = !isSupported;
    return `
      ${section("Download", `
        <div class="rbx-banner">
          <div class="rbx-brand">
            <div class="rbx-icon">${window.ICONS.roblox}</div>
            <div class="rbx-meta">
              <div class="rbx-title">Roblox</div>
              <div class="rbx-vendor">Roblox Corporation${info.fileVersion ? ` · v${info.fileVersion}` : ""}${offsetsVer ? ` · Offsets ${offsetsVer}` : ""}</div>
            </div>
          </div>
          <div class="item-ctrl" style="gap:8px;">
            <button type="button" class="btn btn-secondary" id="btnRbxInstallLatest">
              ${window.ICONS.arrowDownTray}
              <span>${t("installLatest")}</span>
            </button>
            <button type="button" class="btn btn-primary" id="btnRbxPrimaryAction">
              ${hasInstalled ? `${window.ICONS.play}<span>${t("launch")}</span>` : `${window.ICONS.arrowDownTray}<span>${t("downloadVersion")}</span>`}
            </button>
          </div>
        </div>
        <div class="rbx-ver-row">
          <button type="button" class="rbx-ver-pill" id="rbxSelectVerBtn" title="Select Roblox version">
            <span>${targetVer}</span>
            ${window.ICONS.chevronDown}
          </button>
          <span class="rbx-badge${badgeWarn ? " is-warn" : ""}">${badgeText}</span>
        </div>
      `)}
      ${section(t("installedVersions"), `
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.arrowPath}</div>
          <div class="item-info">
            <div class="item-label">Local Roblox Installations (${installedList.length})</div>
            <div class="item-desc">Detected builds inside %LocalAppData%\\Roblox\\Versions</div>
          </div>
          <div class="item-ctrl">
            <button type="button" class="btn btn-secondary" id="btnFetchRbx">
              ${window.ICONS.arrowPath}
              <span>Refresh</span>
            </button>
          </div>
        </div>
        ${hasInstalled ? installedList.map((b) => `
          <div class="kv-row">
            <div class="kv-left">
              <div class="kv-rbx-ico">${window.ICONS.roblox}</div>
              <div>
                <div class="kv-label">${b.versionId}</div>
                <div class="kv-sub">${b.fileVersion ? `Build ${b.fileVersion}` : "RobloxPlayerBeta.exe"}</div>
              </div>
            </div>
            <div class="item-ctrl">
              <span class="rbx-badge${b.isLatest ? "" : " is-warn"}">${b.isLatest ? "Latest" : "Installed"}</span>
              <button type="button" class="btn btn-secondary btn-rbx-launch-ver" data-ver-id="${b.versionId}">
                ${window.ICONS.play}
                <span>Launch</span>
              </button>
              <button type="button" class="btn btn-danger btn-rbx-uninst-ver" data-ver-id="${b.versionId}">
                ${window.ICONS.trash}
                <span>Uninstall</span>
              </button>
            </div>
          </div>`).join("") : `
          <div class="item-row">
            <div class="item-info">
              <div class="item-desc">No local RobloxPlayerBeta.exe found in Versions. Click Download Version above to install Roblox.</div>
            </div>
          </div>`}
      `)}
      ${section("UnCap Fps", `
        ${rowSeg("setting_uncapFps", "UnCap Fps", "Choose the FPS limit used when uncapping Roblox", window.ICONS.bolt, "#30d158", [
          { value: "60", label: "60" },
          { value: "120", label: "120" },
          { value: "144", label: "144" },
          { value: "240", label: "240" },
          { value: "500", label: "500" },
          { value: "999", label: "999" },
          { value: "unlimited", label: "unlimited" },
          { value: "custom", label: "custom" }
        ])}
        <div class="item-row" id="uncapCustomRow" style="${window.APP.get("setting_uncapFps") === "custom" ? "" : "display:none;"}">
          <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.bolt}</div>
          <div class="item-info">
            <div class="item-label">Custom FPS limit</div>
            <div class="item-desc">Written to FramerateCap in Roblox GlobalBasicSettings_13.xml, then the file is locked read-only</div>
          </div>
          <div class="item-ctrl">
            <input type="number" class="ui-input" id="uncapCustomInput" min="1" max="100000" step="1" value="${window.APP.get("setting_uncapFpsCustom")}" style="width:120px;">
          </div>
        </div>
      `)}
      ${section("Roblox HWID Spoofer", `
        ${rowSwitch("setting_spooferMac", "Spoof Roblox Network ID", "Randomize Roblox BrowserTrackerId, Analytics gaID & dice tokens", window.ICONS.globe, "#5ac8fa")}
        ${rowSwitch("setting_spooferDriver", "Spoof Roblox Hardware Profile", "Randomize Roblox AppInstallationId, rbx-storage.id & benchmark hash", window.ICONS.cpu, "#bf5af2")}
        ${rowSwitch("setting_spooferCleaner", "Run Smart Cleaner", "Clear Roblox local logs, caches, OTA & storage databases", window.ICONS.trash, "#ff9f0a")}
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.shieldCheck}</div>
          <div class="item-info">
            <div class="item-label">Roblox Identity Spoofer</div>
            <div class="item-desc">Safely closes Roblox and randomizes Roblox-only identifiers &amp; caches</div>
          </div>
          <div class="item-ctrl">
            <button type="button" class="btn btn-primary" id="btnStartSpoof">
              ${window.ICONS.shieldCheck}
              <span>Start Spoof</span>
            </button>
          </div>
        </div>
      `)}`;
  }

  function buildClientPane() {
    const streamTypes = window.APP.getJson("setting_consoleRedirectionTypes", ["info", "warn", "print", "error", "runtime-error"]);
    const streams = [
      { value: "info", label: "Info" },
      { value: "warn", label: "Warn" },
      { value: "print", label: "Print" },
      { value: "error", label: "Error" },
      { value: "runtime-error", label: "Runtime Error" }
    ];
    const t = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
    return `
      ${section(t("applyFFlagsTitle") === "applyFFlagsTitle" ? "Apply FFlags" : t("applyFFlagsTitle"), `
        ${rowSwitch("setting_launchRobloxOnStart", "Launch Roblox on Start", "Start the supported Roblox version when Leitostrap opens", window.ICONS.play, "#5ac8fa")}
        ${rowSwitch("setting_autoAttach", t("autoApply") === "autoApply" ? "Auto Apply" : t("autoApply"), "Automatically apply FFlags into Roblox when it launches", window.ICONS.bolt, "#30d158")}
        ${rowSwitch("setting_autoAttachAllInstances", t("applyAllInstances") === "applyAllInstances" ? "Apply All Instances" : t("applyAllInstances"), "Target every running Roblox client automatically", window.ICONS.squares, "#64d2ff")}
        ${rowSwitch("setting_autoAttachSequential", t("sequentialApply") === "sequentialApply" ? "Sequential Apply" : t("sequentialApply"), "Apply FFlags to clients one after another instead of all at once", window.ICONS.arrowPath, "#64d2ff")}
        ${rowSwitch("setting_skipVersionCheck", "Skip Version Check", "Skip the Roblox version check when applying", window.ICONS.shieldCheck, "#ff9f0a")}
        ${rowRange("setting_attachTimeout", t("applyTimeout") === "applyTimeout" ? "Apply Timeout" : t("applyTimeout"), "How long Leitostrap waits before cancelling (seconds)", window.ICONS.clock, "#ffcc00", 10, 60, 1, "s")}
      `)}
      ${section("Console", `
        ${rowSwitch("setting_consoleRedirection", "Console Redirection", "Capture client console output into the Output panel", window.ICONS.terminal, "#30d158")}
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.adjustments}</div>
          <div class="item-info">
            <div class="item-label">Redirected Streams</div>
            <div class="item-desc">Choose which console streams are redirected</div>
          </div>
          <div class="item-ctrl" style="flex-wrap:wrap;justify-content:flex-end;max-width:300px;">
            ${streams.map((st) => `
              <button type="button" class="seg-btn${streamTypes.includes(st.value) ? " is-on" : ""}" data-stream="${st.value}">${st.label}</button>`).join("")}
          </div>
        </div>
        ${rowSelect("setting_consoleClearOn", "Clear Output When", "Automatically clear logs on client event", window.ICONS.trash, "#ff453a", [
          { value: "instance-close", label: "Client closes" },
          { value: "leave-game", label: "Leave game" },
          { value: "never", label: "Never" }
        ])}
      `)}
      ${section(window.I18N ? window.I18N.t("discordRpcTitle") : "Discord Rich Presence", `
        ${rowSwitch("setting_discordRpc", window.I18N ? window.I18N.t("rpcEnableLabel") : "Enable Discord Rich Presence", window.I18N ? window.I18N.t("rpcEnableDesc") : "Show current section, FFlags, or active Roblox game in Discord", window.ICONS.discord, "#5865f2")}
        ${rowSwitch("setting_discordRpcShowGame", window.I18N ? window.I18N.t("rpcGameLabel") : "Show Roblox game in status", window.I18N ? window.I18N.t("rpcGameDesc") : "Switch Rich Presence to active Roblox game and thumbnail", window.ICONS.roblox, "#30d158")}
        ${rowSwitch("setting_discordRpcShowFFlags", window.I18N ? window.I18N.t("rpcFlagsLabel") : "Show FFlags Imported count", window.I18N ? window.I18N.t("rpcFlagsDesc") : "Display active FFlag count and Roblox build version", window.ICONS.flag, "#5ac8fa")}
        ${rowSwitch("setting_discordRpcShowTime", window.I18N ? window.I18N.t("rpcTimeLabel") : "Show elapsed session timer", window.I18N ? window.I18N.t("rpcTimeDesc") : "Display session elapsed time on Discord profile", window.ICONS.clock, "#ff9f0a")}
      `)}`;
  }

  function buildAppearancePane() {
    const activeTheme = window.APP.get("setting_theme");
    const staticThemes = window.APP.THEMES.filter((t) => !t.animated);
    const animatedThemes = window.APP.THEMES.filter((t) => t.animated);
    const fonts = ["Geist", "Segoe UI Variable", "Segoe UI", "Inter", "Nunito", "Outfit", "Helvetica", "Verdana"];
    const bgFileLabel = localStorage.getItem("leito_bg_filename") || "None uploaded";
    return `
      ${section("Theme", `
        <div class="theme-subtitle"><span>Static</span><span>${staticThemes.length}</span></div>
        <div class="theme-strip" id="staticThemeStrip">
          ${staticThemes.map((th) => `
            <button type="button" class="theme-chip${activeTheme === th.id ? " is-on" : ""}" data-theme-id="${th.id}">
              <div class="theme-swatch theme-swatch-static" style="background:rgb(${th.vars["--bg-rgb"]});">
                <div class="tmini-side" style="background:rgb(${th.vars["--bg2-rgb"]});border-right:1px solid ${th.vars["--border"]};">
                  <span class="tmini-pill" style="background:${th.vars["--accent"]};"></span>
                  <span class="tmini-bar" style="background:${th.vars["--fg3"]};"></span>
                </div>
                <div class="tmini-main">
                  <span class="tmini-card" style="background:rgb(${th.vars["--surface-rgb"]});border:1px solid ${th.vars["--border"]};">
                    <span class="tmini-line" style="background:${th.vars["--fg"]};"></span>
                    <span class="tmini-line is-short" style="background:${th.vars["--accent"]};"></span>
                  </span>
                </div>
              </div>
              <span class="theme-name">${th.label}</span>
            </button>`).join("")}
        </div>
        <div class="theme-divider"></div>
        <div class="theme-subtitle"><span>Animated</span><span>${animatedThemes.length}</span></div>
        <div class="theme-strip" id="animatedThemeStrip">
          ${animatedThemes.map((th) => `
            <button type="button" class="theme-chip${activeTheme === th.id ? " is-on" : ""}" data-theme-id="${th.id}">
              <div class="theme-swatch theme-swatch-anim" style="background:rgb(${th.vars["--bg-rgb"]});">
                <canvas class="theme-preview-canvas" data-preview-theme="${th.id}"></canvas>
              </div>
              <span class="theme-name">${th.label}</span>
            </button>`).join("")}
        </div>
        <div class="theme-divider"></div>
        ${rowSelect("setting_appFont", "App Font", "Font used throughout the entire application", window.ICONS.doc, "#5ac8fa", fonts.map((f) => ({ value: f, label: f })))}
        ${rowSwitch("setting_colorfulIcons", "Colorful Icons", "Give sidebar and settings icons vibrant colours", window.ICONS.sparkles, "#bf5af2")}
        ${rowRange("setting_colorfulIconHue", "Icon Color Shift", "Shift the colorful icon palette", window.ICONS.swatch, "#ff9f0a", 0, 360, 5, "°")}
      `)}
      ${section("Interface & Titlebar", `
        ${rowSwitch("setting_uiGridEnabled", "Interface Grid", "Show a subtle grid overlay across the entire app", window.ICONS.squares, "#5ac8fa")}
        ${rowRange("setting_uiGridOpacity", "Grid Opacity", "Adjust the visibility of the interface grid", window.ICONS.eye, "#64d2ff", 0.1, 1, 0.05, "")}
        ${rowSwitch("setting_macosButtons", "macOS Button Layout", "Place window caption controls on the left side", window.ICONS.window, "#ff9f0a")}
        ${rowSwitch("setting_titlebarLogo", "Title Bar Logo", "Show Leitostrap icon in the title bar", window.ICONS.photo, "#30d158")}
        ${rowSwitch("setting_titlebarText", "Show 'Leitostrap' Text", "Display the Leitostrap wordmark in the title bar", window.ICONS.doc, "#5ac8fa")}
        ${rowSwitch("setting_titlebarVersion", "App Version in Title Bar", "Display V8.0.1 badge next to the title", window.ICONS.info, "#bf5af2")}
        ${rowRange("setting_windowCornerRadius", "Window Corner Radius", "Roundness of the application window", window.ICONS.window, "#5ac8fa", 0, 24, 1, "px")}
      `)}
      ${section("Background", `
        ${rowSeg("setting_activeBg", "Background Image", "Use an uploaded PNG/GIF or image URL behind the app", window.ICONS.photo, "#bf5af2", [
          { value: "none", label: "None" },
          { value: "upload", label: "Upload" },
          { value: "url", label: "URL" }
        ])}
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.photo}</div>
          <div class="item-info">
            <div class="item-label">Upload PNG or GIF</div>
            <div class="item-desc" id="bgFileLabel">${bgFileLabel}</div>
          </div>
          <div class="item-ctrl">
            <input type="file" id="bgFileInput" accept="image/png,image/gif,image/webp,image/jpeg" hidden>
            <button type="button" class="btn btn-secondary" id="bgUploadBtn">Choose File</button>
            <button type="button" class="btn btn-danger" id="bgClearBtn">Clear</button>
          </div>
        </div>
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.link}</div>
          <div class="item-info">
            <div class="item-label">Custom Background URL</div>
            <div class="item-desc">Image or GIF URL when Background Image is set to URL</div>
          </div>
          <div class="item-ctrl">
            <input type="text" class="ui-input" id="bgUrlInput" placeholder="https://..." value="${window.APP.get("setting_bgUrl")}" style="width:170px;">
          </div>
        </div>
        ${rowRange("setting_editorBgOpacity", "Background Opacity", "Opacity of the background image", window.ICONS.eye, "#64d2ff", 0.05, 1, 0.05, "")}
        ${rowRange("setting_bgBlur", "Background Blur", "Blur radius applied to background image", window.ICONS.sparkles, "#bf5af2", 0, 24, 1, "px")}
        ${rowRange("setting_bgSaturation", "Background Saturation", "Color intensity of the background image", window.ICONS.swatch, "#ff9f0a", 0, 200, 5, "%")}
        ${rowSwitch("setting_logoWatermark", "Logo Watermark", "A faint tiled Leitostrap logo behind the app", window.ICONS.flag, "#8c8c8c")}
        ${rowRange("setting_watermarkOpacity", "Watermark Opacity", "Visibility of the watermark", window.ICONS.eye, "#8c8c8c", 0.02, 0.25, 0.01, "")}
        ${rowRange("setting_windowOpacity", "Window Opacity", "Adjust surface translucency", window.ICONS.window, "#5ac8fa", 60, 100, 1, "%")}
      `)}
      ${section("Animations & Sound", `
        ${rowSwitch("setting_animationsEnabled", "Enable Animations", "Smooth transitions across views, sidebars, and cards", window.ICONS.sparkles, "#5ac8fa")}
        ${rowSeg("setting_animationSpeed", "Animation Speed", "Adjust global transition duration", window.ICONS.clock, "#30d158", [
          { value: "slow", label: "Slow" },
          { value: "normal", label: "Normal" },
          { value: "fast", label: "Fast" }
        ])}
        ${rowSwitch("setting_buttonSound", "Button Sound", "Play subtle audio feedback on UI clicks", window.ICONS.speakerWave, "#ff9f0a")}
      `)}
      ${section("Navigation & Explorer", `
        ${rowSeg("setting_navLabelMode", "Top Bar Style", "Choose how tabs are displayed in the navigation bar", window.ICONS.squares, "#5ac8fa", [
          { value: "icon-only", label: "Icon only" },
          { value: "always", label: "Icon + Label" }
        ])}
        ${rowSelect("setting_startupTab", "Startup Tab", "Choose which tab opens when Leitostrap starts", window.ICONS.home, "#30d158", [
          { value: "home", label: "Home" },
          { value: "fflag-editor", label: "FFlag Editor" },
          { value: "fflag-hub", label: "FFlag Hub" },
          { value: "mods", label: "Mods" },
          { value: "settings", label: "Settings" }
        ])}
        ${rowSeg("setting_explorerSide", "Explorer Side", "Which side the file explorer panel sits on", window.ICONS.folder, "#ff9f0a", [
          { value: "left", label: "Left" },
          { value: "right", label: "Right" }
        ])}
      `)}
      ${section("Custom CSS", `
        ${rowSwitch("setting_customCssEnabled", "Enable Custom CSS", "Restyle Leitostrap with your own CSS live", window.ICONS.code, "#bf5af2")}
        <textarea class="custom-css-area" id="customCssInput" placeholder="body { }">${window.APP.get("setting_customCssText")}</textarea>
      `)}
      ${section("Saved Themes", `
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.swatch}</div>
          <div class="item-info">
            <div class="item-label">Configuration Backup</div>
            <div class="item-desc">Export, import, or reset your appearance settings</div>
          </div>
          <div class="item-ctrl">
            <button type="button" class="btn btn-secondary" id="expThemeBtn">Export</button>
            <button type="button" class="btn btn-danger" id="rstThemeBtn">Reset</button>
          </div>
        </div>
      `)}`;
  }

  function buildWindowPane() {
    return `
      ${section("Window", `
        ${rowSwitch("setting_alwaysOnTop", "Always on Top", "Keep Leitostrap above all other windows", window.ICONS.window, "#5ac8fa")}
        ${rowSwitch("setting_capturePrivacy", "Capture Privacy", "Prevent screen capture and recording of the window", window.ICONS.eye, "#bf5af2")}
        ${rowSwitch("setting_saveWindowSize", "Save Window Size", "Remember window dimensions and restore them on next launch", window.ICONS.squares, "#30d158")}
        ${rowSwitch("setting_windowResizing", "Window Resizing", "Allow window resizing", window.ICONS.adjustments, "#ff9f0a")}
        ${rowSwitch("setting_systemTrayOnClose", "System Tray on Close", "Hide to system tray instead of closing", window.ICONS.bell, "#64d2ff")}
      `)}
      ${section("Startup", `
        ${rowSwitch("setting_startOnBoot", "Start on Boot", "Launch Leitostrap automatically when Windows starts", window.ICONS.bolt, "#30d158")}
      `)}`;
  }

  function buildBehaviorPane() {
    const pos = window.APP.get("setting_toastPosition");
    const positions = [
      { id: "top-left", label: "Top Left", cls: "tl" },
      { id: "top-right", label: "Top Right", cls: "tr" },
      { id: "bottom-left", label: "Bottom Left", cls: "bl" },
      { id: "bottom-right", label: "Bottom Right", cls: "br" }
    ];
    return `
      ${section(window.I18N ? window.I18N.t("languageLabel") : "Language", `
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.globe}</div>
          <div class="item-info">
            <div class="item-label">${window.I18N ? window.I18N.t("languageLabel") : "Language"}</div>
            <div class="item-desc">${window.I18N ? window.I18N.t("languageDesc") : "Change application and Discord Rich Presence language"}</div>
          </div>
          <div class="item-ctrl">
            <div class="cselect-slot" id="behLangSelectSlot"></div>
          </div>
        </div>
      `)}
      ${section("Application", `
        ${rowSwitch("setting_streamerMode", "Streamer Mode", "Blur usernames, IDs, and keys until hovered", window.ICONS.eye, "#bf5af2")}
        ${rowSwitch("setting_streamerModeAutoDetect", "Auto-Enable While Recording", "Turn Streamer Mode on automatically when capture software runs", window.ICONS.desktop, "#5ac8fa")}
        ${rowSwitch("setting_autoSave", "Auto Save", "Automatically save files while typing", window.ICONS.doc, "#30d158")}
        ${rowSwitch("setting_confirmTabClose", "Confirm on Close", "Ask before closing a modified tab", window.ICONS.info, "#ff9f0a")}
        ${rowSwitch("setting_saveTabs", "Save Tabs on Exit", "Restore open tabs when you reopen Leitostrap", window.ICONS.bookmark, "#64d2ff")}
        ${rowSwitch("setting_restoreScroll", "Restore Scroll Position", "Remember scroll position when switching tabs", window.ICONS.chevronDown, "#30d158")}
        ${rowSwitch("setting_confirmClear", "Confirm Clear", "Ask before clearing editor content", window.ICONS.trash, "#ff453a")}
        ${rowSwitch("setting_confirmFileDelete", "Confirm File Delete", "Ask before permanently deleting a file", window.ICONS.trash, "#ff453a")}
      `)}
      ${section("Notifications", `
        ${rowSwitch("setting_notifications", "Toast Notifications", "Show success, info, and error notifications", window.ICONS.bell, "#5ac8fa")}
        ${rowSelect("setting_osNotifications", "Windows Notifications", "Show notifications in the Windows notification centre", window.ICONS.desktop, "#64d2ff", [
          { value: "off", label: "Off" },
          { value: "behind", label: "Only when behind" },
          { value: "always", label: "Always" }
        ])}
        ${rowRange("setting_toastDuration", "Notification Duration", "How long notifications stay visible (seconds)", window.ICONS.clock, "#30d158", 1.5, 8, 0.5, "s")}
        ${rowSwitch("setting_notificationSound", "Notification Sound", "Play a sound when a notification appears", window.ICONS.speakerWave, "#ff9f0a")}
        ${rowRange("setting_notificationVolume", "Notification Volume", "How loud notification sounds are", window.ICONS.speakerWave, "#ff9f0a", 0, 100, 5, "%")}
        <div class="item-row" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;align-items:center;gap:13px;">
            <div class="item-icon" style="--icon-color:#bf5af2">${window.ICONS.squares}</div>
            <div class="item-info">
              <div class="item-label">Notification Position</div>
              <div class="item-desc">Choose where toast notifications appear</div>
            </div>
          </div>
          <div class="pos-grid">
            ${positions.map((p) => `
              <button type="button" class="pos-card${pos === p.id ? " is-on" : ""}" data-toast-pos="${p.id}">
                <div class="pos-preview"><span class="pos-dot ${p.cls}"></span></div>
                <span class="pos-label">${p.label}</span>
              </button>`).join("")}
          </div>
        </div>
      `)}
      ${section("Help", `
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.info}</div>
          <div class="item-info">
            <div class="item-label">Welcome Tour</div>
            <div class="item-desc">Walk through every section and feature of Leitostrap</div>
          </div>
          <div class="item-ctrl">
            <button type="button" class="btn btn-secondary" id="btnReplayTour">Replay Tour</button>
          </div>
        </div>
      `)}
      ${section("Data & cache", `
        ${rowSwitch("setting_uninstallRealFilesOnClose", "Uninstall Files on Close", "Delete app files on exit so the next launch re-downloads them", window.ICONS.trash, "#ff9f0a")}
        <div class="item-row">
          <div class="item-icon" style="--icon-color:#ff453a">${window.ICONS.arrowPath}</div>
          <div class="item-info">
            <div class="item-label">Reset & Clear Data</div>
            <div class="item-desc">Resets all settings to defaults and clears local storage</div>
          </div>
          <div class="item-ctrl">
            <button type="button" class="btn btn-danger" id="btnResetAll">Reset</button>
          </div>
        </div>
      `)}`;
  }

  const BUILDERS = {
    roblox: { title: "Roblox", fn: buildRobloxPane },
    client: { title: "Client", fn: buildClientPane },
    appearance: { title: "Appearance", fn: buildAppearancePane },
    window: { title: "Window", fn: buildWindowPane },
    behavior: { title: "Behavior", fn: buildBehaviorPane }
  };

  function resolveUncapFpsValue(val) {
    const chosen = String(val || window.APP.get("setting_uncapFps") || "60");
    if (chosen !== "custom") return chosen;
    const inp = body.querySelector("#uncapCustomInput");
    const raw = Number((inp && inp.value) || window.APP.get("setting_uncapFpsCustom") || 0);
    return String(Number.isFinite(raw) && raw > 0 ? Math.min(100000, Math.round(raw)) : 360);
  }

  function pushUncapFps(val) {
    window.APP.set("setting_uncapFpsApplied", true);
    window.APP.sendHost({ type: "setUncapFps", value: resolveUncapFpsValue(val) });
  }

  function bindHandlers() {
    body.querySelectorAll(".item-row[data-sw-key]").forEach((row) => {
      row.addEventListener("click", () => {
        const key = row.dataset.swKey;
        const next = !window.APP.get(key);
        window.APP.set(key, next);
        const sw = row.querySelector(".switch");
        if (sw) sw.classList.toggle("is-on", next);
        if (key === "setting_alwaysOnTop") {
          window.APP.sendHost({ type: "setAlwaysOnTop", value: next });
        }
        if (key === "setting_systemTrayOnClose") {
          window.APP.sendHost({ type: "setMinimizeToTray", value: next });
        }
        if (key.startsWith("setting_discordRpc")) {
          window.APP.syncRpcToHost();
        }
      });
    });

    body.querySelectorAll("input[data-range-key]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const key = inp.dataset.rangeKey;
        const unit = inp.dataset.unit || "";
        const val = Number(inp.value);
        window.APP.set(key, val);
        const lbl = body.querySelector(`#rv-${CSS.escape(key)}`);
        if (lbl) lbl.textContent = `${val}${unit}`;
        if (key === "setting_windowCornerRadius") {
          window.APP.sendHost({ type: "setCornerRadius", value: val });
        }
      });
    });

    body.querySelectorAll(".cselect-slot[data-sel-key]").forEach((slot) => {
      const key = slot.dataset.selKey;
      const opts = selectRegistry.get(key) || [];
      const cs = window.APP.createCustomSelect({
        options: opts,
        value: window.APP.get(key),
        width: "152px",
        onChange: (val) => window.APP.set(key, val)
      });
      slot.replaceWith(cs);
    });

    body.querySelectorAll(".seg-group[data-seg-key]").forEach((grp) => {
      const key = grp.dataset.segKey;
      grp.querySelectorAll(".seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.dataset.segVal;
          window.APP.set(key, val);
          grp.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-on", b === btn));
          if (window.SOUNDS) window.SOUNDS.play("click");
          if (key === "setting_uncapFps") {
            const customRow = body.querySelector("#uncapCustomRow");
            if (customRow) customRow.style.display = val === "custom" ? "" : "none";
            pushUncapFps(val);
          }
        });
      });
    });

    body.querySelectorAll(".theme-strip").forEach((strip) => {
      window.APP.attachHorizontalSmoothScroll(strip);
    });

    body.querySelectorAll(".theme-chip[data-theme-id]").forEach((chip) => {
      chip.addEventListener("click", () => {
        window.APP.set("setting_theme", chip.dataset.themeId);
        body.querySelectorAll(".theme-chip").forEach((c) => c.classList.toggle("is-on", c === chip));
        if (window.SOUNDS) window.SOUNDS.play("click");
      });
    });

    body.querySelectorAll("[data-stream]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stream = btn.dataset.stream;
        let list = window.APP.getJson("setting_consoleRedirectionTypes", ["info", "warn", "print", "error", "runtime-error"]);
        if (list.includes(stream)) list = list.filter((x) => x !== stream);
        else list.push(stream);
        window.APP.setJson("setting_consoleRedirectionTypes", list);
        btn.classList.toggle("is-on", list.includes(stream));
      });
    });

    body.querySelectorAll(".pos-card[data-toast-pos]").forEach((card) => {
      card.addEventListener("click", () => {
        const pos = card.dataset.toastPos;
        window.APP.set("setting_toastPosition", pos);
        body.querySelectorAll(".pos-card").forEach((c) => c.classList.toggle("is-on", c === card));
        window.APP.toast("Position Updated", "Notifications will appear here", "info");
      });
    });

    const uncapInp = body.querySelector("#uncapCustomInput");
    if (uncapInp) {
      uncapInp.addEventListener("change", () => {
        const raw = Number(uncapInp.value);
        const n = Number.isFinite(raw) && raw > 0 ? Math.min(100000, Math.round(raw)) : 0;
        if (!n) {
          uncapInp.value = String(window.APP.get("setting_uncapFpsCustom") || 360);
          return;
        }
        uncapInp.value = String(n);
        window.APP.set("setting_uncapFpsCustom", String(n));
        if (window.APP.get("setting_uncapFps") === "custom") pushUncapFps("custom");
      });
    }

    const bgUrlInp = body.querySelector("#bgUrlInput");
    if (bgUrlInp) {
      bgUrlInp.addEventListener("change", () => {
        const val = bgUrlInp.value.trim();
        window.APP.set("setting_bgUrl", val);
        if (val) window.APP.set("setting_activeBg", "url");
        renderBody();
      });
    }

    const bgFileInput = body.querySelector("#bgFileInput");
    const bgUploadBtn = body.querySelector("#bgUploadBtn");
    const bgClearBtn = body.querySelector("#bgClearBtn");
    if (bgUploadBtn && bgFileInput) {
      bgUploadBtn.addEventListener("click", () => bgFileInput.click());
      bgFileInput.addEventListener("change", async () => {
        const file = bgFileInput.files && bgFileInput.files[0];
        if (!file) return;
        const ok = await window.APP.saveCustomBgFile(file);
        if (ok) {
          window.APP.toast("Background Updated", `Applied ${file.name}`, "success");
          renderBody();
        }
      });
    }
    if (bgClearBtn) {
      bgClearBtn.addEventListener("click", async () => {
        await window.APP.clearCustomBgFile();
        window.APP.toast("Background Cleared", "Custom image removed", "info");
        renderBody();
      });
    }

    const cssInp = body.querySelector("#customCssInput");
    if (cssInp) {
      cssInp.addEventListener("input", () => window.APP.set("setting_customCssText", cssInp.value));
    }

    const btnSelectVer = body.querySelector("#rbxSelectVerBtn");
    if (btnSelectVer) {
      btnSelectVer.addEventListener("click", () => {
        const curChan = window.APP.get("setting_versionChannel") || "supported";
        const curCustom = window.APP.get("setting_customVersionHash") || "";
        const info = window.APP.robloxVersionsInfo || { latestVersion: "", fileVersion: "", installed: [], history: [] };
        const latestVer = info.latestVersion || window.APP.robloxVersion || "version-latest";
        const hist = info.history || [];
        const installed = info.installed || [];
        window.APP.openModal({
          title: "Select Roblox Version",
          subtitle: "Choose an installed build, deployment version, or enter a custom hash",
          bodyHtml: `
            <div class="ver-modal-list">
              <button type="button" class="ver-choice${curChan === "supported" ? " is-on" : ""}" data-ver-ch="supported">
                <div>
                  <div style="font-weight:600;font-size:13px;">Supported Build</div>
                  <div class="ver-choice-hash">${latestVer}${info.fileVersion ? ` · ${info.fileVersion}` : ""}</div>
                </div>
                <span class="rbx-badge">Recommended</span>
              </button>
              <button type="button" class="ver-choice${curChan === "latest" ? " is-on" : ""}" data-ver-ch="latest">
                <div>
                  <div style="font-weight:600;font-size:13px;">Latest Roblox</div>
                  <div class="ver-choice-hash">${latestVer}</div>
                </div>
              </button>
              ${installed.map((b) => `
                <button type="button" class="ver-choice${curCustom === b.versionId && curChan === "custom" ? " is-on" : ""}" data-pick-installed="${b.versionId}">
                  <div>
                    <div style="font-weight:600;font-size:13px;">${b.versionId}</div>
                    <div class="ver-choice-hash">Installed · ${b.fileVersion || "RobloxPlayerBeta.exe"}</div>
                  </div>
                  <span class="rbx-badge">Local</span>
                </button>`).join("")}
              ${hist.slice(0, 6).map((h) => `
                <div class="ver-choice" style="cursor:default;">
                  <div>
                    <div style="font-weight:600;font-size:12.5px;">Build ${h.fileVersion}</div>
                    <div class="ver-choice-hash">${h.date}${h.versionId ? ` · ${h.versionId}` : ""}</div>
                  </div>
                  <span class="rbx-badge is-warn">History</span>
                </div>`).join("")}
              <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
                <label style="font-size:11.5px;color:var(--fg3);">Custom Version Hash (version-...)</label>
                <div style="display:flex;gap:8px;">
                  <input type="text" class="ui-input" id="modalCustomHash" placeholder="version-..." value="${curCustom}" style="flex:1;">
                  <button type="button" class="btn btn-primary" id="modalApplyCustomHash">${window.ICONS.check}<span>Use Custom</span></button>
                </div>
              </div>
            </div>`,
          onMount(m) {
            const shell = m.querySelector(".modal-shell");
            if (shell) shell.classList.add("is-wide");
            m.querySelectorAll(".ver-choice[data-ver-ch]").forEach((chBtn) => {
              chBtn.addEventListener("click", () => {
                window.APP.set("setting_versionChannel", chBtn.dataset.verCh);
                window.APP.closeModal();
                renderBody();
                if (window.SOUNDS) window.SOUNDS.play("click");
              });
            });
            m.querySelectorAll(".ver-choice[data-pick-installed]").forEach((bBtn) => {
              bBtn.addEventListener("click", () => {
                window.APP.set("setting_customVersionHash", bBtn.dataset.pickInstalled);
                window.APP.set("setting_versionChannel", "custom");
                window.APP.closeModal();
                renderBody();
                if (window.SOUNDS) window.SOUNDS.play("click");
              });
            });
            const applyBtn = m.querySelector("#modalApplyCustomHash");
            const hashInpModal = m.querySelector("#modalCustomHash");
            if (applyBtn && hashInpModal) {
              applyBtn.addEventListener("click", () => {
                const raw = hashInpModal.value.trim();
                if (!raw) {
                  window.APP.toast("Invalid Hash", "Enter a version hash first", "warning");
                  return;
                }
                const normalized = raw.startsWith("version-") ? raw : `version-${raw}`;
                window.APP.set("setting_customVersionHash", normalized);
                window.APP.set("setting_versionChannel", "custom");
                window.APP.closeModal();
                renderBody();
              });
            }
          }
        });
      });
    }

    function launchVersion(verId) {
      const json = JSON.stringify(window.APP.collectMergedFFlagsObject(), null, 2);
      window.APP.sendHost({ type: "launchRoblox", versionId: verId || "", fflags: json });
      window.APP.toast("Launching Roblox", `Starting ${verId || getTargetVersionLabel()}...`, "info");
    }

    const langSlot = body.querySelector("#behLangSelectSlot");
    if (langSlot) {
      const langOpts = (window.LEITO_LANGUAGES || [
        { code: "us", name: "English" },
        { code: "es", name: "Español" },
        { code: "br", name: "Português" },
        { code: "fr", name: "Français" },
        { code: "de", name: "Deutsch" },
        { code: "ru", name: "Русский" },
        { code: "cn", name: "中文" },
        { code: "jp", name: "日本語" },
        { code: "kr", name: "한국어" }
      ]).map((l) => ({ value: l.code, label: l.name }));
      const csLang = window.APP.createCustomSelect({
        options: langOpts,
        value: window.I18N ? window.I18N.getLang() : "us",
        width: "168px",
        onChange: (code) => {
          if (window.I18N) window.I18N.setLang(code);
          window.APP.syncRpcToHost();
          renderBody();
        }
      });
      langSlot.replaceWith(csLang);
    }

    const btnInstallLatest = body.querySelector("#btnRbxInstallLatest");
    if (btnInstallLatest) {
      btnInstallLatest.addEventListener("click", () => {
        window.APP.sendHost({ type: "installLatestRoblox" });
        window.APP.toast("Roblox Installer", "Downloading official RobloxPlayerInstaller.exe...", "info");
      });
    }

    const btnRbxPrimary = body.querySelector("#btnRbxPrimaryAction");
    if (btnRbxPrimary) {
      btnRbxPrimary.addEventListener("click", () => {
        const info = window.APP.robloxVersionsInfo || { installed: [] };
        if (!info.installed || info.installed.length === 0) {
          window.APP.sendHost({ type: "openUrl", url: "https://www.roblox.com/download/client" });
          window.APP.toast("Roblox Downloader", "Opening official Roblox installer...", "info");
        } else {
          launchVersion(getTargetVersionLabel());
        }
      });
    }

    body.querySelectorAll(".btn-rbx-launch-ver").forEach((btn) => {
      btn.addEventListener("click", () => launchVersion(btn.dataset.verId));
    });

    body.querySelectorAll(".btn-rbx-uninst-ver").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ver = btn.dataset.verId;
        window.APP.sendHost({ type: "uninstallRobloxVersion", versionId: ver });
        window.APP.toast("Uninstalled", `Removed ${ver}`, "info");
      });
    });

    const btnStartSpoof = body.querySelector("#btnStartSpoof");
    if (btnStartSpoof) {
      btnStartSpoof.addEventListener("click", () => {
        const mac = Boolean(window.APP.get("setting_spooferMac", false));
        const drv = Boolean(window.APP.get("setting_spooferDriver", false));
        const cln = Boolean(window.APP.get("setting_spooferCleaner", false));
        if (!mac && !drv && !cln) {
          window.APP.toast("Select Modules", "Enable at least one spoofer module above", "warning");
          return;
        }
        window.APP.openModal({
          title: "Confirm Roblox Spoof",
          subtitle: "Roblox will be closed before updating Roblox-only identifiers & caches",
          bodyHtml: `<div style="font-size:12.5px;color:var(--fg2);line-height:1.5;">Selected modules: ${[mac && "Roblox Network ID", drv && "Roblox Hardware Profile", cln && "Smart Cleaner"].filter(Boolean).join(", ")}.</div>`,
          footerHtml: `<button type="button" class="btn btn-secondary" id="spoofCancel">Cancel</button><button type="button" class="btn btn-primary" id="spoofConfirm">Start Spoof</button>`,
          onMount(m) {
            m.querySelector("#spoofCancel").addEventListener("click", window.APP.closeModal);
            m.querySelector("#spoofConfirm").addEventListener("click", () => {
              window.APP.closeModal();
              window.APP.sendHost({ type: "startRobloxSpoof", mac, driver: drv, cleaner: cln });
              window.APP.toast("Roblox Spoofer", "Applying Roblox-only spoof...", "info");
            });
          }
        });
      });
    }

    const btnFetchRbx = body.querySelector("#btnFetchRbx");
    if (btnFetchRbx) {
      btnFetchRbx.addEventListener("click", () => {
        window.APP.sendHost({ type: "getRobloxVersion" });
        window.APP.toast("Roblox Version", "Refreshing latest Roblox version...", "info");
      });
    }

    const btnReplayTour = body.querySelector("#btnReplayTour");
    if (btnReplayTour) {
      btnReplayTour.addEventListener("click", () => {
        if (window.TOUR) window.TOUR.replay();
      });
    }

    const expBtn = body.querySelector("#expThemeBtn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        const dump = {};
        Object.keys(window.APP.DEFAULTS).forEach((k) => { dump[k] = window.APP.get(k); });
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "leitostrap-settings.json";
        a.click();
        URL.revokeObjectURL(url);
        window.APP.toast("Exported", "Settings saved to leitostrap-settings.json", "success");
      });
    }

    const rstBtn = body.querySelector("#rstThemeBtn");
    if (rstBtn) {
      rstBtn.addEventListener("click", () => {
        ["setting_theme", "setting_appFont", "setting_colorfulIcons", "setting_uiGridEnabled", "setting_activeBg", "setting_logoWatermark", "setting_customCssEnabled"].forEach((k) => {
          localStorage.removeItem(k);
        });
        window.APP.applyAppearance();
        renderBody();
        window.APP.toast("Reset", "Appearance restored to defaults", "info");
      });
    }

    const rstAll = body.querySelector("#btnResetAll");
    if (rstAll) {
      rstAll.addEventListener("click", () => {
        Object.keys(window.APP.DEFAULTS).forEach((k) => localStorage.removeItem(k));
        window.APP.applyAppearance();
        renderBody();
        window.APP.toast("Data Reset", "All settings restored to defaults", "warning");
      });
    }
  }

  function renderBody() {
    if (window.THEMES_FX) window.THEMES_FX.clearPreviews();
    if (searchQuery) {
      const temp = document.createElement("div");
      const matchedHtml = [];
      Object.entries(BUILDERS).forEach(([, pane]) => {
        temp.innerHTML = pane.fn();
        temp.querySelectorAll(".custom-section").forEach((sec) => {
          if (sec.textContent.toLowerCase().includes(searchQuery)) {
            matchedHtml.push(sec.outerHTML);
          }
        });
      });
      body.innerHTML = `
        <div class="pane-wrap pane-enter">
          <h1 class="pane-title">Search: "${searchQuery}"</h1>
          ${matchedHtml.length ? matchedHtml.join("") : `<div class="custom-section-body" style="padding:28px;text-align:center;color:var(--fg3);">No matching settings found.</div>`}
        </div>`;
    } else {
      const current = BUILDERS[activeSub] || BUILDERS.roblox;
      body.innerHTML = `
        <div class="pane-wrap pane-enter">
          <h1 class="pane-title">${current.title}</h1>
          ${current.fn()}
        </div>`;
    }
    bindHandlers();
    if (window.THEMES_FX) {
      body.querySelectorAll("canvas[data-preview-theme]").forEach((cv) => {
        window.THEMES_FX.mountPreview(cv, cv.dataset.previewTheme);
      });
    }
  }

  window.addEventListener("leito:roblox-versions-info", () => {
    if (activeSub === "roblox" && !searchQuery) renderBody();
  });

  window.addEventListener("leito:offsets-updated", () => {
    if (activeSub === "roblox" && !searchQuery) renderBody();
  });

  window.addEventListener("leito:language-changed", () => {
    renderBody();
  });

  renderBody();
  return {
    onShow() {
      sidebar.repositionPill();
    }
  };
};

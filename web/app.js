const LANGUAGES = [
  { code: "us", name: "English" },
  { code: "es", name: "Español" },
  { code: "br", name: "Português" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "it", name: "Italiano" },
  { code: "nl", name: "Nederlands" },
  { code: "ru", name: "Русский" },
  { code: "cn", name: "中文" },
  { code: "tw", name: "繁體中文" },
  { code: "jp", name: "日本語" },
  { code: "kr", name: "한국어" },
  { code: "sa", name: "العربية", rtl: true },
  { code: "tr", name: "Türkçe" },
  { code: "pl", name: "Polski" },
  { code: "se", name: "Svenska" },
  { code: "no", name: "Norsk" },
  { code: "dk", name: "Dansk" },
  { code: "fi", name: "Suomi" },
  { code: "gr", name: "Ελληνικά" },
  { code: "cz", name: "Čeština" },
  { code: "sk", name: "Slovenčina" },
  { code: "hu", name: "Magyar" },
  { code: "ro", name: "Română" },
  { code: "bg", name: "Български" },
  { code: "hr", name: "Hrvatski" },
  { code: "rs", name: "Српски" },
  { code: "ua", name: "Українська" },
  { code: "si", name: "Slovenščina" },
  { code: "ee", name: "Eesti" },
  { code: "lv", name: "Latviešu" },
  { code: "lt", name: "Lietuvių" },
  { code: "id", name: "Bahasa Indonesia" },
  { code: "vn", name: "Tiếng Việt" },
  { code: "th", name: "ไทย" },
  { code: "in", name: "हिन्दी" },
  { code: "bd", name: "বাংলা" },
  { code: "il", name: "עברית", rtl: true },
  { code: "pk", name: "اردو", rtl: true },
  { code: "ir", name: "فارسی", rtl: true },
  { code: "ke", name: "Kiswahili" },
  { code: "za", name: "isiZulu" },
  { code: "gb-wls", name: "Cymraeg" },
  { code: "ph", name: "Filipino" },
  { code: "my", name: "Bahasa Melayu" },
  { code: "ie", name: "Gaeilge" },
  { code: "is", name: "Íslenska" },
  { code: "by", name: "Беларуская" },
  { code: "ge", name: "ქართული" },
  { code: "am", name: "Հայերեն" },
  { code: "az", name: "Azərbaycanca" },
  { code: "kz", name: "Қазақша" },
  { code: "uz", name: "Oʻzbekcha" },
  { code: "np", name: "नेपाली" },
  { code: "mm", name: "မြန်မာ" },
  { code: "kh", name: "ខ្មែរ" },
  { code: "la", name: "ລາວ" },
  { code: "lk", name: "සිංහල" },
  { code: "et", name: "አማርኛ" },
  { code: "mk", name: "Македонски" },
  { code: "al", name: "Shqip" },
  { code: "ba", name: "Bosanski" },
  { code: "mt", name: "Malti" }
];

window.LEITO_LANGUAGES = LANGUAGES;

const titlebar = document.getElementById("titlebar");
const capMin = document.getElementById("capMin");
const capMax = document.getElementById("capMax");
const capClose = document.getElementById("capClose");
const tlMin = document.getElementById("tlMin");
const tlMax = document.getElementById("tlMax");
const tlClose = document.getElementById("tlClose");
const onboard = document.getElementById("onboard");
const onboardStepLang = document.getElementById("onboardStepLang");
const onboardStepAuth = document.getElementById("onboardStepAuth");
const onboardFooter = document.getElementById("onboardFooter");
const obDiscordBtn = document.getElementById("obDiscordBtn");
const obWebBtn = document.getElementById("obWebBtn");
const discordSignInBtn = document.getElementById("discordSignInBtn");
const discordSignInLabel = document.getElementById("discordSignInLabel");
const authStatus = document.getElementById("authStatus");
const authCancelBtn = document.getElementById("authCancelBtn");
const search = document.getElementById("search");
const rows = document.getElementById("rows");
const empty = document.getElementById("empty");
const finish = document.getElementById("finish");
const tabs = document.getElementById("tabs");
const rail = document.getElementById("rail");
const appShell = document.getElementById("appShell");

let selected = "us";
let activeIndex = -1;
let filtered = LANGUAGES.slice();
let onboardingPhase = "lang";
let activeTab = window.APP.get("setting_startupTab") || "home";
let viewsMounted = false;
const viewControllers = {};

const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;

function setMaximized(value) {
  capMax.classList.toggle("is-restore", value);
  capMax.setAttribute("aria-label", value ? "Restore" : "Maximize");
  if (tlMax) tlMax.setAttribute("aria-label", value ? "Restore" : "Maximize");
}

function buildRow(language) {
  const row = document.createElement("div");
  row.className = "row";
  row.setAttribute("role", "option");
  row.dataset.code = language.code;
  if (selected === language.code) row.classList.add("selected");
  row.setAttribute("aria-selected", selected === language.code ? "true" : "false");

  const flag = document.createElement("img");
  flag.className = "flag";
  flag.src = "assets/flags/" + language.code + ".png";
  flag.alt = "";

  const name = document.createElement("span");
  name.className = "name";
  name.textContent = language.name;
  if (language.rtl) name.dir = "rtl";

  row.appendChild(flag);
  row.appendChild(name);
  row.insertAdjacentHTML("beforeend", `<span class="check">${window.ICONS.check}</span>`);

  row.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    pick(language.code);
  });
  row.addEventListener("pointerenter", () => {
    const index = filtered.findIndex((item) => item.code === language.code);
    setActive(index);
  });
  return row;
}

function renderRows() {
  rows.textContent = "";
  filtered.forEach((language) => rows.appendChild(buildRow(language)));
  empty.hidden = filtered.length > 0;
}

function setActive(index) {
  const children = rows.children;
  if (children.length === 0) {
    activeIndex = -1;
    return;
  }
  if (index < 0) index = 0;
  if (index > children.length - 1) index = children.length - 1;
  activeIndex = index;
  for (let i = 0; i < children.length; i += 1) {
    children[i].classList.toggle("active", i === index);
  }
  children[index].scrollIntoView({ block: "nearest" });
}

function fold(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function applyFilter() {
  const query = fold(search.value.trim());
  filtered = query
    ? LANGUAGES.filter((language) => fold(language.name).includes(query))
    : LANGUAGES.slice();
  renderRows();
  const selectedIndex = filtered.findIndex((language) => language.code === selected);
  setActive(selectedIndex >= 0 ? selectedIndex : 0);
}

function pick(code) {
  const language = LANGUAGES.find((item) => item.code === code);
  if (!language) return;
  selected = code;
  if (window.I18N) window.I18N.setLang(code);
  renderRows();
  if (window.SOUNDS) window.SOUNDS.play("click");
}

let railX = 0;
let railW = 18;
let railInit = false;
let railRaf = 0;
let railWatchUntil = 0;

function measureTabLabels() {
  tabs.querySelectorAll(".tab").forEach((tab) => {
    const lbl = tab.querySelector(".tab-label");
    if (!lbl) return;
    const prevW = lbl.style.width;
    const prevM = lbl.style.marginLeft;
    lbl.style.transition = "none";
    lbl.style.width = "max-content";
    lbl.style.marginLeft = "0";
    const w = Math.ceil(lbl.getBoundingClientRect().width) + 2;
    lbl.style.width = prevW;
    lbl.style.marginLeft = prevM;
    void lbl.offsetWidth;
    lbl.style.transition = "";
    tab.style.setProperty("--lbl-w", w + "px");
  });
}

function getRailTarget(tab) {
  const w = Math.max(18, Math.min(34, tab.offsetWidth * 0.46));
  const x = tab.offsetLeft + (tab.offsetWidth - w) / 2;
  return { x, w };
}

function tickRail(now) {
  const activeBtn = tabs.querySelector(".tab.is-active");
  if (!activeBtn) {
    railRaf = 0;
    return;
  }
  const target = getRailTarget(activeBtn);
  const dx = target.x - railX;
  const dw = target.w - railW;
  const settled = Math.abs(dx) < 0.15 && Math.abs(dw) < 0.15;
  if (settled && now >= railWatchUntil) {
    railX = target.x;
    railW = target.w;
    rail.style.left = railX.toFixed(2) + "px";
    rail.style.width = railW.toFixed(2) + "px";
    railRaf = 0;
    return;
  }
  railX += dx * 0.10;
  railW += dw * 0.10;
  rail.style.left = railX.toFixed(2) + "px";
  rail.style.width = railW.toFixed(2) + "px";
  railRaf = requestAnimationFrame(tickRail);
}

function placeRail(tab, instant) {
  if (!tab) return;
  const target = getRailTarget(tab);
  if (instant || !railInit) {
    railInit = true;
    railX = target.x;
    railW = target.w;
    rail.style.left = railX + "px";
    rail.style.width = railW + "px";
    return;
  }
  railWatchUntil = Math.max(railWatchUntil, performance.now() + 960);
  if (!railRaf) railRaf = requestAnimationFrame(tickRail);
}

function kickRailFollow(ms) {
  railWatchUntil = Math.max(railWatchUntil, performance.now() + ms);
  if (!railRaf) railRaf = requestAnimationFrame(tickRail);
}

function mountAllViews() {
  if (viewsMounted) return;
  viewsMounted = true;
  viewControllers["fflag-editor"] = window.mountEditorView(document.getElementById("view-fflag-editor"));
  viewControllers.home = window.mountHomeView(document.getElementById("view-home"), switchTab);
  viewControllers["fflag-hub"] = window.mountHubView(document.getElementById("view-fflag-hub"), (name, content) => {
    viewControllers["fflag-editor"].openVirtualFile(name, content);
    switchTab("fflag-editor");
  });
  viewControllers.mods = window.mountModsView(document.getElementById("view-mods"));
  viewControllers.settings = window.mountSettingsView(document.getElementById("view-settings"));
}

function switchTab(tabId) {
  const changed = activeTab !== tabId;
  activeTab = tabId;
  if (changed && window.SOUNDS) window.SOUNDS.play("tab");
  const rpcNames = {
    home: window.I18N ? window.I18N.t("tabHome") : "Home",
    "fflag-editor": window.I18N ? window.I18N.t("tabEditor") : "FFlag Editor",
    "fflag-hub": window.I18N ? window.I18N.t("tabHub") : "FFlag Hub",
    mods: window.I18N ? window.I18N.t("tabMods") : "Mods",
    settings: window.I18N ? window.I18N.t("tabSettings") : "Settings"
  };
  window.APP.syncRpcToHost(rpcNames[tabId] || "Home");
  tabs.querySelectorAll(".tab").forEach((tab) => {
    const isAct = tab.dataset.tab === tabId;
    tab.classList.toggle("is-active", isAct);
    if (isAct) {
      tab.setAttribute("aria-current", "page");
      placeRail(tab, false);
    } else {
      tab.removeAttribute("aria-current");
    }
  });

  appShell.querySelectorAll(".view-pane").forEach((pane) => {
    const isAct = pane.dataset.view === tabId;
    pane.hidden = !isAct;
    pane.classList.toggle("is-active", isAct);
  });

  if (viewControllers[tabId] && typeof viewControllers[tabId].onShow === "function") {
    requestAnimationFrame(() => viewControllers[tabId].onShow());
  }
}

function revealApp() {
  onboard.hidden = true;
  if (onboardFooter) onboardFooter.hidden = true;
  const tbAccWrap = document.getElementById("tbAccount");
  if (tbAccWrap) tbAccWrap.hidden = false;
  finish.hidden = true;
  appShell.hidden = false;
  mountAllViews();

  if (tabs.hidden) {
    tabs.hidden = false;
    measureTabLabels();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measureTabLabels();
        const ab = tabs.querySelector(".tab.is-active");
        if (ab) placeRail(ab, true);
      });
    }
    switchTab(activeTab);
    const activeBtn = tabs.querySelector(`.tab[data-tab="${activeTab}"]`) || tabs.querySelector(".tab.is-active");
    placeRail(activeBtn, true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        tabs.classList.add("on");
        placeRail(activeBtn, true);
      });
    });
  }
}

function completeOnboarding() {
  finish.hidden = true;
  if (onboardFooter) onboardFooter.hidden = true;
  onboard.classList.add("clearing");
  window.setTimeout(() => {
    revealApp();
    if (localStorage.getItem("leito_tour_done") !== "1" && window.TOUR) {
      window.setTimeout(() => window.TOUR.start(), 360);
    }
  }, 300);
}

function goToAuthStep() {
  if (!selected) selected = "us";
  window.APP.sendHost({ type: "language", code: selected });
  if (window.SOUNDS) window.SOUNDS.play("click");
  showAuthGate();
}

function showAuthGate() {
  onboardingPhase = "auth";
  onboard.classList.remove("clearing");
  onboard.hidden = false;
  appShell.hidden = true;
  tabs.hidden = true;
  const tbAccWrap = document.getElementById("tbAccount");
  if (tbAccWrap) tbAccWrap.hidden = true;
  if (onboardFooter) onboardFooter.hidden = false;
  if (onboardStepLang) onboardStepLang.hidden = true;
  if (onboardStepAuth) onboardStepAuth.hidden = false;
  finish.hidden = true;
}

tabs.addEventListener("click", (event) => {
  const button = event.target.closest(".tab");
  if (!button) return;
  switchTab(button.dataset.tab);
});

tabs.addEventListener("pointerover", (event) => {
  const hovered = event.target.closest(".tab");
  if (!hovered) return;
  kickRailFollow(960);
});

tabs.addEventListener("pointerout", (event) => {
  const leftTab = event.target.closest(".tab");
  if (!leftTab) return;
  kickRailFollow(960);
});

window.addEventListener("leito:setting", (e) => {
  if (e.detail && e.detail.key === "setting_navLabelMode") {
    measureTabLabels();
    kickRailFollow(960);
  }
});

window.APP.attachSmoothScroll(rows);
renderRows();
const initIdx = filtered.findIndex((item) => item.code === selected);
if (initIdx >= 0) setActive(initIdx);

if (search) {
  search.addEventListener("input", applyFilter);
  search.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const language = filtered[activeIndex];
      if (language) {
        pick(language.code);
        goToAuthStep();
      }
    }
  });
}

if (obDiscordBtn) {
  obDiscordBtn.addEventListener("click", () => window.APP.sendHost({ type: "discord" }));
}

if (obWebBtn) {
  obWebBtn.addEventListener("click", () => window.APP.sendHost({ type: "website" }));
}

if (discordSignInBtn) {
  discordSignInBtn.addEventListener("click", () => {
    if (window.SOUNDS) window.SOUNDS.play("click");
    discordSignInBtn.disabled = true;
    if (discordSignInLabel) discordSignInLabel.textContent = "Waiting for Discord...";
    if (authStatus) {
      authStatus.hidden = false;
      authStatus.textContent = "Complete sign-in in the browser window";
    }
    if (authCancelBtn) authCancelBtn.hidden = false;
    window.APP.sendHost({ type: "discordLogin" });
  });
}

if (authCancelBtn) {
  authCancelBtn.addEventListener("click", () => {
    if (window.SOUNDS) window.SOUNDS.play("click");
    window.APP.sendHost({ type: "discordCancel" });
    if (discordSignInBtn) discordSignInBtn.disabled = false;
    if (discordSignInLabel) discordSignInLabel.textContent = "Continue with Discord";
    if (authStatus) authStatus.hidden = true;
    authCancelBtn.hidden = true;
  });
}

finish.addEventListener("click", goToAuthStep);

capMin.addEventListener("click", () => window.APP.sendHost({ type: "minimize" }));
capMax.addEventListener("click", () => window.APP.sendHost({ type: "toggleMaximize" }));
capClose.addEventListener("click", () => window.APP.sendHost({ type: "close" }));

if (tlMin) tlMin.addEventListener("click", () => window.APP.sendHost({ type: "minimize" }));
if (tlMax) tlMax.addEventListener("click", () => window.APP.sendHost({ type: "toggleMaximize" }));
if (tlClose) tlClose.addEventListener("click", () => window.APP.sendHost({ type: "close" }));

titlebar.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  if (event.target.closest(".caption") || event.target.closest(".macos-tls") || event.target.closest(".tabs") || event.target.closest(".tb-account")) return;
  window.APP.sendHost({ type: "drag" });
});

titlebar.addEventListener("dblclick", (event) => {
  if (event.target.closest(".caption") || event.target.closest(".macos-tls") || event.target.closest(".tabs") || event.target.closest(".tb-account")) return;
  window.APP.sendHost({ type: "toggleMaximize" });
});

if (host) {
  host.addEventListener("message", (event) => {
    const data = event.data;
    if (!data) return;
    if (data.type === "windowState") setMaximized(Boolean(data.maximized));
    if (data.type === "robloxVersion") window.APP.setRobloxVersion(data.version);
    if (data.type === "robloxVersionsInfo") {
      window.APP.setRobloxVersionsInfo(data);
      markBootStep("versions", "Loaded Roblox builds...");
    }
    if (data.type === "robloxLaunchResult") {
      if (data.success) {
        if (window.SOUNDS) window.SOUNDS.play("success");
        window.APP.toast("Roblox Launched", `Started ${data.versionId || "Roblox Player"}`, "success");
      } else {
        window.APP.toast("Roblox Not Found", data.error || "Install Roblox first to launch", "warning");
      }
    }
    if (data.type === "leaderboardData") {
      window.APP.setLeaderboardData(data);
      markBootStep("leaderboard", "Synced leaderboard...");
    }
    if (data.type === "globalClock" && window.COSMETICS) window.COSMETICS.setGlobalClock(data.clock);
    if (data.type === "supabaseUserState" && window.COSMETICS) {
      // Hydrate first, then release the sync gate — the other way around would
      // push the empty local state before the server answer is merged in.
      window.COSMETICS.hydrateFromSupabase(data.userState);
      window.COSMETICS.markHydrated();
    }
    if (data.type === "robloxInstallResult") {
      if (data.success) window.APP.toast("Roblox Installer", "Roblox installer launched", "success");
      else window.APP.toast("Roblox Installer", data.error || "Download failed", "warning");
    }
    if (data.type === "offsetsFFlags") {
      window.APP.setOffsetsData(data);
      markBootStep("offsets", "Loaded offsets database...");
    }
    if (data.type === "uncapFpsResult") {
      if (data.ok) {
        if (window.SOUNDS) window.SOUNDS.play("success");
        window.APP.toast(
          "UnCap Fps",
          `FramerateCap set to ${Number(data.fps) >= 100000 ? "unlimited" : data.fps} · Roblox settings file locked read-only`,
          "success"
        );
      } else {
        window.APP.toast("UnCap Fps", data.error || "Could not update the Roblox settings file", "warning");
      }
    }
    if (data.type === "nativeLogs") {
      window.dispatchEvent(new CustomEvent("leito:native-logs", { detail: data }));
    }
    if (data.type === "editorFilesDisk") {
      window.dispatchEvent(new CustomEvent("leito:editor-files-disk", { detail: data.files }));
    }
    if (data.type === "fflagApplyStatus") {
      if (data.state === "needRoblox") {
        if (window.SOUNDS) window.SOUNDS.play("click");
        window.APP.toast("Open Roblox", "Roblox is not running — open it so the fflags can be applied", "warning");
      } else if (data.state === "closed") {
        window.APP.toast("wait... roblox closed", "flags are on disk — reopening Roblox to apply them", "info");
      } else if (data.state === "launched") {
        window.APP.toast("Roblox opened", "applying FFlags with the memory method...", "info");
      } else if (data.state === "applying") {
        window.APP.toast("Applying FFlags", "writing flags into Roblox — this can take a moment", "info");
      } else if (data.state === "applied") {
        if (window.SOUNDS) window.SOUNDS.play("success");
        window.APP.toast("FFlags applied", `${data.applied}/${data.total} flags written; watchdog ${data.watchdog ? "active" : "inactive"}`, "success");
      } else if (data.state === "failed") {
        window.APP.toast("FFlags not applied", `${data.applied || 0}/${data.total || 0} flags written; ${data.status || "see memory log"}`, "warning");
      }
    }
    if (data.type === "communityFFlags") {
      window.APP.setCommunityFFlags(data.rows);
      markBootStep("community", "Ready");
    }
    if (data.type === "trackedGames") window.APP.setTrackedGamesData(data);
    if (data.type === "robloxSpoofResult") {
      if (data.ok) {
        if (window.SOUNDS) window.SOUNDS.play("success");
        window.APP.toast("Roblox Spoofer", data.summary || "Roblox identifiers spoofed", "success");
      } else {
        window.APP.toast("Roblox Spoofer", data.summary || "Spoof failed", "warning");
      }
    }
    if (data.type === "lagSwitchState") {
      window.dispatchEvent(new CustomEvent("leito:lag-switch-state", { detail: Boolean(data.active) }));
    }
    if (data.type === "discordUser") {
      if (data.user && data.user.id) {
        saveAccount({
          signedIn: true,
          id: data.user.id,
          username: data.user.username || "",
          globalName: data.user.globalName || data.user.username || "",
          email: data.user.email || "",
          avatarUrl: data.user.avatarUrl || ""
        });
        if (window.COSMETICS) window.COSMETICS.syncCurrentAccountStats();
      }
    }
    if (data.type === "discordAuth") {
      if (discordSignInBtn) discordSignInBtn.disabled = false;
      if (discordSignInLabel) discordSignInLabel.textContent = "Continue with Discord";
      if (authCancelBtn) authCancelBtn.hidden = true;
      if (data.success && data.user) {
        const u = data.user;
        saveAccount({
          signedIn: true,
          id: u.id || "",
          username: u.username || "",
          globalName: u.globalName || u.username || "",
          email: u.email || "",
          avatarUrl: u.avatarUrl || ""
        });
        if (authStatus) authStatus.hidden = true;
        if (window.SOUNDS) window.SOUNDS.play("success");
        window.APP.toast("Discord Signed In", `Welcome, ${u.globalName || u.username}`, "success");
        window.dispatchEvent(new CustomEvent("leito:account-changed"));
        if (!onboard.hidden && onboardingPhase === "auth") {
          completeOnboarding();
        }
      } else if (data.error && data.error !== "cancelled") {
        if (authStatus) {
          authStatus.hidden = false;
          authStatus.textContent = data.error;
        }
        window.APP.toast("Discord Sign-In", data.error, "warning");
      } else if (authStatus) {
        authStatus.hidden = true;
      }
    }
  });
}

window.APP.applyAppearance();
if (window.APP.get("setting_alwaysOnTop")) {
  window.APP.sendHost({ type: "setAlwaysOnTop", value: true });
}
const savedRadius = window.APP.get("setting_windowCornerRadius");
if (typeof savedRadius === "number") {
  window.APP.sendHost({ type: "setCornerRadius", value: savedRadius });
}

const params = new URLSearchParams(window.location.search);
const savedLanguage = params.get("lang");
const isAuthed = params.get("authed") === "1";

if (savedLanguage) {
  const language = LANGUAGES.find((item) => item.code === savedLanguage);
  if (language) {
    selected = language.code;
    if (window.I18N) window.I18N.setLang(language.code);
  }
}

const startupLoader = document.getElementById("startupLoader");
const slBarFill = document.getElementById("slBarFill");
const slStatus = document.getElementById("slStatus");
const bootSteps = { versions: false, offsets: false, community: false, leaderboard: false };
let bootFinished = false;
const bootStartAt = performance.now();

function finishBootLoader() {
  if (bootFinished) return;
  bootFinished = true;
  if (slBarFill) slBarFill.style.width = "100%";
  if (slStatus) slStatus.textContent = "Ready";

  const showTarget = () => {
    if (savedLanguage && isAuthed) {
      revealApp();
    } else if (savedLanguage && !isAuthed) {
      showAuthGate();
    } else {
      onboard.hidden = false;
      if (onboardFooter) onboardFooter.hidden = false;
      finish.hidden = false;
    }
    if (startupLoader) {
      startupLoader.classList.add("is-done");
      setTimeout(() => { startupLoader.hidden = true; }, 440);
    }
  };

  const elapsed = performance.now() - bootStartAt;
  const minLogoAnim = 900;
  if (elapsed < minLogoAnim) setTimeout(showTarget, minLogoAnim - elapsed);
  else showTarget();
}

function markBootStep(step, label) {
  if (bootFinished) return;
  if (step in bootSteps) bootSteps[step] = true;
  const doneCount = Object.values(bootSteps).filter(Boolean).length;
  const pct = Math.min(96, 18 + Math.round((doneCount / 4) * 78));
  if (slBarFill) slBarFill.style.width = `${pct}%`;
  if (slStatus && label) slStatus.textContent = label;
  if (doneCount >= 4) finishBootLoader();
}

setTimeout(finishBootLoader, 5000);

if (window.I18N) window.I18N.applyDomTranslations();

window.APP.sendHost({ type: "ready" });
window.APP.pushModStateToHost();
window.APP.sendHost({ type: "setMinimizeToTray", value: Boolean(window.APP.get("setting_systemTrayOnClose")) });
if (window.APP.get("setting_uncapFpsApplied")) {
  const ucfVal = String(window.APP.get("setting_uncapFps") || "60");
  window.APP.sendHost({
    type: "setUncapFps",
    value: ucfVal === "custom" ? String(window.APP.get("setting_uncapFpsCustom") || "360") : ucfVal
  });
}
window.APP.syncOverlayToHost();
window.APP.syncRpcToHost();

const tbAccBtn = document.getElementById("tbAccBtn");
const tbAccAvatar = document.getElementById("tbAccAvatar");
const tbAccName = document.getElementById("tbAccName");
const tbAccMenu = document.getElementById("tbAccMenu");
const loggedOutSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"/></svg>`;

function getAccount() {
  return window.APP.getJson("leito_account", { signedIn: false, username: "", id: "" });
}

function saveAccount(acc) {
  window.APP.setJson("leito_account", acc);
  renderAccountHeader();
}

function renderAccountHeader() {
  const acc = getAccount();
  if (!tbAccAvatar || !tbAccName) return;
  if (acc && acc.signedIn && (acc.globalName || acc.username)) {
    const label = acc.globalName || acc.username;
    tbAccAvatar.classList.add("is-signed");
    if (window.COSMETICS) {
      tbAccAvatar.innerHTML = window.COSMETICS.renderAvatarHtml(acc, 28);
      window.COSMETICS.applyNameStyle(tbAccName, label);
    } else {
      if (acc.avatarUrl) {
        tbAccAvatar.innerHTML = "";
        const img = document.createElement("img");
        img.src = acc.avatarUrl;
        img.alt = label;
        tbAccAvatar.appendChild(img);
      } else {
        tbAccAvatar.textContent = label.trim().charAt(0).toUpperCase();
      }
      tbAccName.textContent = label;
    }
  } else {
    tbAccAvatar.classList.remove("is-signed");
    tbAccAvatar.innerHTML = loggedOutSvg;
    if (window.COSMETICS) window.COSMETICS.applyNameStyle(tbAccName, "Not signed in", "none");
    else tbAccName.textContent = "Not signed in";
  }
}

window.addEventListener("leito:cosmetics-changed", renderAccountHeader);
window.addEventListener("leito:language-changed", () => {
  if (window.I18N) window.I18N.applyDomTranslations();
  renderAccountHeader();
  renderAccMenu();
  if (viewsMounted) {
    viewsMounted = false;
    mountAllViews();
    switchTab(activeTab);
  }
  if (!tabs.hidden) {
    measureTabLabels();
    kickRailFollow(960);
  }
});

function closeAccMenu() {
  if (!tbAccMenu || tbAccMenu.hidden) return;
  tbAccMenu.hidden = true;
  if (tbAccBtn) tbAccBtn.setAttribute("aria-expanded", "false");
}

function startDiscordSignIn() {
  window.APP.sendHost({ type: "discordLogin" });
  window.APP.toast("Discord", "Complete sign-in in your browser", "info");
}

function renderAccMenu() {
  if (!tbAccMenu) return;
  const acc = getAccount();
  if (acc && acc.signedIn && (acc.globalName || acc.username)) {
    const label = acc.globalName || acc.username;
    tbAccMenu.innerHTML = `
      <div class="tb-acc-head">
        <div class="tb-acc-head-title streamer-blur"></div>
        <div class="tb-acc-head-sub">@${acc.username || ""}</div>
      </div>
      <div class="tb-acc-sep"></div>
      <button type="button" class="tb-acc-item" data-acc-act="dashboard">${window.ICONS.user}<span>${window.I18N ? window.I18N.t("dashboard") : "Dashboard"}</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="leaderboard">${window.ICONS.trophy}<span>${window.I18N ? window.I18N.t("leaderboard") : "Leaderboard"}</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="customize">${window.ICONS.sparkles}<span>${window.I18N ? window.I18N.t("customize") : "Customize"}</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="switch">${window.ICONS.discord}<span>${window.I18N ? window.I18N.t("switchAccount") : "Switch Discord Account"}</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="copyid">${window.ICONS.clipboard}<span>${window.I18N ? window.I18N.t("copyId") : "Copy Discord ID"}</span></button>
      <div class="tb-acc-sep"></div>
      <button type="button" class="tb-acc-item is-danger" data-acc-act="signout">${window.ICONS.xMark}<span>${window.I18N ? window.I18N.t("signOut") : "Sign Out"}</span></button>`;
    const titleEl = tbAccMenu.querySelector(".tb-acc-head-title");
    if (titleEl) {
      if (window.COSMETICS) window.COSMETICS.applyNameStyle(titleEl, label);
      else titleEl.textContent = label;
    }
  } else {
    tbAccMenu.innerHTML = `
      <div class="tb-acc-head">
        <div class="tb-acc-head-title">Not Signed In</div>
        <div class="tb-acc-head-sub">Sign in with your Discord account</div>
      </div>
      <div class="tb-acc-sep"></div>
      <button type="button" class="tb-acc-item" data-acc-act="signin">${window.ICONS.discord}<span>Sign in with Discord</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="leaderboard">${window.ICONS.trophy}<span>Leaderboard</span></button>
      <button type="button" class="tb-acc-item" data-acc-act="tour">${window.ICONS.sparkles}<span>Welcome Tour</span></button>`;
  }

  tbAccMenu.querySelectorAll(".tb-acc-item").forEach((item) => {
    item.addEventListener("click", () => {
      const act = item.dataset.accAct;
      closeAccMenu();
      if (window.SOUNDS) window.SOUNDS.play("click");
      if (act === "signin" || act === "switch") {
        startDiscordSignIn();
      } else if (act === "dashboard") {
        if (onboard.hidden) {
          switchTab("home");
          if (viewControllers.home && typeof viewControllers.home.openSubtab === "function") {
            viewControllers.home.openSubtab("account");
          }
        }
      } else if (act === "leaderboard") {
        if (window.COSMETICS) window.COSMETICS.openLeaderboardModal();
      } else if (act === "customize") {
        if (window.COSMETICS) window.COSMETICS.openCustomizeModal();
      } else if (act === "tour") {
        if (onboard.hidden && window.TOUR) window.TOUR.replay();
      } else if (act === "copyid") {
        const cur = getAccount();
        if (navigator.clipboard && cur.id) navigator.clipboard.writeText(cur.id).catch(() => {});
        window.APP.toast("Copied", "Discord ID copied to clipboard", "info");
      } else if (act === "signout") {
        saveAccount({ signedIn: false, username: "", globalName: "", email: "", avatarUrl: "", id: "" });
        window.APP.sendHost({ type: "discordSignOut" });
        window.dispatchEvent(new CustomEvent("leito:account-changed"));
        window.APP.toast("Signed Out", "Discord account unlinked", "info");
        showAuthGate();
      }
    });
  });
}

if (tbAccBtn && tbAccMenu) {
  tbAccBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = tbAccMenu.hidden;
    if (opening) {
      renderAccMenu();
      tbAccMenu.hidden = false;
      tbAccBtn.setAttribute("aria-expanded", "true");
      if (window.SOUNDS) window.SOUNDS.play("click");
    } else {
      closeAccMenu();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!tbAccMenu.hidden && !e.target.closest("#tbAccount")) closeAccMenu();
  });
}

renderAccountHeader();

window.TOUR = (function () {
  const rootEl = document.getElementById("tourRoot");
  const STEPS = [
    {
      label: "Welcome",
      title: "Welcome to Leitostrap",
      desc: "Let's take a quick tour around the workspace so you know where everything lives.",
      target: null,
      tab: null
    },
    {
      label: "Step 1 of 5",
      title: "Home",
      desc: "Check your active FFlag offset count, Leitostrap and latest Roblox versions, account info, and quick community links.",
      target: '#tabs .tab[data-tab="home"]',
      tab: "home"
    },
    {
      label: "Step 2 of 5",
      title: "FFlag Editor",
      desc: "Manage config files in the explorer, edit FastFlags in a structured black table with custom Type selectors, and monitor output logs.",
      target: '#tabs .tab[data-tab="fflag-editor"]',
      tab: "fflag-editor"
    },
    {
      label: "Step 3 of 5",
      title: "FFlag Hub",
      desc: "Discover curated FPS boosters, ping reducers, and visual presets—then open or save them directly into your editor.",
      target: '#tabs .tab[data-tab="fflag-hub"]',
      tab: "fflag-hub"
    },
    {
      label: "Step 4 of 5",
      title: "Mods",
      desc: "Customize your Roblox client with community mods, custom cursor and sky textures, and audio replacements.",
      target: '#tabs .tab[data-tab="mods"]',
      tab: "mods"
    },
    {
      label: "Step 5 of 5",
      title: "Settings",
      desc: "Select Roblox builds, enable the HWID Spoofer, pick from 20 static & 20 animated themes, set PNG/GIF backgrounds, and adjust sounds.",
      target: '#tabs .tab[data-tab="settings"]',
      tab: "settings"
    },
    {
      label: "Complete",
      title: "You're all set!",
      desc: "You can replay this Welcome Tour anytime from Settings → Behavior → Help or from the Account menu in the title bar.",
      target: null,
      tab: "home"
    }
  ];

  let idx = 0;
  let active = false;

  function placeSpotlightAndCard() {
    if (!active || !rootEl) return;
    const step = STEPS[idx];
    const spot = rootEl.querySelector(".tour-spot");
    const card = rootEl.querySelector(".tour-card");
    if (!spot || !card) return;

    if (step.target) {
      const targetEl = document.querySelector(step.target);
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        const pad = 6;
        spot.style.display = "block";
        spot.style.left = `${rect.left - pad}px`;
        spot.style.top = `${rect.top - pad}px`;
        spot.style.width = `${rect.width + pad * 2}px`;
        spot.style.height = `${rect.height + pad * 2}px`;

        const cardW = 340;
        const left = Math.max(16, Math.min(window.innerWidth - cardW - 16, rect.left + rect.width / 2 - cardW / 2));
        const top = Math.min(window.innerHeight - 230, rect.bottom + 18);
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
        card.style.transform = "none";
        return;
      }
    }

    spot.style.display = "none";
    card.style.left = "50%";
    card.style.top = "50%";
    card.style.transform = "translate(-50%, -50%)";
  }

  function renderStep() {
    if (!rootEl) return;
    const step = STEPS[idx];
    if (step.tab && viewsMounted) switchTab(step.tab);
    rootEl.hidden = false;
    rootEl.innerHTML = `
      <div class="tour-backdrop"></div>
      <div class="tour-spot"></div>
      <div class="tour-card" role="dialog" aria-modal="true">
        <div class="tour-head">
          <span class="tour-step-lbl">${step.label}</span>
          <button type="button" class="tour-skip" id="tourSkipBtn">Skip</button>
        </div>
        <h3 class="tour-title">${step.title}</h3>
        <p class="tour-desc">${step.desc}</p>
        <div class="tour-foot">
          <div class="tour-dots">
            ${STEPS.map((_, i) => `<span class="tour-dot${i === idx ? " is-on" : ""}"></span>`).join("")}
          </div>
          <div class="tour-actions">
            ${idx > 0 ? `<button type="button" class="btn btn-secondary" id="tourPrevBtn">Back</button>` : ""}
            <button type="button" class="btn btn-primary" id="tourNextBtn">${idx === STEPS.length - 1 ? "Finish" : "Next"}</button>
          </div>
        </div>
      </div>`;

    rootEl.querySelector("#tourSkipBtn").addEventListener("click", stop);
    const prevBtn = rootEl.querySelector("#tourPrevBtn");
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (idx > 0) {
          idx -= 1;
          if (window.SOUNDS) window.SOUNDS.play("click");
          renderStep();
        }
      });
    }
    rootEl.querySelector("#tourNextBtn").addEventListener("click", () => {
      if (idx < STEPS.length - 1) {
        idx += 1;
        if (window.SOUNDS) window.SOUNDS.play("click");
        renderStep();
      } else {
        if (window.SOUNDS) window.SOUNDS.play("success");
        stop();
      }
    });

    requestAnimationFrame(() => placeSpotlightAndCard());
  }

  function onKey(e) {
    if (!active) return;
    if (e.key === "Escape") stop();
    else if (e.key === "ArrowRight") {
      if (idx < STEPS.length - 1) {
        idx += 1;
        renderStep();
      }
    } else if (e.key === "ArrowLeft") {
      if (idx > 0) {
        idx -= 1;
        renderStep();
      }
    }
  }

  function start() {
    if (!rootEl || !viewsMounted) return;
    active = true;
    idx = 0;
    window.addEventListener("resize", placeSpotlightAndCard);
    window.addEventListener("keydown", onKey, true);
    renderStep();
  }

  function stop() {
    active = false;
    localStorage.setItem("leito_tour_done", "1");
    window.removeEventListener("resize", placeSpotlightAndCard);
    window.removeEventListener("keydown", onKey, true);
    if (rootEl) {
      rootEl.hidden = true;
      rootEl.innerHTML = "";
    }
  }

  return {
    start,
    replay: start,
    stop
  };
})();

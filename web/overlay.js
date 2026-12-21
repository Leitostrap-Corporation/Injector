(() => {
  const hudStats = document.getElementById("hudStats");
  const hudKeys = document.getElementById("hudKeys");
  const hudSpotify = document.getElementById("hudSpotify");
  const editBanner = document.getElementById("editBanner");
  const editKeyLabel = document.getElementById("editKeyLabel");

  const fpsNum = document.getElementById("fpsNum");
  const pingNum = document.getElementById("pingNum");
  const locVal = document.getElementById("locVal");

  const lmbEl = document.getElementById("mLmb");
  const rmbEl = document.getElementById("mRmb");
  const xb1El = document.getElementById("mXb1");
  const xb2El = document.getElementById("mXb2");
  const lmbCpsEl = document.getElementById("lmbCps");
  const rmbCpsEl = document.getElementById("rmbCps");

  const spotBg = document.getElementById("spotBg");
  const spotTitle = document.getElementById("spotTitle");
  const spotSub = document.getElementById("spotSub");
  const spotProgFill = document.getElementById("spotProgFill");
  const spotElapsed = document.getElementById("spotElapsed");
  const spotRemain = document.getElementById("spotRemain");
  const spotPlayIco = document.getElementById("spotPlayIco");

  const keycaps = Array.from(document.querySelectorAll(".keycap[data-vk]")).map((el) => ({
    el,
    vks: el.dataset.vk.split(",").map((x) => Number(x))
  }));

  let config = {
    enabled: false,
    showKeystrokes: true,
    showStats: true,
    showSpotify: true,
    scale: 1,
    opacity: 0.9,
    accentHex: "#ef4444",
    bgHex: "#0e1014",
    fontFamily: "Segoe UI",
    animationStyle: "pulse",
    editKeyName: "RightShift",
    keyX: 28,
    keyY: 68,
    statsX: 28,
    statsY: 18,
    spotifyX: 28,
    spotifyY: 248
  };

  let editMode = false;
  let spotPlaying = false;
  let spotDurationSec = 210;
  let spotElapsedMs = 0;
  let spotLastTick = performance.now();

  function hexToRgbTuple(hex, fallback) {
    if (!hex || typeof hex !== "string") return fallback;
    const clean = hex.trim().replace("#", "");
    if (clean.length !== 6) return fallback;
    const n = parseInt(clean, 16);
    if (!Number.isFinite(n)) return fallback;
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  function applyConfig(next) {
    config = { ...config, ...next };
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--ov-scale", String(config.scale || 1));
    rootStyle.setProperty("--ov-alpha", String(Math.max(0.25, Math.min(1, config.opacity || 0.9))));
    rootStyle.setProperty("--ov-accent", config.accentHex || "#ef4444");
    rootStyle.setProperty("--ov-accent-rgb", hexToRgbTuple(config.accentHex, "239, 68, 68"));
    rootStyle.setProperty("--ov-bg-rgb", hexToRgbTuple(config.bgHex, "14, 16, 20"));
    rootStyle.setProperty("--ov-font", `'${config.fontFamily || "Segoe UI"}', system-ui, sans-serif`);

    document.body.classList.remove("anim-pulse", "anim-rainbow", "anim-slide", "anim-none");
    document.body.classList.add(`anim-${(config.animationStyle || "pulse").toLowerCase()}`);

    hudStats.hidden = !config.enabled || !config.showStats;
    hudKeys.hidden = !config.enabled || !config.showKeystrokes;
    hudSpotify.hidden = !config.enabled || !config.showSpotify;

    hudStats.style.left = `${config.statsX}px`;
    hudStats.style.top = `${config.statsY}px`;
    hudKeys.style.left = `${config.keyX}px`;
    hudKeys.style.top = `${config.keyY}px`;
    hudSpotify.style.left = `${config.spotifyX}px`;
    hudSpotify.style.top = `${config.spotifyY}px`;

    editKeyLabel.textContent = config.editKeyName || "RightShift";
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function updateSpotifyProgress() {
    const now = performance.now();
    if (spotPlaying) {
      spotElapsedMs = Math.min(spotDurationSec * 1000, spotElapsedMs + (now - spotLastTick));
    }
    spotLastTick = now;
    const elSec = Math.floor(spotElapsedMs / 1000);
    const remSec = Math.max(0, spotDurationSec - elSec);
    const pct = spotDurationSec > 0 ? Math.max(3, Math.min(100, (elSec / spotDurationSec) * 100)) : 35;
    spotProgFill.style.width = `${pct.toFixed(1)}%`;
    spotElapsed.textContent = formatSec(elSec);
    spotRemain.textContent = `-${formatSec(remSec)}`;
  }

  setInterval(updateSpotifyProgress, 500);

  function bindDrag(el, which) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;

    el.addEventListener("pointerdown", (e) => {
      if (!editMode || e.button !== 0) return;
      if (e.target.closest(".spot-btn")) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      baseX = parseFloat(el.style.left) || 0;
      baseY = parseFloat(el.style.top) || 0;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const nx = Math.max(0, Math.min(window.innerWidth - 120, Math.round(baseX + (e.clientX - startX))));
      const ny = Math.max(0, Math.min(window.innerHeight - 40, Math.round(baseY + (e.clientY - startY))));
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
      if (which === "stats") { config.statsX = nx; config.statsY = ny; }
      if (which === "keys") { config.keyX = nx; config.keyY = ny; }
      if (which === "spotify") { config.spotifyX = nx; config.spotifyY = ny; }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (window.chrome && window.chrome.webview) {
        window.chrome.webview.postMessage(JSON.stringify({
          type: "overlayPos",
          keyX: config.keyX,
          keyY: config.keyY,
          statsX: config.statsX,
          statsY: config.statsY,
          spotifyX: config.spotifyX,
          spotifyY: config.spotifyY
        }));
      }
    };

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
  }

  bindDrag(hudStats, "stats");
  bindDrag(hudKeys, "keys");
  bindDrag(hudSpotify, "spotify");

  document.getElementById("spotPrev").addEventListener("click", () => {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "mediaPrev" }));
  });
  document.getElementById("spotPlay").addEventListener("click", () => {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "mediaPlayPause" }));
  });
  document.getElementById("spotNext").addEventListener("click", () => {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "mediaNext" }));
  });

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "config") {
        applyConfig(msg.config || {});
      } else if (msg.type === "editMode") {
        editMode = Boolean(msg.enabled);
        document.body.classList.toggle("is-edit-mode", editMode);
        editBanner.hidden = !editMode || !config.enabled;
      } else if (msg.type === "input") {
        const downSet = new Set(msg.downKeys || []);
        keycaps.forEach((k) => {
          const active = k.vks.some((vk) => downSet.has(vk));
          k.el.classList.toggle("is-down", active);
        });
        lmbEl.classList.toggle("is-down", Boolean(msg.lmb));
        rmbEl.classList.toggle("is-down", Boolean(msg.rmb));
        xb1El.classList.toggle("is-down", Boolean(msg.xb1));
        xb2El.classList.toggle("is-down", Boolean(msg.xb2));
        lmbCpsEl.textContent = String(msg.lmbCps ?? 0);
        rmbCpsEl.textContent = String(msg.rmbCps ?? 0);
      } else if (msg.type === "stats") {
        fpsNum.textContent = msg.fps ?? "--";
        pingNum.textContent = msg.ping ?? "--";
        locVal.textContent = msg.location || "Idle";
      } else if (msg.type === "spotify") {
        spotTitle.textContent = msg.song || "Spotify Not Running";
        spotSub.textContent = msg.sub || "Open Spotify to sync";
        spotPlaying = Boolean(msg.playing);
        spotPlayIco.innerHTML = spotPlaying
          ? `<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>`
          : `<path d="M8 5v14l11-7z"/>`;
        if (msg.resetProgress) {
          spotElapsedMs = 0;
          spotLastTick = performance.now();
        }
        if (Number(msg.durationSec) > 0) {
          spotDurationSec = Number(msg.durationSec);
        }
        if (msg.tintRgb) {
          document.documentElement.style.setProperty("--spot-tint-rgb", msg.tintRgb);
        }
        if (msg.darkRgb) {
          document.documentElement.style.setProperty("--spot-dark-rgb", msg.darkRgb);
        }
        if (msg.artDataUrl) {
          spotBg.style.backgroundImage = `url('${msg.artDataUrl}')`;
        } else if (msg.clearArt) {
          spotBg.style.backgroundImage = "";
        }
        updateSpotifyProgress();
      }
    });
    window.chrome.webview.postMessage(JSON.stringify({ type: "overlayReady" }));
  }
})();

window.mountModsView = function (root) {
  function skyArt(c1, c2, c3, stars, ringColor) {
    const starDots = stars
      ? `<circle cx='48' cy='26' r='1.3' fill='#fff' opacity='.9'/><circle cx='120' cy='18' r='1.6' fill='#fff' opacity='.8'/><circle cx='210' cy='34' r='1.2' fill='#fff' opacity='.7'/><circle cx='275' cy='22' r='1.5' fill='#fff' opacity='.9'/><circle cx='85' cy='58' r='1' fill='#fff' opacity='.65'/><circle cx='245' cy='68' r='1.2' fill='#fff' opacity='.75'/>`
      : "";
    const ring = ringColor
      ? `<circle cx='160' cy='86' r='26' fill='${ringColor}' opacity='.88'/><circle cx='160' cy='86' r='44' fill='${ringColor}' opacity='.18'/>`
      : `<circle cx='240' cy='46' r='24' fill='#fde68a' opacity='.9'/><circle cx='240' cy='46' r='42' fill='#fde68a' opacity='.22'/>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0%' stop-color='${c1}'/><stop offset='55%' stop-color='${c2}'/><stop offset='100%' stop-color='${c3}'/></linearGradient></defs><rect width='320' height='180' fill='url(#g)'/>${starDots}${ring}<path d='M0 148 Q80 124 160 144 T320 136 L320 180 L0 180 Z' fill='rgba(8,10,16,0.55)'/><path d='M0 160 Q95 142 195 162 T320 152 L320 180 L0 180 Z' fill='rgba(4,5,9,0.82)'/></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  // Shader modes come from the injected sky shader (im 0..15) + FFlag presets.
  const SKIES = [
    { id: "sky-supernova", mode: 0, title: "Supernova Pillars", desc: "Colossal stellar pillars collapsing into raw cosmic light", img: skyArt("#0b0616", "#2a0f3d", "#f97316", true, "#fdba74"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-cosmic-ocean", mode: 1, title: "Cosmic Ocean", desc: "Liquid nebula waves rolling across a living horizon", img: skyArt("#04101f", "#0b2f52", "#38bdf8", true, "#7dd3fc"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-polar-planet", mode: 2, title: "Polar Planet Aurora", desc: "Frozen world ringed by slow-green planetary aurora", img: skyArt("#050b18", "#12304a", "#34d399", true, "#a7f3d0"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-video", mode: 3, title: "Video Sky", desc: "Live video feed rendered straight onto the skybox", img: skyArt("#111827", "#1f2937", "#6b7280", false, "#e5e7eb"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-spiral-galaxy", mode: 4, title: "Spiral Galaxy", desc: "Rotating spiral arms with dense star cores", img: skyArt("#0a0618", "#312e81", "#818cf8", true, "#c7d2fe"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-aurora-lake", mode: 5, title: "Aurora Lake", desc: "Northern lights mirrored on black glacial water", img: skyArt("#020617", "#134e4a", "#2dd4bf", true, "#99f6e4"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-black-hole", mode: 6, title: "Black Hole", desc: "Accretion disk spiraling into a silent event horizon", img: skyArt("#050505", "#271403", "#f59e0b", true, "#fcd34d"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-sandstorm", mode: 7, title: "Sandstorm Sun", desc: "Burnt amber desert storm swallowing a pale sun", img: skyArt("#1c1206", "#78350f", "#fbbf24", false, "#fde68a"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-sunny-ocean", mode: 8, title: "Sunny Ocean", desc: "Clear tropical noon with glassy water sparkle", img: skyArt("#0c4a6e", "#0ea5e9", "#e0f2fe", false, "#fef9c3"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-blizzard", mode: 9, title: "Winter Blizzard", desc: "Whiteout snowstorm with biting overcast light", img: skyArt("#1e293b", "#64748b", "#e2e8f0", false, "#f8fafc"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-thunderstorm", mode: 10, title: "Thunderstorm RTX", desc: "Lightning-lit storm cells over a bruised sky", img: skyArt("#0b1020", "#1e293b", "#38bdf8", true, "#e0f2fe"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-moon-koi", mode: 11, title: "Moon Koi", desc: "Moonlit koi drifting through deep indigo water-skies", img: skyArt("#080c1d", "#1e1b4b", "#f472b6", true, "#fbcfe8"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-sakura", mode: 12, title: "Sakura Dusk", desc: "Cherry blossom pink fading into twilight violet", img: skyArt("#23112b", "#6b2653", "#f472b6", true, "#fbcfe8"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-synthwave", mode: 13, title: "Synthwave", desc: "Retro magenta grid horizon with warm amber glow", img: skyArt("#180c2e", "#7e1d5f", "#fb923c", true, "#fde047"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-starry-meteors", mode: 14, title: "Starry Night Meteors", desc: "Deep night sky torn open by falling meteors", img: skyArt("#050510", "#111a3a", "#93c5fd", true, "#e0f2fe"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-rain-clouds", mode: 15, title: "Rain Clouds", desc: "Heavy grey cloud deck with steady silver rainfall", img: skyArt("#111827", "#374151", "#9ca3af", false, "#d1d5db"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-aurora-borealis", mode: 5, title: "Aurora Borealis", desc: "Classic green ribbons over starlit peaks", img: skyArt("#020617", "#065f46", "#4ade80", true, "#bbf7d0"), fflags: { FFlagDebugSkyGray: false } },
    { id: "sky-clean-void", mode: -1, title: "Obsidian Void", desc: "Ultra-minimal pure dark sky for maximum FPS and focus", img: skyArt("#050507", "#0a0a0e", "#121218", true, ""), fflags: { FFlagDebugSkyGray: true } }
  ];

  const AVATAR_MODS = [
    { id: "korblox", label: "Korblox Right Leg", desc: "Hide right leg parts and swap to the classic Korblox silhouette (mesh 9598310133)", color: "#5ac8fa" }
  ];

  const WEATHER_MODES = [
    { id: "none", label: "Clear", desc: "No weather effects, dry skies", color: "#a1a1aa" },
    { id: "rain", label: "Rain", desc: "Steady rainfall with screen raindrops and wet lighting", color: "#60a5fa" },
    { id: "heavyrain", label: "Heavy Rain", desc: "Downpour with dense raindrops and dark storm ambient", color: "#3b82f6" },
    { id: "snow", label: "Snow", desc: "Drifting snowflakes with cold blue ambient", color: "#e2e8f0" },
    { id: "blizzard", label: "Blizzard", desc: "Horizontal snow burst with near-white fog", color: "#f8fafc" },
    { id: "thunder", label: "Thunderstorm", desc: "Rain plus periodic lightning flashes across the sky", color: "#facc15" },
    { id: "fog", label: "Dense Fog", desc: "Thick coloured fog rolling through the map", color: "#94a3b8" },
    { id: "petals", label: "Sakura Petals", desc: "Floating pink petals drifting on the wind", color: "#f472b6" },
    { id: "embers", label: "Embers", desc: "Glowing orange embers rising from the ground", color: "#fb923c" }
  ];

  const FOG_COLORS = [
    { id: "white", hex: "#e5e7eb", label: "White" },
    { id: "blue", hex: "#3b82f6", label: "Blue" },
    { id: "purple", hex: "#a855f7", label: "Purple" },
    { id: "green", hex: "#22c55e", label: "Green" },
    { id: "red", hex: "#ef4444", label: "Red" },
    { id: "orange", hex: "#f97316", label: "Orange" },
    { id: "pink", hex: "#ec4899", label: "Pink" },
    { id: "black", hex: "#0a0a0a", label: "Black" }
  ];

  const WORLD_COLORS = [
    { id: "ambient", hex: "#ffffff", label: "Ambient", key: "mod_world_ambient" },
    { id: "outdoor", hex: "#ffffff", label: "Outdoor Ambient", key: "mod_world_outdoor" },
    { id: "colorshift", hex: "#ffffff", label: "Color Shift Top", key: "mod_world_colorshift" },
    { id: "shadow", hex: "#ffffff", label: "Shadow Color", key: "mod_world_shadow" }
  ];

  let activeSub = "sky";
  let searchQuery = "";
  const t = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
  const subtabs = [
    { id: "sky", label: t("subSky"), icon: window.ICONS.photo, color: "#5ac8fa" },
    { id: "avatar", label: t("subAvatar"), icon: window.ICONS.user, color: "#bf5af2" },
    { id: "ambient", label: t("subAmbient"), icon: window.ICONS.sparkles, color: "#ff9f0a" },
    { id: "overlay", label: t("subOverlay"), icon: window.ICONS.squares, color: "#ef4444" },
    { id: "lagswitch", label: t("lagSwitch") === "lagSwitch" ? "Lag Switch" : t("lagSwitch"), icon: window.ICONS.bolt, color: "#f97316" }
  ];

  let lsCfg = window.APP.getJson("leito_lag_switch", {
    enabled: false,
    mode: "toggle",
    durationMs: 450,
    infinite: false,
    allInstances: true,
    sound: true,
    hotkeyVk: 0x70,
    hotkeyName: "F1"
  });
  let lsActive = false;

  function syncLagSwitchHost() {
    window.APP.setJson("leito_lag_switch", lsCfg);
    window.APP.sendHost({
      type: "lagSwitchConfig",
      enabled: Boolean(lsCfg.enabled),
      mode: lsCfg.mode || "toggle",
      durationMs: Number(lsCfg.durationMs) || 450,
      infinite: Boolean(lsCfg.infinite),
      allInstances: lsCfg.allInstances !== false,
      hotkeyVk: Number(lsCfg.hotkeyVk) || 0x70
    });
  }
  syncLagSwitchHost();

  root.innerHTML = "";
  const sidebar = window.APP.mountSidebar({
    container: root,
    title: "Mods",
    sectionIcon: window.ICONS.puzzle,
    storageKey: "leito_mods_sidebar_collapsed",
    items: subtabs,
    activeId: activeSub,
    searchPlaceholder: "Search mods...",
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

  function renderSkyTab() {
    const activeSky = window.APP.get("mod_activeSky", "");
    const list = SKIES.filter((s) => !searchQuery || s.title.toLowerCase().includes(searchQuery) || s.desc.toLowerCase().includes(searchQuery));
    return `
      <div class="pane-wrap-wide pane-enter">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div>
            <h1 class="pane-title" style="margin:0 0 2px;">Custom Sky</h1>
            <div class="item-desc">Choose a custom skybox texture preset to apply in Roblox</div>
          </div>
          ${activeSky ? `<button type="button" class="btn btn-secondary" id="resetSkyBtn">Reset Default</button>` : ""}
        </div>
        ${list.length ? `
          <div class="sgrid">
            ${list.map((sky) => {
              const isOn = activeSky === sky.id;
              return `
                <div class="hub-card sky-card${isOn ? " is-active-sky" : ""}" data-sky-id="${sky.id}">
                  <div class="hub-card-thumb">
                    <img class="hub-thumb-img" src="${sky.img}" alt="${sky.title}">
                    ${isOn ? `<div class="hub-badges"><span class="hub-pill hub-pill-verified">${window.ICONS.checkBadge} Active</span></div>` : ""}
                    <div class="hub-card-dual-actions">
                      <button type="button" class="hub-card-act-btn ${isOn ? "" : "is-primary"}" data-apply-sky="${sky.id}">
                        ${isOn ? window.ICONS.checkBadge : window.ICONS.photo}
                        <span>${isOn ? "Applied" : "Apply Sky"}</span>
                      </button>
                    </div>
                  </div>
                  <div class="hub-card-body">
                    <span class="hub-card-title">${sky.title}</span>
                    <span class="sky-card-desc">${sky.desc}</span>
                  </div>
                </div>`;
            }).join("")}
          </div>` : `
          <div class="custom-section-body" style="padding:36px;text-align:center;color:var(--fg3);">No matching skies found.</div>`}
      </div>`;
  }

  function renderAvatarTab() {
    const map = window.APP.getJson("mod_avatar_map", {});
    return `
      <div class="pane-wrap pane-enter">
        <h1 class="pane-title">Custom Avatar</h1>
        <div class="custom-section">
          <div class="custom-section-title">Client Visual Overrides</div>
          <div class="custom-section-body">
            ${AVATAR_MODS.map((m) => {
              const isOn = Boolean(map[m.id]);
              return `
                <div class="item-row is-clickable" data-av-mod="${m.id}">
                  <div class="item-icon" style="--icon-color:${m.color}">${window.ICONS.user}</div>
                  <div class="item-info">
                    <div class="item-label">${m.label}</div>
                    <div class="item-desc">${m.desc}</div>
                  </div>
                  <div class="item-ctrl">
                    <button type="button" class="switch${isOn ? " is-on" : ""}" aria-pressed="${isOn}"></button>
                  </div>
                </div>`;
            }).join("")}
          </div>
        </div>
      </div>`;
  }

  function renderAmbientTab() {
    const weather = window.APP.get("mod_ambient_weather", "none");
    const fogColor = window.APP.get("mod_ambient_fogColor", "white");
    const fogEnd = window.APP.get("mod_ambient_fog", 10000);
    const brightness = window.APP.get("mod_ambient_brightness", 2);
    const particles = window.APP.get("mod_ambient_particles", false);
    const raindrops = window.APP.get("mod_ambient_raindrops", false);
    const shaderFx = window.APP.get("mod_ambient_shader", false);
    const shadows = window.APP.get("mod_ambient_shadows", false);
    const worldAmbient = window.APP.get("mod_world_ambient", "#ffffff");
    const worldOutdoor = window.APP.get("mod_world_outdoor", "#ffffff");
    const worldShift = window.APP.get("mod_world_colorshift", "#ffffff");
    const worldShadow = window.APP.get("mod_world_shadow", "#ffffff");
    const worldHex = { ambient: worldAmbient, outdoor: worldOutdoor, colorshift: worldShift, shadow: worldShadow };
    const fogHex = (FOG_COLORS.find((c) => c.id === fogColor) || FOG_COLORS[0]).hex;
    return `
      <div class="pane-wrap pane-enter">
        <h1 class="pane-title">Custom Ambient</h1>
        <div class="custom-section">
          <div class="custom-section-title">Weather</div>
          <div class="custom-section-body">
            ${WEATHER_MODES.map((w) => {
              const isOn = weather === w.id;
              return `
                <div class="item-row is-clickable" data-weather="${w.id}">
                  <div class="item-icon" style="--icon-color:${w.color}">${window.ICONS.sparkles}</div>
                  <div class="item-info">
                    <div class="item-label">${w.label}</div>
                    <div class="item-desc">${w.desc}</div>
                  </div>
                  <div class="item-ctrl">
                    ${isOn ? `<span class="rbx-badge">Active</span>` : `<button type="button" class="btn btn-secondary">Apply</button>`}
                  </div>
                </div>`;
            }).join("")}
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">World Color Changer</div>
          <div class="custom-section-body">
            ${WORLD_COLORS.map((c) => `
              <div class="item-row">
                <div class="item-icon" style="--icon-color:${worldHex[c.id]}">${window.ICONS.swatch}</div>
                <div class="item-info">
                  <div class="item-label">${c.label}</div>
                  <div class="item-desc">Override Lighting.${c.label.replace(" ", "")} color in-game</div>
                </div>
                <div class="item-ctrl" style="gap:8px;">
                  <input type="color" data-world-color="${c.id}" value="${worldHex[c.id]}" style="width:34px;height:28px;border:none;background:transparent;cursor:pointer;">
                  <span class="kv-val" data-world-hex="${c.id}" style="font-family:var(--font-mono);font-size:11.5px;">${worldHex[c.id]}</span>
                </div>
              </div>`).join("")}
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">Atmosphere</div>
          <div class="custom-section-body">
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.eye}</div>
              <div class="item-info">
                <div class="item-label">Fog Color</div>
                <div class="item-desc">Distinct colour for atmospheric fog — each choice renders its own hue</div>
              </div>
              <div class="item-ctrl" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:260px;">
                ${FOG_COLORS.map((c) => `
                  <button type="button" data-fog-color="${c.id}" title="${c.label}"
                    style="width:24px;height:24px;border-radius:6px;border:2px solid ${fogColor === c.id ? "var(--accent,#5ac8fa)" : "var(--border)"};background:${c.hex};cursor:pointer;"></button>`).join("")}
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#94a3b8">${window.ICONS.adjustments}</div>
              <div class="item-info">
                <div class="item-label">Fog Distance</div>
                <div class="item-desc">Set atmospheric fog cutoff distance (current tint ${fogHex})</div>
              </div>
              <div class="item-ctrl">
                <input type="range" class="srange" id="ambFogRange" min="100" max="10000" step="100" value="${fogEnd}">
                <span class="range-val" id="ambFogVal">${fogEnd}</span>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#facc15">${window.ICONS.fire}</div>
              <div class="item-info">
                <div class="item-label">Ambient Brightness</div>
                <div class="item-desc">Override global exposure brightness multiplier</div>
              </div>
              <div class="item-ctrl">
                <input type="range" class="srange" id="ambBrightRange" min="0" max="5" step="0.2" value="${brightness}">
                <span class="range-val" id="ambBrightVal">${brightness}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">Effects</div>
          <div class="custom-section-body">
            <div class="item-row is-clickable" id="ambParticlesRow">
              <div class="item-icon" style="--icon-color:#bf5af2">${window.ICONS.sparkles}</div>
              <div class="item-info">
                <div class="item-label">Floating Particles</div>
                <div class="item-desc">Ambient dust and motes floating through the scene</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="switch${particles ? " is-on" : ""}" id="ambParticlesSw"></button>
              </div>
            </div>
            <div class="item-row is-clickable" id="ambRainRow">
              <div class="item-icon" style="--icon-color:#60a5fa">${window.ICONS.eye}</div>
              <div class="item-info">
                <div class="item-label">Screen Raindrops</div>
                <div class="item-desc">Raindrop streaks on the camera lens during rainy weather</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="switch${raindrops ? " is-on" : ""}" id="ambRainSw"></button>
              </div>
            </div>
            <div class="item-row is-clickable" id="ambShaderRow">
              <div class="item-icon" style="--icon-color:#34d399">${window.ICONS.squares}</div>
              <div class="item-info">
                <div class="item-label">Shader Enhancements</div>
                <div class="item-desc">Post-process shader pass: bloom, colour grade and wet-surface sheen</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="switch${shaderFx ? " is-on" : ""}" id="ambShaderSw"></button>
              </div>
            </div>
            <div class="item-row is-clickable" id="ambShadowsRow">
              <div class="item-icon" style="--icon-color:#a855f7">${window.ICONS.squares}</div>
              <div class="item-info">
                <div class="item-label">World Shadows</div>
                <div class="item-desc">Enable or disable dynamic global shadows via FFlags</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="switch${shadows ? " is-on" : ""}" id="ambShadowsSw"></button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderOverlayTab() {
    const enabled = window.APP.get("overlay_enabled");
    const keysOn = window.APP.get("overlay_keystrokes");
    const statsOn = window.APP.get("overlay_stats");
    const spotifyOn = window.APP.get("overlay_spotify");
    const scale = window.APP.get("overlay_scale");
    const opacity = Math.round(Number(window.APP.get("overlay_opacity") || 0.90) * 100);
    const accent = window.APP.get("overlay_accent") || "#ef4444";
    const bgHex = window.APP.get("overlay_bgHex") || "#0e1014";
    const editKeyName = window.APP.get("overlay_editKeyName") || "RightShift";
    return `
      <div class="pane-wrap pane-enter">
        <h1 class="pane-title">${t("overlayTitle")}</h1>
        <div class="custom-section">
          <div class="custom-section-title">${t("subOverlay")}</div>
          <div class="custom-section-body">
            <div class="item-row is-clickable" data-ov-sw="overlay_enabled">
              <div class="item-icon" style="--icon-color:#ef4444">${window.ICONS.squares}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayEnable")}</div>
                <div class="item-desc">${t("overlayEnableDesc")}</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${enabled ? " is-on" : ""}" id="ovSwEnabled"></button></div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#f59e0b">${window.ICONS.key}</div>
              <div class="item-info">
                <div class="item-label">HUD Move Hotkey</div>
                <div class="item-desc">Click and press any key to bind Overlay Edit/Move mode</div>
              </div>
              <div class="item-ctrl" style="gap:8px;">
                <button type="button" class="kb-pill" id="ovHotkeyBtn">${editKeyName}</button>
                <button type="button" class="btn btn-secondary" id="ovToggleEditBtn"${enabled ? "" : " disabled"}>Edit Positions</button>
              </div>
            </div>
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">HUD Widgets</div>
          <div class="custom-section-body">
            <div class="item-row is-clickable" data-ov-sw="overlay_keystrokes">
              <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.bolt}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayKeys")}</div>
                <div class="item-desc">Keyboard cluster (TAB/Q/W/E/R/SHIFT/A/S/D/F/CTRL/Z/X/C/V/SPACE) + Mouse LMB/RMB</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${keysOn ? " is-on" : ""}"></button></div>
            </div>
            <div class="item-row is-clickable" data-ov-sw="overlay_stats">
              <div class="item-icon" style="--icon-color:#ff9f0a">${window.ICONS.roblox}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayStats")}</div>
                <div class="item-desc">Horizontal Leitostrap watermark bar with live FPS, Ping &amp; active game</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${statsOn ? " is-on" : ""}"></button></div>
            </div>
            <div class="item-row is-clickable" data-ov-sw="overlay_spotify">
              <div class="item-icon" style="--icon-color:#1db954">${window.ICONS.musicalNote}</div>
              <div class="item-info">
                <div class="item-label">${t("overlaySpotify")}</div>
                <div class="item-desc">Album cover color card with live track info and playback controls</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${spotifyOn ? " is-on" : ""}"></button></div>
            </div>
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">Colors, Fonts &amp; Animations</div>
          <div class="custom-section-body">
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#ef4444">${window.ICONS.swatch}</div>
              <div class="item-info">
                <div class="item-label">HUD Accent Color</div>
                <div class="item-desc">Highlight color for pressed keys, borders, and Leitostrap watermark</div>
              </div>
              <div class="item-ctrl" style="gap:8px;">
                <input type="color" id="ovAccentPicker" value="${accent}" style="width:34px;height:28px;border:none;background:transparent;cursor:pointer;">
                <span class="kv-val" style="font-family:var(--font-mono);font-size:11.5px;">${accent}</span>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.paintBrush}</div>
              <div class="item-info">
                <div class="item-label">HUD Card Background</div>
                <div class="item-desc">Base background tint for keycaps and telemetry bar</div>
              </div>
              <div class="item-ctrl" style="gap:8px;">
                <input type="color" id="ovBgPicker" value="${bgHex}" style="width:34px;height:28px;border:none;background:transparent;cursor:pointer;">
                <span class="kv-val" style="font-family:var(--font-mono);font-size:11.5px;">${bgHex}</span>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#bf5af2">${window.ICONS.sparkles}</div>
              <div class="item-info">
                <div class="item-label">HUD Animation</div>
                <div class="item-desc">Choose accent animation effect on the overlay</div>
              </div>
              <div class="item-ctrl"><div class="cselect-slot" id="ovAnimSlot"></div></div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.doc}</div>
              <div class="item-info">
                <div class="item-label">HUD Font</div>
                <div class="item-desc">Typography used on Keystrokes, FPS bar, and Spotify card</div>
              </div>
              <div class="item-ctrl"><div class="cselect-slot" id="ovFontSlot"></div></div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#bf5af2">${window.ICONS.sparkles}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayScale")}</div>
                <div class="item-desc">Resize all HUD overlay modules</div>
              </div>
              <div class="item-ctrl">
                <input type="range" class="srange" id="ovScaleRange" min="0.7" max="1.6" step="0.05" value="${scale}">
                <span class="range-val" id="ovScaleVal">${Number(scale).toFixed(2)}x</span>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#64d2ff">${window.ICONS.eye}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayOpacity")}</div>
                <div class="item-desc">Adjust HUD card transparency</div>
              </div>
              <div class="item-ctrl">
                <input type="range" class="srange" id="ovOpRange" min="25" max="100" step="1" value="${opacity}">
                <span class="range-val" id="ovOpVal">${opacity}%</span>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#ef4444">${window.ICONS.arrowPath}</div>
              <div class="item-info">
                <div class="item-label">${t("overlayReset")}</div>
                <div class="item-desc">Restore default screen coordinates for all HUD cards</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="btn btn-secondary" id="ovResetBtn">${t("overlayReset")}</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderComingSoon(title, desc, icon, color) {
    return `
      <div class="pane-wrap pane-enter">
        <h1 class="pane-title">${title}</h1>
        <div class="custom-section-body" style="padding:36px 24px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px;">
          <div class="item-icon" style="--icon-color:${color};width:48px;height:48px;border-radius:14px;">${icon}</div>
          <div style="font-size:16px;font-weight:700;color:var(--fg);">${t("comingSoon") === "comingSoon" ? "Coming Soon" : t("comingSoon")}</div>
          <div style="font-size:12.5px;color:var(--fg3);max-width:420px;line-height:1.55;">${desc}</div>
        </div>
      </div>`;
  }

  function renderLagSwitchTab() {
    return `
      <div class="pane-wrap pane-enter">
        <h1 class="pane-title">Lag Switch</h1>
        <div class="custom-section">
          <div class="custom-section-title" style="display:flex;align-items:center;justify-content:space-between;">
            <span>Process Freeze Control</span>
            <span class="ls-badge${lsActive ? " is-frozen" : ""}" id="lsBadge">${lsActive ? "FROZEN" : (lsCfg.enabled ? "ARMED" : "OFF")}</span>
          </div>
          <div class="custom-section-body">
            <div class="item-row is-clickable" id="lsRowEnabled">
              <div class="item-icon" style="--icon-color:#f97316">${window.ICONS.bolt}</div>
              <div class="item-info">
                <div class="item-label">Enable Lag Switch</div>
                <div class="item-desc">Freeze and unfreeze RobloxPlayerBeta cleanly via hotkey or button</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${lsCfg.enabled ? " is-on" : ""}" id="lsSwEnabled"></button></div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#f59e0b">${window.ICONS.key}</div>
              <div class="item-info">
                <div class="item-label">Trigger Hotkey</div>
                <div class="item-desc">Click and press any key to bind Lag Switch</div>
              </div>
              <div class="item-ctrl" style="gap:8px;">
                <button type="button" class="kb-pill" id="lsHotkeyBtn">${lsCfg.hotkeyName || "F1"}</button>
                <button type="button" class="btn btn-secondary" id="lsManualBtn">${lsActive ? "Unfreeze Roblox" : "Freeze Roblox"}</button>
              </div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.adjustments}</div>
              <div class="item-info">
                <div class="item-label">Activation Mode</div>
                <div class="item-desc">Toggle freezes for the selected duration (or ∞); Hold freezes while key is held</div>
              </div>
              <div class="item-ctrl">
                <div class="seg-group" id="lsModeGroup">
                  <button type="button" class="seg-btn${lsCfg.mode !== "hold" ? " is-on" : ""}" data-ls-mode="toggle">Toggle</button>
                  <button type="button" class="seg-btn${lsCfg.mode === "hold" ? " is-on" : ""}" data-ls-mode="hold">Hold</button>
                </div>
              </div>
            </div>
            <div class="item-row" id="lsDurRow" ${lsCfg.mode === "hold" ? "hidden" : ""}>
              <div class="item-icon" style="--icon-color:#ef4444">${window.ICONS.clock}</div>
              <div class="item-info">
                <div class="item-label">Freeze Duration (ms)</div>
                <div class="item-desc">Adjust duration up to 1000 ms, or enable Infinite (∞)</div>
              </div>
              <div class="item-ctrl" style="gap:10px;">
                <input type="range" class="srange" id="lsDurRange" min="50" max="1000" step="25" value="${lsCfg.durationMs || 450}" ${lsCfg.infinite ? "disabled" : ""}>
                <span class="range-val" id="lsDurVal">${lsCfg.infinite ? "∞" : ((lsCfg.durationMs || 450) + " ms")}</span>
              </div>
            </div>
            <div class="item-row is-clickable" id="lsRowInf" ${lsCfg.mode === "hold" ? "hidden" : ""}>
              <div class="item-icon" style="--icon-color:#bf5af2">${window.ICONS.sparkles}</div>
              <div class="item-info">
                <div class="item-label">Infinite Duration (∞)</div>
                <div class="item-desc">Stay frozen until you press the hotkey again</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${lsCfg.infinite ? " is-on" : ""}" id="lsSwInf"></button></div>
            </div>
            <div class="item-row is-clickable" id="lsRowAll">
              <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.squares}</div>
              <div class="item-info">
                <div class="item-label">All Roblox Instances</div>
                <div class="item-desc">Freeze every running RobloxPlayerBeta process at once</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${lsCfg.allInstances !== false ? " is-on" : ""}" id="lsSwAll"></button></div>
            </div>
            <div class="item-row is-clickable" id="lsRowSound">
              <div class="item-icon" style="--icon-color:#64d2ff">${window.ICONS.musicalNote}</div>
              <div class="item-info">
                <div class="item-label">Sound Feedback</div>
                <div class="item-desc">Play a subtle sound when Lag Switch activates or releases</div>
              </div>
              <div class="item-ctrl"><button type="button" class="switch${lsCfg.sound !== false ? " is-on" : ""}" id="lsSwSound"></button></div>
            </div>
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#facc15">${window.ICONS.flag}</div>
              <div class="item-info">
                <div class="item-label">Lag Switch FFlag</div>
                <div class="item-desc">Add DFIntMaxMissedWorldStepsRemembered = 1000 to FFlag Editor</div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="btn btn-primary" id="lsAddFFlagBtn">Add FFlag</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderBody() {
    if (activeSub === "sky") {
      body.innerHTML = renderComingSoon(t("subSky"), "Custom Skyboxes & shaders are coming soon in a future update.", window.ICONS.photo, "#5ac8fa");
      return;
    }
    if (activeSub === "avatar") {
      body.innerHTML = renderComingSoon(t("subAvatar"), "Custom Avatar modifications are coming soon in a future update.", window.ICONS.user, "#bf5af2");
      return;
    }
    if (activeSub === "ambient") {
      body.innerHTML = renderComingSoon(t("subAmbient"), "Custom Ambient, Weather & Fog presets are coming soon in a future update.", window.ICONS.sparkles, "#ff9f0a");
      return;
    }
    if (activeSub === "lagswitch") {
      body.innerHTML = renderLagSwitchTab();
      const swEn = body.querySelector("#lsSwEnabled");
      const rowEn = body.querySelector("#lsRowEnabled");
      const hkBtn = body.querySelector("#lsHotkeyBtn");
      const manBtn = body.querySelector("#lsManualBtn");
      const durRange = body.querySelector("#lsDurRange");
      const durVal = body.querySelector("#lsDurVal");
      const durRow = body.querySelector("#lsDurRow");
      const rowInf = body.querySelector("#lsRowInf");
      const swInf = body.querySelector("#lsSwInf");
      const rowAll = body.querySelector("#lsRowAll");
      const swAll = body.querySelector("#lsSwAll");
      const rowSnd = body.querySelector("#lsRowSound");
      const swSnd = body.querySelector("#lsSwSound");
      const badge = body.querySelector("#lsBadge");

      const refreshBadge = () => {
        if (badge) {
          badge.textContent = lsActive ? "FROZEN" : (lsCfg.enabled ? "ARMED" : "OFF");
          badge.classList.toggle("is-frozen", lsActive);
        }
        if (manBtn) manBtn.textContent = lsActive ? "Unfreeze Roblox" : "Freeze Roblox";
      };

      if (rowEn && swEn) {
        rowEn.addEventListener("click", () => {
          lsCfg.enabled = !lsCfg.enabled;
          swEn.classList.toggle("is-on", lsCfg.enabled);
          syncLagSwitchHost();
          refreshBadge();
        });
      }
      if (hkBtn) {
        hkBtn.addEventListener("click", () => {
          hkBtn.textContent = "Press key...";
          const onKey = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            window.removeEventListener("keydown", onKey, true);
            if (ev.key === "Escape") { hkBtn.textContent = lsCfg.hotkeyName || "F1"; return; }
            lsCfg.hotkeyVk = ev.keyCode || 0x70;
            lsCfg.hotkeyName = ev.code || ev.key || "F1";
            hkBtn.textContent = lsCfg.hotkeyName;
            syncLagSwitchHost();
          };
          window.addEventListener("keydown", onKey, true);
        });
      }
      if (manBtn) {
        manBtn.addEventListener("click", () => {
          window.APP.sendHost({ type: "lagSwitchTrigger", freeze: !lsActive });
        });
      }
      body.querySelectorAll("[data-ls-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          lsCfg.mode = btn.dataset.lsMode;
          body.querySelectorAll("[data-ls-mode]").forEach((b) => b.classList.toggle("is-on", b === btn));
          if (durRow) durRow.hidden = lsCfg.mode === "hold";
          if (rowInf) rowInf.hidden = lsCfg.mode === "hold";
          syncLagSwitchHost();
        });
      });
      if (durRange) {
        durRange.addEventListener("input", () => {
          lsCfg.durationMs = Number(durRange.value) || 450;
          if (durVal) durVal.textContent = lsCfg.infinite ? "∞" : `${lsCfg.durationMs} ms`;
          syncLagSwitchHost();
        });
      }
      if (rowInf && swInf) {
        rowInf.addEventListener("click", () => {
          lsCfg.infinite = !lsCfg.infinite;
          swInf.classList.toggle("is-on", lsCfg.infinite);
          if (durRange) durRange.disabled = lsCfg.infinite;
          if (durVal) durVal.textContent = lsCfg.infinite ? "∞" : `${lsCfg.durationMs} ms`;
          syncLagSwitchHost();
        });
      }
      if (rowAll && swAll) {
        rowAll.addEventListener("click", () => {
          lsCfg.allInstances = lsCfg.allInstances === false;
          swAll.classList.toggle("is-on", lsCfg.allInstances);
          syncLagSwitchHost();
        });
      }
      if (rowSnd && swSnd) {
        rowSnd.addEventListener("click", () => {
          lsCfg.sound = lsCfg.sound === false;
          swSnd.classList.toggle("is-on", lsCfg.sound);
          window.APP.setJson("leito_lag_switch", lsCfg);
        });
      }
      const addFfBtn = body.querySelector("#lsAddFFlagBtn");
      if (addFfBtn) {
        addFfBtn.addEventListener("click", () => {
          const files = window.APP.getJson("leito_editor_files", { FFlags: { "FFlag-1.json": "{\n}" }, Presets: {} });
          if (!files.FFlags || typeof files.FFlags !== "object") files.FFlags = { "FFlag-1.json": "{\n}" };
          const key = files.FFlags["FFlag-1.json"] != null ? "FFlag-1.json" : (Object.keys(files.FFlags)[0] || "FFlag-1.json");
          let obj = {};
          try { obj = JSON.parse(files.FFlags[key] || "{}"); } catch { obj = {}; }
          obj.DFIntMaxMissedWorldStepsRemembered = "1000";
          files.FFlags[key] = JSON.stringify(obj, null, 2);
          window.APP.setJson("leito_editor_files", files);
          window.APP.sendHost({ type: "saveEditorFiles", files });
          window.APP.notifyFFlagsChanged();
          window.APP.syncClientSettingsToHost();
          window.dispatchEvent(new CustomEvent("leito:editor-reload"));
          if (window.SOUNDS) window.SOUNDS.play("success");
          window.APP.toast("Lag Switch FFlag", "Added DFIntMaxMissedWorldStepsRemembered: 1000", "success");
        });
      }
      return;
    }
    body.innerHTML = renderOverlayTab();

    if (activeSub === "sky") {
      const rst = body.querySelector("#resetSkyBtn");
      if (rst) {
        rst.addEventListener("click", () => {
          window.APP.set("mod_activeSky", "");
          window.APP.set("mod_activeSkyMode", -1);
          window.APP.sendHost({ type: "setSkyMode", mode: -1, id: "" });
          window.APP.syncClientSettingsToHost();
          if (window.SOUNDS) window.SOUNDS.play("click");
          window.APP.toast("Custom Sky", "Restored default Roblox skybox", "info");
          renderBody();
        });
      }
      body.querySelectorAll("[data-apply-sky]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const sky = SKIES.find((s) => s.id === btn.dataset.applySky);
          if (!sky) return;
          window.APP.set("mod_activeSky", sky.id);
          window.APP.set("mod_activeSkyMode", sky.mode);
          window.APP.sendHost({ type: "setSkyMode", mode: sky.mode, id: sky.id });
          window.APP.syncClientSettingsToHost();
          if (window.SOUNDS) window.SOUNDS.play("success");
          window.APP.toast("Sky Applied", `${sky.title} equipped`, "success");
          renderBody();
        });
      });
    }

    if (activeSub === "avatar") {
      body.querySelectorAll("[data-av-mod]").forEach((row) => {
        row.addEventListener("click", () => {
          const id = row.dataset.avMod;
          const map = window.APP.getJson("mod_avatar_map", {});
          map[id] = !map[id];
          window.APP.setJson("mod_avatar_map", map);
          window.APP.sendHost({ type: "setAvatarMod", mod: id, value: map[id] });
          if (window.SOUNDS) window.SOUNDS.play(map[id] ? "toggleOn" : "toggleOff");
          window.APP.toast("Custom Avatar", `Korblox ${map[id] ? "enabled" : "disabled"}`, map[id] ? "success" : "info");
          renderBody();
        });
      });
    }

    if (activeSub === "ambient") {
      body.querySelectorAll("[data-weather]").forEach((row) => {
        row.addEventListener("click", () => {
          const id = row.dataset.weather;
          window.APP.set("mod_ambient_weather", id);
          window.APP.set("mod_ambient_preset", id === "none" ? "default" : "custom");
          window.APP.sendHost({ type: "setWeather", value: id });
          window.APP.syncClientSettingsToHost();
          if (window.SOUNDS) window.SOUNDS.play("success");
          const w = WEATHER_MODES.find((x) => x.id === id);
          window.APP.toast("Custom Ambient", `Weather: ${w ? w.label : id}`, "success");
          renderBody();
        });
      });

      body.querySelectorAll("[data-fog-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.fogColor;
          window.APP.set("mod_ambient_fogColor", id);
          const hex = (FOG_COLORS.find((c) => c.id === id) || FOG_COLORS[0]).hex;
          window.APP.set("mod_ambient_fogHex", hex);
          window.APP.sendHost({ type: "setFogColor", value: hex });
          if (window.SOUNDS) window.SOUNDS.play("click");
          renderBody();
        });
      });

      body.querySelectorAll("[data-world-color]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const id = inp.dataset.worldColor;
          const meta = WORLD_COLORS.find((c) => c.id === id);
          if (!meta) return;
          window.APP.set(meta.key, inp.value);
          const hexEl = body.querySelector(`[data-world-hex="${id}"]`);
          if (hexEl) hexEl.textContent = inp.value;
          const iconEl = inp.closest(".item-row")?.querySelector(".item-icon");
          if (iconEl) iconEl.style.setProperty("--icon-color", inp.value);
          window.APP.sendHost({ type: "setWorldColor", target: id, value: inp.value });
        });
        inp.addEventListener("change", () => {
          window.APP.syncClientSettingsToHost();
        });
      });

      const fg = body.querySelector("#ambFogRange");
      const fv = body.querySelector("#ambFogVal");
      if (fg) {
        fg.addEventListener("input", () => {
          window.APP.set("mod_ambient_fog", Number(fg.value));
          if (fv) fv.textContent = fg.value;
          window.APP.sendHost({ type: "setFogDistance", value: Number(fg.value) });
        });
      }

      const br = body.querySelector("#ambBrightRange");
      const bv = body.querySelector("#ambBrightVal");
      if (br) {
        br.addEventListener("input", () => {
          window.APP.set("mod_ambient_brightness", Number(br.value));
          if (bv) bv.textContent = br.value;
          window.APP.sendHost({ type: "setBrightness", value: Number(br.value) });
        });
      }

      const bindToggle = (rowId, swId, key, hostMsg) => {
        const row = body.querySelector(rowId);
        if (!row) return;
        row.addEventListener("click", () => {
          const next = !window.APP.get(key, false);
          window.APP.set(key, next);
          window.APP.sendHost({ type: hostMsg, value: next });
          if (window.SOUNDS) window.SOUNDS.play(next ? "toggleOn" : "toggleOff");
          renderBody();
        });
        void swId;
      };
      bindToggle("#ambParticlesRow", "#ambParticlesSw", "mod_ambient_particles", "setParticles");
      bindToggle("#ambRainRow", "#ambRainSw", "mod_ambient_raindrops", "setRaindrops");
      bindToggle("#ambShaderRow", "#ambShaderSw", "mod_ambient_shader", "setShaderFx");

      const shRow = body.querySelector("#ambShadowsRow");
      if (shRow) {
        shRow.addEventListener("click", () => {
          const next = !window.APP.get("mod_ambient_shadows", false);
          window.APP.set("mod_ambient_shadows", next);
          window.APP.syncClientSettingsToHost();
          renderBody();
        });
      }
    }

    if (activeSub === "overlay") {
      let localEdit = false;
      body.querySelectorAll("[data-ov-sw]").forEach((row) => {
        row.addEventListener("click", () => {
          const key = row.dataset.ovSw;
          const next = !window.APP.get(key);
          window.APP.set(key, next);
          window.APP.syncOverlayToHost();
          renderBody();
        });
      });
      const hkBtn = body.querySelector("#ovHotkeyBtn");
      if (hkBtn) {
        hkBtn.addEventListener("click", () => {
          hkBtn.classList.add("is-recording");
          hkBtn.textContent = "Press a key...";
          const onKey = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            window.removeEventListener("keydown", onKey, true);
            hkBtn.classList.remove("is-recording");
            const codeMap = {
              ShiftRight: [161, "RightShift"],
              ShiftLeft: [160, "LeftShift"],
              ControlRight: [163, "RightCtrl"],
              ControlLeft: [162, "LeftCtrl"],
              AltRight: [165, "RightAlt"],
              AltLeft: [164, "LeftAlt"],
              Insert: [45, "Insert"],
              Home: [36, "Home"],
              Delete: [46, "Delete"],
              End: [35, "End"]
            };
            const mapped = codeMap[ev.code];
            const vk = mapped ? mapped[0] : (ev.keyCode || 161);
            const label = mapped ? mapped[1] : (ev.key && ev.key.length === 1 ? ev.key.toUpperCase() : (ev.code || ev.key || "RightShift"));
            window.APP.set("overlay_editVk", vk);
            window.APP.set("overlay_editKeyName", label);
            hkBtn.textContent = label;
            window.APP.syncOverlayToHost();
            window.APP.toast("HUD Hotkey", `Bound move toggle to ${label}`, "success");
          };
          window.addEventListener("keydown", onKey, true);
        });
      }

      const accPick = body.querySelector("#ovAccentPicker");
      if (accPick) {
        accPick.addEventListener("input", () => {
          window.APP.set("overlay_accent", accPick.value);
          if (accPick.nextElementSibling) accPick.nextElementSibling.textContent = accPick.value;
          window.APP.syncOverlayToHost();
        });
      }

      const bgPick = body.querySelector("#ovBgPicker");
      if (bgPick) {
        bgPick.addEventListener("input", () => {
          window.APP.set("overlay_bgHex", bgPick.value);
          if (bgPick.nextElementSibling) bgPick.nextElementSibling.textContent = bgPick.value;
          window.APP.syncOverlayToHost();
        });
      }

      const animSlot = body.querySelector("#ovAnimSlot");
      if (animSlot) {
        const csAnim = window.APP.createCustomSelect({
          options: [
            { value: "pulse", label: "Pulse Glow" },
            { value: "rainbow", label: "RGB Rainbow" },
            { value: "slide", label: "Slide Accent" },
            { value: "none", label: "Static (None)" }
          ],
          value: window.APP.get("overlay_anim") || "pulse",
          width: "152px",
          onChange: (val) => {
            window.APP.set("overlay_anim", val);
            window.APP.syncOverlayToHost();
          }
        });
        animSlot.replaceWith(csAnim);
      }

      const fontSlot = body.querySelector("#ovFontSlot");
      if (fontSlot) {
        const csFont = window.APP.createCustomSelect({
          options: ["Segoe UI", "Consolas", "Bahnschrift", "Arial", "Verdana", "Trebuchet MS"].map((f) => ({ value: f, label: f })),
          value: window.APP.get("overlay_font") || "Segoe UI",
          width: "152px",
          onChange: (val) => {
            window.APP.set("overlay_font", val);
            window.APP.syncOverlayToHost();
          }
        });
        fontSlot.replaceWith(csFont);
      }

      const editBtn = body.querySelector("#ovToggleEditBtn");
      if (editBtn) {
        editBtn.addEventListener("click", () => {
          localEdit = !localEdit;
          window.APP.sendHost({ type: "overlayToggleEdit", editMode: localEdit });
          const curK = window.APP.get("overlay_editKeyName") || "RightShift";
          editBtn.textContent = localEdit ? `Lock (${curK})` : "Edit Positions";
        });
      }
      const scR = body.querySelector("#ovScaleRange");
      const scV = body.querySelector("#ovScaleVal");
      if (scR) {
        scR.addEventListener("input", () => {
          window.APP.set("overlay_scale", Number(scR.value));
          if (scV) scV.textContent = `${Number(scR.value).toFixed(2)}x`;
          window.APP.syncOverlayToHost();
        });
      }
      const opR = body.querySelector("#ovOpRange");
      const opV = body.querySelector("#ovOpVal");
      if (opR) {
        opR.addEventListener("input", () => {
          window.APP.set("overlay_opacity", Number(opR.value) / 100);
          if (opV) opV.textContent = `${opR.value}%`;
          window.APP.syncOverlayToHost();
        });
      }
      const rstBtn = body.querySelector("#ovResetBtn");
      if (rstBtn) {
        rstBtn.addEventListener("click", () => {
          window.APP.sendHost({ type: "overlayResetPos" });
          window.APP.toast("Overlay", "HUD widget positions reset", "info");
        });
      }
    }
  }

    renderBody();
    window.addEventListener("leito:lag-switch-state", (e) => {
      lsActive = Boolean(e.detail);
      if (activeSub === "lagswitch") renderBody();
      if (lsCfg.sound !== false && window.SOUNDS) {
        window.SOUNDS.play(lsActive ? "toggleOn" : "toggleOff");
      }
    });
    window.addEventListener("leito:language-changed", () => {
      renderBody();
    });
    return {
    onShow() {
      sidebar.repositionPill();
    }
  };
};

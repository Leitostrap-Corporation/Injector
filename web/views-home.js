window.mountHomeView = function (root, navigateToTab) {
  let activeSub = "overview";
  let rouletteSpinning = false;

  const subtabs = [
    { id: "event", label: "Event", icon: window.ICONS.candy, color: "#f472b6" },
    { id: "overview", label: "Overview", icon: window.ICONS.squares, color: "#5ac8fa" },
    { id: "account", label: "Dashboard", icon: window.ICONS.user, color: "#30d158" },
    { id: "continue", label: "Continue", icon: window.ICONS.play, color: "#ff9f0a" }
  ];
  const links = [
    { id: "discord", label: "Discord", sub: "Join our community", icon: window.ICONS.discord, color: "#5865f2" },
    { id: "youtube", label: "YouTube", sub: "Watch showcases", icon: window.ICONS.youtube, color: "#ff453a" }
  ];

  root.innerHTML = "";
  const sidebar = window.APP.mountSidebar({
    container: root,
    title: "Home",
    sectionIcon: window.ICONS.home,
    storageKey: "leito_home_sidebar_collapsed",
    items: subtabs,
    bottomLinks: links,
    activeId: activeSub,
    onSelect: (id) => {
      activeSub = id;
      renderBody(false);
    }
  });

  sidebar.el.querySelectorAll(".sb-link-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.link;
      if (target === "discord") {
        window.APP.sendHost({ type: "discord" });
        window.APP.toast("Discord", "Opening Discord invite...", "info");
      } else if (target === "youtube") {
        window.APP.sendHost({ type: "youtube" });
        window.APP.toast("YouTube", "Opening YouTube...", "info");
      }
    });
  });

  const body = document.createElement("div");
  body.className = "section-body";
  root.appendChild(body);
  window.APP.attachSmoothScroll(body);

  function openOffsetsDatabaseModal() {
    const data = window.APP.offsetsData;
    const items = data.items || [];
    let query = "";

    function renderRowsHtml() {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? items.filter((x) => x.name.toLowerCase().includes(q) || x.offset.toLowerCase().includes(q))
        : items;
      const slice = filtered.slice(0, 120);
      if (!slice.length) {
        return `<div style="padding:26px;text-align:center;color:var(--fg3);font-size:12.5px;">No matching offsets found.</div>`;
      }
      return slice.map((x) => `
        <div class="db-off-row" data-copy="${x.name} = ${x.offset}">
          <span class="db-off-name">${x.name}</span>
          <span class="db-off-hex">${x.offset}</span>
        </div>`).join("");
    }

    window.APP.openModal({
      title: "FFlags Offsets Database",
      subtitle: `${items.length.toLocaleString()} offsets · Client ${data.clientVersion || window.APP.robloxVersion}`,
      bodyHtml: `
        <div class="db-off-wrap">
          <div class="sb-search-box" style="margin-bottom:10px;">
            <span class="sb-search-ico">${window.ICONS.search}</span>
            <input type="text" class="sb-search-input" id="dbOffSearch" placeholder="Search 15,000+ FFlag offsets..." autocomplete="off">
          </div>
          <div class="db-off-list" id="dbOffList">${renderRowsHtml()}</div>
        </div>`,
      footerHtml: `<button type="button" class="btn btn-secondary" id="dbOffReload">${window.ICONS.arrowPath}<span>Reload</span></button><button type="button" class="btn btn-primary" id="dbOffClose">Close</button>`,
      onMount(m) {
        const shell = m.querySelector(".modal-shell");
        if (shell) shell.classList.add("is-wide");
        const inp = m.querySelector("#dbOffSearch");
        const list = m.querySelector("#dbOffList");
        window.APP.attachSmoothScroll(list);
        const wireCopy = () => {
          list.querySelectorAll(".db-off-row").forEach((r) => {
            r.addEventListener("click", () => {
              if (navigator.clipboard) navigator.clipboard.writeText(r.dataset.copy).catch(() => {});
              window.APP.toast("Copied Offset", r.dataset.copy, "info");
            });
          });
        };
        wireCopy();
        inp.addEventListener("input", () => {
          query = inp.value;
          list.innerHTML = renderRowsHtml();
          wireCopy();
        });
        m.querySelector("#dbOffReload").addEventListener("click", () => {
          window.APP.sendHost({ type: "getOffsetsFFlags" });
          window.APP.toast("Offsets", "Reloading FFlags.hpp...", "info");
        });
        m.querySelector("#dbOffClose").addEventListener("click", window.APP.closeModal);
      }
    });
  }

  function openEngineOffsetsDatabaseModal() {
    const data = window.APP.offsetsData;
    const items = data.engineItems || [];
    let query = "";

    function renderRowsHtml() {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? items.filter((x) => x.name.toLowerCase().includes(q) || x.offset.toLowerCase().includes(q))
        : items;
      const slice = filtered.slice(0, 180);
      if (!slice.length) {
        return `<div style="padding:26px;text-align:center;color:var(--fg3);font-size:12.5px;">No matching offsets found.</div>`;
      }
      return slice.map((x) => `
        <div class="db-off-row" data-copy="${x.name} = ${x.offset}">
          <span class="db-off-name">${x.name}</span>
          <span class="db-off-hex">${x.offset}</span>
        </div>`).join("");
    }

    window.APP.openModal({
      title: "Engine Offsets Database",
      subtitle: `${items.length.toLocaleString()} offsets · Client ${data.clientVersion || window.APP.robloxVersion}`,
      bodyHtml: `
        <div class="db-off-wrap">
          <div class="sb-search-box" style="margin-bottom:10px;">
            <span class="sb-search-ico">${window.ICONS.search}</span>
            <input type="text" class="sb-search-input" id="dbEngSearch" placeholder="Search Lighting, Sky, DataModel offsets..." autocomplete="off">
          </div>
          <div class="db-off-list" id="dbEngList">${renderRowsHtml()}</div>
        </div>`,
      footerHtml: `<button type="button" class="btn btn-secondary" id="dbEngReload">${window.ICONS.arrowPath}<span>Reload</span></button><button type="button" class="btn btn-primary" id="dbEngClose">Close</button>`,
      onMount(m) {
        const shell = m.querySelector(".modal-shell");
        if (shell) shell.classList.add("is-wide");
        const inp = m.querySelector("#dbEngSearch");
        const list = m.querySelector("#dbEngList");
        window.APP.attachSmoothScroll(list);
        const wireCopy = () => {
          list.querySelectorAll(".db-off-row").forEach((r) => {
            r.addEventListener("click", () => {
              if (navigator.clipboard) navigator.clipboard.writeText(r.dataset.copy).catch(() => {});
              window.APP.toast("Copied Offset", r.dataset.copy, "info");
            });
          });
        };
        wireCopy();
        inp.addEventListener("input", () => {
          query = inp.value;
          list.innerHTML = renderRowsHtml();
          wireCopy();
        });
        m.querySelector("#dbEngReload").addEventListener("click", () => {
          window.APP.sendHost({ type: "getOffsetsFFlags" });
          window.APP.toast("Offsets", "Reloading Offsets.hpp...", "info");
        });
        m.querySelector("#dbEngClose").addEventListener("click", window.APP.closeModal);
      }
    });
  }

  function renderOverview() {
    const offsets = window.APP.offsetsData;
    const loadedCount = offsets.count > 0 ? offsets.count : window.APP.fflagCount;
    const rbxVer = window.APP.robloxVersion;
    return `
      <div class="pane-wrap pane-enter">
        <div class="custom-section">
          <div class="custom-section-title">Offsets</div>
          <div class="custom-section-body">
            <div class="kv-row">
              <div class="kv-left">
                <div class="item-icon" style="--icon-color:#5ac8fa">${window.ICONS.flag}</div>
                <div>
                  <div class="kv-label" id="homeFFlagLabel">FFlags Loaded: ${offsets.loading && !offsets.count ? "Loading..." : loadedCount.toLocaleString()}</div>
                  <div class="kv-sub" id="homeOffsetsSub">${offsets.clientVersion ? `Synced · ${offsets.clientVersion}` : "Latest Offsets Database"}</div>
                </div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="btn btn-secondary btn-icon-only" id="btnReloadOffsets" title="Reload Offsets" aria-label="Reload Offsets">
                  ${window.ICONS.arrowPath}
                </button>
                <button type="button" class="btn btn-primary" id="btnOpenOffsetsDb">
                  ${window.ICONS.database}
                  <span>DataBase</span>
                </button>
              </div>
            </div>
            <div class="kv-row">
              <div class="kv-left">
                <div class="item-icon" style="--icon-color:#30d158">${window.ICONS.adjustments}</div>
                <div>
                  <div class="kv-label" id="homeOffsetsCountLabel">Offsets Loaded: ${offsets.loading && !offsets.engineCount ? "Loading..." : (offsets.engineCount || 0).toLocaleString()}</div>
                  <div class="kv-sub">${offsets.clientVersion ? `Engine Offsets · ${offsets.clientVersion}` : "Roblox Engine Offsets"}</div>
                </div>
              </div>
              <div class="item-ctrl">
                <button type="button" class="btn btn-secondary btn-icon-only" id="btnReloadEngineOffsets" title="Reload Offsets" aria-label="Reload Offsets">
                  ${window.ICONS.arrowPath}
                </button>
                <button type="button" class="btn btn-primary" id="btnOpenEngineOffsetsDb">
                  ${window.ICONS.database}
                  <span>DataBase</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="custom-section">
          <div class="custom-section-title">Version</div>
          <div class="custom-section-body">
            <div class="kv-row">
              <div class="kv-left">
                <div class="kv-logo-box"><img src="assets/logo.png" alt="Leitostrap"></div>
                <span class="kv-label">Leitostrap</span>
              </div>
              <span class="kv-val">V8.0.1</span>
            </div>
            <div class="kv-row">
              <div class="kv-left">
                <div class="kv-rbx-ico">${window.ICONS.roblox}</div>
                <span class="kv-label">Latest Roblox</span>
              </div>
              <span class="kv-val" id="homeRobloxVersion">${rbxVer}</span>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderAccount() {
    const acc = window.APP.getJson("leito_account", { signedIn: false, username: "", globalName: "", email: "", id: "" });
    const signed = Boolean(acc && acc.signedIn && (acc.globalName || acc.username));
    const displayName = signed ? (acc.globalName || acc.username) : "Not signed in";
    const usage = window.COSMETICS.getUsageStats();
    const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const wMins = Array.isArray(usage.weeklyMinutes) && usage.weeklyMinutes.length === 7 ? usage.weeklyMinutes : [0, 0, 0, 0, 0, 0, 0];
    const maxMin = Math.max(10, ...wMins);
    const peakIdx = wMins.indexOf(Math.max(...wMins));
    const st = window.COSMETICS.getState();

    return `
      <div class="pane-wrap pane-enter">
        <div class="dash-hero-card">
          <div class="dash-hero-left">
            <div id="dashAvatarWrap">${window.COSMETICS.renderAvatarHtml(acc, 68)}</div>
            <div class="dash-hero-meta">
              <div class="dash-hero-name streamer-blur" id="dashDisplayName"></div>
              <div class="dash-hero-sub">
                ${signed ? `<span>@${acc.username}</span><span>·</span>` : ""}
                <span class="streamer-blur">${acc.email || (signed ? "Discord Connected" : "Sign in to link email")}</span>
              </div>
              <div class="dash-hero-pills">
                <span class="dash-pill">${window.ICONS.candy}<span>${st.candies} Candies</span></span>
                <span class="dash-pill">${window.ICONS.clock}<span>${window.COSMETICS.formatMinutes(usage.totalMinutes)} Total</span></span>
                ${acc.id ? `<span class="dash-pill streamer-blur">ID ${acc.id}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="dash-hero-actions">
            ${!signed ? `<button type="button" class="btn btn-primary" id="accDiscordSignIn">${window.ICONS.discord}<span>Sign in</span></button>` : ""}
            <button type="button" class="btn btn-secondary" id="btnCustomizeProfile">
              ${window.ICONS.sparkles}
              <span>Customize</span>
            </button>
          </div>
        </div>

        <div class="custom-section">
          <div class="custom-section-title">Weekly Activity</div>
          <div class="custom-section-body" style="padding:16px 18px;">
            <div class="dash-week-top">
              <div>
                <div class="item-label">Most Active Day: ${weekDays[peakIdx]} (${window.COSMETICS.formatMinutes(wMins[peakIdx])})</div>
                <div class="item-desc">Today: ${window.COSMETICS.formatMinutes(usage.todayMinutes)} · Total: ${window.COSMETICS.formatMinutes(usage.totalMinutes)}</div>
              </div>
            </div>
            <div class="dash-week-chart">
              ${weekDays.map((d, idx) => {
                const m = wMins[idx] || 0;
                const pct = Math.max(8, Math.round((m / maxMin) * 100));
                return `
                  <div class="dash-bar-col${idx === peakIdx ? " is-peak" : ""}">
                    <span class="dash-bar-val">${window.COSMETICS.formatMinutes(m)}</span>
                    <div class="dash-bar-track"><div class="dash-bar-fill" style="height:${pct}%"></div></div>
                    <span class="dash-bar-lbl">${d}</span>
                  </div>`;
              }).join("")}
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderEvent(noAnim) {
    window.COSMETICS.ensure24hReset();
    const st = window.COSMETICS.getState();
    const unlockedUntilDay = window.COSMETICS.getUnlockedAdventDay ? window.COSMETICS.getUnlockedAdventDay() : 25;
    const resetTimer = window.COSMETICS.getResetCountdown();

    const rouletteItems = [];
    for (let rep = 0; rep < 4; rep += 1) {
      window.COSMETICS.ROULETTE_POOL.forEach((p) => rouletteItems.push(p));
    }

    return `
      <div class="pane-wrap-wide ${noAnim ? "no-pane-anim" : "pane-enter"}">
        <div class="ev-top-banner">
          <div>
            <h1 class="pane-title" style="margin:0 0 4px;">Christmas Event</h1>
            <div class="item-desc">Unlock festive frames, Christmas name effects, and spin the Candy Roulette until Dec 25</div>
          </div>
          <div class="ev-candy-pill">
            ${window.ICONS.candy}
            <span id="evCandyCount">${st.candies} Candies</span>
          </div>
        </div>

        <div class="custom-section">
          <div class="custom-section-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>Advent Calendar (Dec 1 – Dec 25)</span>
            <button type="button" class="btn btn-primary" id="btnClaimAllAdvent" style="height:26px;padding:0 12px;font-size:11.5px;">${window.I18N ? window.I18N.t("claimAll") : "Claim All"}</button>
          </div>
          <div class="custom-section-body">
            <div class="advent-strip" id="adventStrip">
              ${window.COSMETICS.ADVENT_REWARDS.map((item) => {
                const claimed = st.claimedAdvent.includes(item.day);
                const available = item.day <= unlockedUntilDay;
                const ico = item.type === "candy" ? window.ICONS.candy : item.type === "frame" ? window.ICONS.sparkles : window.ICONS.gift;
                return `
                  <div class="advent-card${claimed ? " is-claimed" : available ? " is-ready" : " is-locked"}">
                    <div class="advent-day">Day ${item.day}</div>
                    <div class="advent-ico">${ico}</div>
                    <div class="advent-title">${item.title}</div>
                    <div class="advent-sub">${item.sub}</div>
                    ${claimed
                      ? `<span class="advent-btn is-done">${window.ICONS.check}<span>Claimed</span></span>`
                      : available
                        ? `<button type="button" class="btn btn-primary advent-btn" data-claim-day="${item.day}">Claim</button>`
                        : `<span class="advent-btn is-wait">Dec ${item.day}</span>`}
                  </div>`;
              }).join("")}
            </div>
          </div>
        </div>

        <div class="custom-section">
          <div class="custom-section-title">New Year's Eve Exclusive Gift · Dec 31 Only</div>
          <div class="custom-section-body">
            <div class="item-row">
              <div class="item-icon" style="--icon-color:#facc15">${window.ICONS.gift}</div>
              <div class="item-info">
                <div class="item-label">New Year Eclipse Bundle (Frame + 2027 Royal Eve Name + 250 Candies)</div>
                <div class="item-desc">${window.COSMETICS.isDec31Today() ? "Unlocked today only (Dec 31)! Claim your exclusive New Year bundle." : "Available exclusively on December 31."}</div>
              </div>
              <div class="item-ctrl">
                ${st.claimedDec31
                  ? `<span class="rbx-badge">Claimed</span>`
                  : window.COSMETICS.isDec31Today()
                    ? `<button type="button" class="btn btn-primary" id="btnClaimDec31">Claim Gift</button>`
                    : `<span class="rbx-badge">Dec 31 Only</span>`}
              </div>
            </div>
          </div>
        </div>

        <div class="custom-section">
          <div class="custom-section-title" style="display:flex;align-items:center;justify-content:space-between;">
            <span>Missions (24h Cycle)</span>
            <span id="evMissionTimer" style="font-family:var(--font-mono);color:var(--fg2);">Resets in ${resetTimer}</span>
          </div>
          <div class="custom-section-body">
            ${window.COSMETICS.MISSIONS.map((m) => {
              const prog = Math.min(m.target, st.missionProgress[m.key] || 0);
              const claimed = st.claimedMissions.includes(m.id);
              const ready = prog >= m.target && !claimed;
              return `
                <div class="item-row">
                  <div class="item-icon" style="--icon-color:#f472b6">${window.ICONS.candy}</div>
                  <div class="item-info">
                    <div class="item-label">${m.title} · +${m.reward} Candies</div>
                    <div class="item-desc">${m.desc} (${prog}/${m.target})</div>
                  </div>
                  <div class="item-ctrl">
                    ${claimed
                      ? `<span class="rbx-badge">Claimed</span>`
                      : ready
                        ? `<button type="button" class="btn btn-primary" data-claim-mission="${m.id}">Claim +${m.reward}</button>`
                        : `<span class="kv-val">${Math.round((prog / m.target) * 100)}%</span>`}
                  </div>
                </div>`;
            }).join("")}
          </div>
        </div>

        <div class="custom-section">
          <div class="custom-section-title">Candy Roulette · 100 Candies per Spin</div>
          <div class="custom-section-body" style="padding:16px;">
            <div class="roulette-viewport">
              <div class="roulette-marker"></div>
              <div class="roulette-track" id="rouletteTrack">
                ${rouletteItems.map((p, idx) => `
                  <div class="roulette-tile" data-ridx="${idx}" style="--tile-color:${p.color}">
                    <span class="roulette-rarity">${p.rarity}${p.chance ? ` · ${p.chance}%` : ""}</span>
                    <span class="roulette-ico">${p.type === "candy" ? window.ICONS.candy : window.ICONS.sparkles}</span>
                    <span class="roulette-lbl">${p.label}</span>
                  </div>`).join("")}
              </div>
            </div>
            <div class="roulette-foot">
              <span class="item-desc">${st.candies < 100 ? `Need ${100 - st.candies} more Candies to spin (claim Advent or Missions above)` : "Win exclusive animated Avatar Frames, Name Styles, and Candy Jackpots"}</span>
              <button type="button" class="btn btn-primary" id="btnSpinRoulette"${st.candies < 100 || rouletteSpinning ? " disabled" : ""}>
                ${window.ICONS.candy}
                <span>Spin Roulette (100)</span>
              </button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function formatCompact(num) {
    if (!num) return "0";
    if (num >= 1e9) return (num / 1e9).toFixed(1) + "B";
    if (num >= 1e6) return (num / 1e6).toFixed(1) + "M";
    if (num >= 1e3) return (num / 1e3).toFixed(1) + "K";
    return String(num);
  }

  function openGameInfoModal(g) {
    const placeUrl = `https://www.roblox.com/games/${g.placeId}`;
    const playedText = g.lastPlayedUtc ? new Date(g.lastPlayedUtc).toLocaleString() : "Recently";
    window.APP.openModal({
      title: g.name,
      subtitle: `by ${g.creator || "Roblox Creator"} · Place ${g.placeId}`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${g.thumbnailUrl ? `<img src="${g.thumbnailUrl}" alt="" style="width:100%;height:170px;object-fit:cover;border-radius:10px;border:1px solid var(--border);">` : ""}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="kv-row" style="background:var(--surface2);border-radius:9px;padding:10px 12px;">
              <span class="kv-sub">Server Status</span>
              <span class="rbx-badge${g.serverExists ? "" : " is-warn"}">${g.serverExists ? "Active" : "No longer exists"}</span>
            </div>
            <div class="kv-row" style="background:var(--surface2);border-radius:9px;padding:10px 12px;">
              <span class="kv-sub">Playing Now</span>
              <span class="kv-val">${formatCompact(g.playing)}</span>
            </div>
            <div class="kv-row" style="background:var(--surface2);border-radius:9px;padding:10px 12px;">
              <span class="kv-sub">Visits</span>
              <span class="kv-val">${formatCompact(g.visits)}</span>
            </div>
            <div class="kv-row" style="background:var(--surface2);border-radius:9px;padding:10px 12px;">
              <span class="kv-sub">Last Played</span>
              <span class="kv-val" style="font-size:11px;">${playedText}</span>
            </div>
          </div>
          <div class="kv-row" style="background:var(--surface2);border-radius:9px;padding:10px 12px;">
            <span class="kv-sub">Server Job ID</span>
            <span class="kv-val" style="font-family:var(--font-mono);font-size:11px;">${g.jobId || "None"}</span>
          </div>
          ${g.description ? `<p style="font-size:12px;color:var(--fg2);line-height:1.5;max-height:92px;overflow:auto;">${g.description.replace(/</g, "&lt;")}</p>` : ""}
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="gmOpenWeb">${window.ICONS.globe}<span>View on Roblox</span></button>
        <button type="button" class="btn btn-primary" id="gmRejoin">${window.ICONS.play}<span>${g.serverExists ? "Rejoin Server" : "Play Experience"}</span></button>`,
      onMount(m) {
        m.querySelector("#gmOpenWeb").addEventListener("click", () => window.APP.sendHost({ type: "openUrl", url: placeUrl }));
        m.querySelector("#gmRejoin").addEventListener("click", () => {
          const url = g.serverExists && g.jobId
            ? `roblox://experiences/start?placeId=${g.placeId}&gameInstanceId=${encodeURIComponent(g.jobId)}`
            : `roblox://experiences/start?placeId=${g.placeId}`;
          window.APP.sendHost({ type: "openUrl", url });
          window.APP.closeModal();
          window.APP.toast("Launching Roblox", g.serverExists ? `Rejoining ${g.name}...` : `Joining ${g.name}...`, "info");
        });
      }
    });
  }

  function renderContinue() {
    const tracker = window.APP.trackedGamesData || { playingNow: false, games: [] };
    const games = tracker.games || [];

    return `
      <div class="pane-wrap-wide pane-enter">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div>
            <h1 class="pane-title" style="margin:0 0 2px;">Continue</h1>
            <div class="item-desc">Recent Roblox experiences and servers played with Leitostrap</div>
          </div>
          <button type="button" class="btn btn-secondary" id="btnRefreshTracked">
            ${window.ICONS.arrowPath}
            <span>Refresh</span>
          </button>
        </div>
        ${games.length ? `
          <div class="sgrid">
            ${games.map((g, idx) => `
              <div class="hub-card cont-card" data-gidx="${idx}">
                <div class="hub-card-thumb" style="background:linear-gradient(135deg, #161822 0%, #242938 100%);">
                  ${g.thumbnailUrl
                    ? `<img class="hub-thumb-img" src="${g.thumbnailUrl}" alt="">`
                    : `<div class="hub-thumb-art">${window.ICONS.roblox}<span class="hub-thumb-tag">${g.placeId}</span></div>`}
                  <div class="hub-badges">
                    <span class="hub-pill ${g.serverExists ? "hub-pill-verified" : "hub-pill-patched"}">${g.serverExists ? "Server Active" : "Server does not exist"}</span>
                  </div>
                  <div class="hub-card-dual-actions">
                    <button type="button" class="hub-card-act-btn is-primary" data-act="rejoin">${window.ICONS.play}<span>Rejoin</span></button>
                    <button type="button" class="hub-card-act-btn" data-act="info">${window.ICONS.info}<span>Info</span></button>
                  </div>
                </div>
                <div class="hub-card-body">
                  <span class="hub-card-cat">${g.creator || "Roblox"}</span>
                  <span class="hub-card-title">${g.name}</span>
                  <div class="hub-card-foot">
                    <span class="hub-card-meta">${formatCompact(g.playing)} playing · ${g.jobId ? g.jobId.slice(0, 8) : "Local"}</span>
                    <div class="hub-card-btns">
                      <button type="button" class="ibtn" data-act="web" title="View on Roblox Web" aria-label="View on Roblox Web">${window.ICONS.globe}</button>
                    </div>
                  </div>
                </div>
              </div>`).join("")}
          </div>` : `
          <div class="custom-section-body" style="padding:40px 24px;text-align:center;">
            <div style="font-size:14px;font-weight:600;color:var(--fg);margin-bottom:6px;">No Roblox sessions tracked yet</div>
            <div class="item-desc">Launch any Roblox game while Leitostrap is running and your server card will appear here automatically.</div>
          </div>`}
      </div>`;
  }

  function renderBody(skipAnim) {
    const prevScroll = skipAnim ? body.scrollTop : 0;
    const stripPrev = skipAnim && body.querySelector("#adventStrip") ? body.querySelector("#adventStrip").scrollLeft : 0;
    if (activeSub === "event") body.innerHTML = renderEvent(Boolean(skipAnim));
    else if (activeSub === "overview") body.innerHTML = renderOverview();
    else if (activeSub === "account") body.innerHTML = renderAccount();
    else body.innerHTML = renderContinue();
    if (skipAnim) {
      body.scrollTop = prevScroll;
      const ns = body.querySelector("#adventStrip");
      if (ns) ns.scrollLeft = stripPrev;
    }

    if (activeSub === "overview") {
      const reloadBtn = body.querySelector("#btnReloadOffsets");
      const dbBtn = body.querySelector("#btnOpenOffsetsDb");
      if (reloadBtn) {
        reloadBtn.addEventListener("click", () => {
          window.APP.sendHost({ type: "getOffsetsFFlags" });
          window.APP.toast("Offsets", "Reloading FFlags.hpp...", "info");
        });
      }
      if (dbBtn) dbBtn.addEventListener("click", openOffsetsDatabaseModal);
      const reloadEngBtn = body.querySelector("#btnReloadEngineOffsets");
      const dbEngBtn = body.querySelector("#btnOpenEngineOffsetsDb");
      if (reloadEngBtn) {
        reloadEngBtn.addEventListener("click", () => {
          window.APP.sendHost({ type: "getOffsetsFFlags" });
          window.APP.toast("Offsets", "Reloading Offsets.hpp...", "info");
        });
      }
      if (dbEngBtn) dbEngBtn.addEventListener("click", openEngineOffsetsDatabaseModal);
    }

    if (activeSub === "account") {
      const acc = window.APP.getJson("leito_account", { signedIn: false, username: "", globalName: "" });
      const signed = Boolean(acc && acc.signedIn && (acc.globalName || acc.username));
      const nameEl = body.querySelector("#dashDisplayName");
      if (nameEl) window.COSMETICS.applyNameStyle(nameEl, signed ? (acc.globalName || acc.username) : "Not signed in");
      const openSet = body.querySelector("#accOpenSettings");
      if (openSet) openSet.addEventListener("click", () => navigateToTab("settings"));
      const signBtn = body.querySelector("#accDiscordSignIn");
      if (signBtn) signBtn.addEventListener("click", () => window.APP.sendHost({ type: "discordLogin" }));
      const custBtn = body.querySelector("#btnCustomizeProfile");
      if (custBtn) custBtn.addEventListener("click", () => window.COSMETICS.openCustomizeModal());
    }

    if (activeSub === "event") {
      const adventStrip = body.querySelector("#adventStrip");
      if (adventStrip) window.APP.attachHorizontalSmoothScroll(adventStrip);

      const claimAllBtn = body.querySelector("#btnClaimAllAdvent");
      if (claimAllBtn) {
        const curSt = window.COSMETICS.getState();
        const unlockedUntil = window.COSMETICS.getUnlockedAdventDay ? window.COSMETICS.getUnlockedAdventDay() : 25;
        const hasPending = window.COSMETICS.ADVENT_REWARDS.some((it) => it.day <= unlockedUntil && !curSt.claimedAdvent.includes(it.day));
        claimAllBtn.disabled = !hasPending;
        claimAllBtn.addEventListener("click", () => {
          const list = window.COSMETICS.claimAllAdventDays();
          if (list.length > 0) {
            if (window.SOUNDS) window.SOUNDS.play("success");
            window.APP.toast("Advent Calendar", `Claimed ${list.length} rewards!`, "success");
            renderBody(true);
          } else {
            window.APP.toast("Advent Calendar", "All available days already claimed", "info");
          }
        });
      }

      const dec31Btn = body.querySelector("#btnClaimDec31");
      if (dec31Btn) {
        dec31Btn.addEventListener("click", () => {
          const res = window.COSMETICS.claimDec31Gift();
          if (res) {
            if (window.SOUNDS) window.SOUNDS.play("success");
            window.APP.toast("Dec 31 Gift Claimed!", `Unlocked ${res.frame}, ${res.name} + ${res.candies} Candies`, "success");
            renderBody(true);
          }
        });
      }

      body.querySelectorAll("[data-claim-day]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const day = Number(btn.dataset.claimDay);
          const reward = window.COSMETICS.claimAdventDay(day);
          if (reward) {
            if (window.SOUNDS) window.SOUNDS.play("success");
            window.APP.toast(`Day ${day} Claimed`, `Unlocked ${reward.title}!`, "success");
            renderBody(true);
          }
        });
      });

      body.querySelectorAll("[data-claim-mission]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const reward = window.COSMETICS.claimMission(btn.dataset.claimMission);
          if (reward) {
            if (window.SOUNDS) window.SOUNDS.play("success");
            window.APP.toast("Mission Complete", `+${reward} Candies added!`, "success");
            renderBody(true);
          }
        });
      });

      const spinBtn = body.querySelector("#btnSpinRoulette");
      const track = body.querySelector("#rouletteTrack");
      if (spinBtn && track) {
        spinBtn.addEventListener("click", () => {
          if (rouletteSpinning) return;
          const curSt = window.COSMETICS.getState();
          if (!curSt || curSt.candies < 100) {
            window.APP.toast("Not Enough Candies", "You need at least 100 Candies to spin", "warning");
            return;
          }
          rouletteSpinning = true;
          const prize = window.COSMETICS.spinRoulette();
          if (!prize) {
            rouletteSpinning = false;
            return;
          }
          spinBtn.disabled = true;
          const candyLbl = body.querySelector("#evCandyCount");
          if (candyLbl) candyLbl.textContent = `${window.COSMETICS.getState().candies} Candies`;

          const pool = window.COSMETICS.ROULETTE_POOL;
          const idxInPool = pool.findIndex((p) => p.id === prize.id);
          const targetIndex = pool.length * 2 + Math.max(0, idxInPool);
          const targetTile = track.children[targetIndex];
          const viewportW = track.parentElement.clientWidth || 640;
          const endX = targetTile
            ? -(targetTile.offsetLeft + targetTile.offsetWidth / 2 - viewportW / 2)
            : -(targetIndex * 128 + 64 - viewportW / 2);

          if (window.THEMES_FX) window.THEMES_FX.setPaused(true);
          track.style.transition = "none";
          track.style.transform = "translate3d(0px, 0, 0)";

          const duration = 3100;
          const startTs = performance.now();
          function step(now) {
            if (!track.isConnected) {
              rouletteSpinning = false;
              if (window.THEMES_FX) window.THEMES_FX.setPaused(false);
              return;
            }
            const t = Math.min(1, (now - startTs) / duration);
            const eased = 1 - Math.pow(1 - t, 4);
            track.style.transform = `translate3d(${(endX * eased).toFixed(2)}px, 0, 0)`;
            if (t < 1) {
              requestAnimationFrame(step);
            } else {
              rouletteSpinning = false;
              if (window.THEMES_FX) window.THEMES_FX.setPaused(false);
              if (window.SOUNDS) window.SOUNDS.play("success");
              window.APP.toast("Roulette Winner!", `You won ${prize.label}!`, "success");
              renderBody(true);
            }
          }
          requestAnimationFrame(step);
        });
      }
    }

    if (activeSub === "continue") {
      const refBtn = body.querySelector("#btnRefreshTracked");
      if (refBtn) {
        refBtn.addEventListener("click", () => {
          window.APP.sendHost({ type: "getTrackedGames" });
          window.APP.toast("Game Tracker", "Refreshing Roblox logs and servers...", "info");
        });
      }
      const games = (window.APP.trackedGamesData && window.APP.trackedGamesData.games) || [];
      body.querySelectorAll(".cont-card").forEach((card) => {
        const g = games[Number(card.dataset.gidx)];
        if (!g) return;
        card.addEventListener("click", (e) => {
          const actEl = e.target.closest("[data-act]");
          const act = actEl ? actEl.dataset.act : "info";
          if (act === "web") {
            window.APP.sendHost({ type: "openUrl", url: `https://www.roblox.com/games/${g.placeId}` });
          } else if (act === "rejoin") {
            const url = g.serverExists && g.jobId
              ? `roblox://experiences/start?placeId=${g.placeId}&gameInstanceId=${encodeURIComponent(g.jobId)}`
              : `roblox://experiences/start?placeId=${g.placeId}`;
            window.APP.sendHost({ type: "openUrl", url });
            window.APP.toast("Launching Roblox", g.serverExists ? `Rejoining ${g.name}...` : `Server closed — opening ${g.name}`, g.serverExists ? "success" : "info");
          } else {
            openGameInfoModal(g);
          }
        });
      });
    }
  }

  window.addEventListener("leito:roblox-version", (e) => {
    const el = body.querySelector("#homeRobloxVersion");
    if (el) el.textContent = e.detail || "Unavailable";
  });

  window.addEventListener("leito:offsets-updated", () => {
    if (activeSub === "overview") renderBody();
  });

  window.addEventListener("leito:tracked-games", (e) => {
    if (e.detail && e.detail.playingNow && window.COSMETICS) {
      window.COSMETICS.recordMissionProgress("roblox", 1);
    }
    if (activeSub === "continue") renderBody();
  });

  window.addEventListener("leito:cosmetics-changed", () => {
    if (activeSub === "account" || (activeSub === "event" && !rouletteSpinning)) renderBody(true);
  });

  window.addEventListener("leito:account-changed", () => {
    if (activeSub === "account") renderBody(true);
  });

  window.addEventListener("leito:usage-updated", () => {
    if (activeSub === "account") renderBody(true);
  });

  window.setInterval(() => {
    const tEl = body.querySelector("#evMissionTimer");
    if (tEl && activeSub === "event") {
      if (window.COSMETICS.ensure24hReset() && !rouletteSpinning) {
        renderBody(true);
        return;
      }
      tEl.textContent = window.I18N ? window.I18N.t("resetsIn", { time: window.COSMETICS.getResetCountdown() }) : `Resets in ${window.COSMETICS.getResetCountdown()}`;
    }
  }, 1000);

  window.addEventListener("leito:offsets-updated", () => {
    if (activeSub === "overview") renderBody(true);
  });

  window.addEventListener("leito:language-changed", () => {
    renderBody(true);
  });

  renderBody();
  return {
    openSubtab(id) {
      activeSub = id;
      sidebar.el.querySelectorAll(".sb-item").forEach((b) => b.classList.toggle("is-active", b.dataset.subtab === id));
      window.addEventListener("leito:offsets-updated", () => {
    if (activeSub === "overview") renderBody(true);
  });

  window.addEventListener("leito:language-changed", () => {
    renderBody(true);
  });

  renderBody();
      sidebar.repositionPill();
    },
    onShow() {
      sidebar.repositionPill();
      if (activeSub === "overview" || activeSub === "continue" || activeSub === "account") renderBody();
    }
  };
};

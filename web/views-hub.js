window.mountHubView = function (root, openInEditorFn) {
  let activeSub = "browse";
  let activeTag = "popular";
  let searchQuery = "";
  let defaultPacks = [];
  let communityPacks = [];
  let communityLoading = true;

  const GRADIENTS = [
    "linear-gradient(135deg, #1b2838 0%, #2a475e 100%)",
    "linear-gradient(135deg, #14241e 0%, #1f4d3a 100%)",
    "linear-gradient(135deg, #251b38 0%, #442b6b 100%)",
    "linear-gradient(135deg, #2a2013 0%, #523b1d 100%)",
    "linear-gradient(135deg, #162436 0%, #26486b 100%)",
    "linear-gradient(135deg, #2b1825 0%, #522844 100%)"
  ];

  function safeParseFlags(raw) {
    if (!raw) return {};
    if (typeof raw === "object") return raw;
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? p : {};
    } catch {
      const repaired = String(raw)
        .replace(/"\s*\n\s*"/g, '",\n  "')
        .replace(/,\s*}/g, "}");
      try {
        const p2 = JSON.parse(repaired);
        return p2 && typeof p2 === "object" ? p2 : {};
      } catch {
        return {};
      }
    }
  }

  function isValidPreviewUrl(url) {
    const s = String(url || "").trim();
    if (!s) return false;
    if (/^https?:\/\//i.test(s) || s.startsWith("assets/")) return true;
    const m = s.match(/^data:image\/[a-z0-9.+-]+;base64,([\s\S]*)$/i);
    if (m && m[1].length > 80) {
      try {
        atob(m[1].replace(/\s/g, ""));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function mapCommunityRows(rows) {
    return (rows || []).map((f, idx) => {
      const parsed = safeParseFlags(f.json_data);
      const rawJson = String(f.json_data || JSON.stringify(parsed, null, 2));
      const prev = isValidPreviewUrl(f.preview_image) ? String(f.preview_image).trim() : "";
      const tagList = Array.isArray(f.tags) ? f.tags : [];
      return {
        id: `comm-${f.id}`,
        remoteId: String(f.id),
        title: f.name || "Community FFlags",
        desc: f.description || "",
        author: String(f.author_name || "Anonymous").trim() || "Anonymous",
        category: tagList[0] || "Community",
        tagKind: "community",
        downloads: typeof f.downloads === "number" ? f.downloads : 0,
        preview: prev,
        gradient: GRADIENTS[idx % GRADIENTS.length],
        placeId: 0,
        flags: parsed,
        rawJson
      };
    });
  }

  async function loadDefaultManifest() {
    try {
      const res = await fetch("assets/fflags/manifest.json");
      if (!res.ok) return;
      const list = await res.json();
      defaultPacks = (list || []).map((item, idx) => ({
        id: item.id,
        title: item.title,
        desc: item.game === "All Games" ? "Universal Roblox FastFlags preset" : `Optimized FastFlags preset for ${item.game}`,
        author: "Leitostrap",
        category: item.game || "Default",
        tagKind: "default",
        downloads: 0,
        preview: item.preview || "",
        gradient: GRADIENTS[idx % GRADIENTS.length],
        placeId: Number(item.placeId) || 0,
        flags: item.flags || {},
        rawJson: JSON.stringify(item.flags || {}, null, 2)
      }));
      renderBody();
    } catch {
    }
  }

  function getAllPacks() {
    return communityPacks.concat(defaultPacks);
  }

  const subtabs = [
    { id: "browse", label: "Browse", icon: window.ICONS.globe, color: "#5ac8fa" },
    { id: "saved", label: "Saved", icon: window.ICONS.bookmark, color: "#fbbf24" },
    { id: "recent", label: "Recent", icon: window.ICONS.clock, color: "#ff9f0a" }
  ];

  root.innerHTML = "";
  const sidebar = window.APP.mountSidebar({
    container: root,
    title: "FFlag Hub",
    sectionIcon: window.ICONS.globe,
    storageKey: "leito_hub_sidebar_collapsed",
    items: subtabs,
    activeId: activeSub,
    searchPlaceholder: "Search FFlags...",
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

  function getSavedIds() {
    return window.APP.getJson("leito_hub_saved", []);
  }

  function toggleSaved(id) {
    const saved = getSavedIds();
    const idx = saved.indexOf(id);
    if (idx >= 0) saved.splice(idx, 1);
    else saved.unshift(id);
    window.APP.setJson("leito_hub_saved", saved);
    if (window.SOUNDS) window.SOUNDS.play("click");
    renderBody();
  }

  function recordRecent(pack) {
    const recent = window.APP.getJson("leito_hub_recent", []).filter((x) => x.id !== pack.id);
    recent.unshift({
      id: pack.id,
      title: pack.title,
      category: pack.category,
      flagCount: Object.keys(pack.flags).length
    });
    window.APP.setJson("leito_hub_recent", recent.slice(0, 20));
  }

  function applyPack(pack) {
    recordRecent(pack);
    const files = window.APP.getJson("leito_editor_files", {
      FFlags: { "FFlag-1.json": "{\n}" },
      Presets: {}
    });
    if (!files.FFlags) files.FFlags = {};
    const ffKey = files.FFlags["FFlag-1.json"] != null
      ? "FFlag-1.json"
      : (Object.keys(files.FFlags)[0] || "FFlag-1.json");
    let current = {};
    try {
      current = JSON.parse(files.FFlags[ffKey] || "{}");
    } catch {
      current = {};
    }
    const merged = Object.assign({}, current, pack.flags);
    files.FFlags[ffKey] = JSON.stringify(merged, null, 2);
    window.APP.setJson("leito_editor_files", files);

    const rows = window.APP.getJson("leito_fflag_table", []);
    const map = new Map(rows.map((r) => [r.name, r]));
    Object.entries(pack.flags).forEach(([k, v]) => {
      const type = typeof v === "boolean" || v === "True" || v === "False" || v === "true" || v === "false"
        ? "bool"
        : /^-?\d+(\.\d+)?$/.test(String(v))
          ? "int"
          : "string";
      map.set(k, { name: k, value: String(v), type });
    });
    window.APP.setJson("leito_fflag_table", Array.from(map.values()));

    if (pack.remoteId) {
      pack.downloads += 1;
      window.APP.sendHost({ type: "incrementCommunityDownload", id: pack.remoteId, downloads: pack.downloads });
    }
    if (window.COSMETICS) window.COSMETICS.recordMissionProgress("fflags", 1);
    window.APP.notifyFFlagsChanged();
    window.APP.syncClientSettingsToHost();
    window.dispatchEvent(new CustomEvent("leito:editor-reload"));
    if (window.SOUNDS) window.SOUNDS.play("success");
    window.APP.toast("FFlags Applied", `${pack.title} (${Object.keys(pack.flags).length} flags)`, "success");
    renderBody();
  }

  function joinGameForPack(pack) {
    if (!pack.placeId) return;
    window.APP.sendHost({ type: "openUrl", url: `roblox://experiences/start?placeId=${pack.placeId}` });
    if (window.SOUNDS) window.SOUNDS.play("click");
    window.APP.toast("Joining Game", `Launching Roblox for ${pack.category}...`, "info");
  }

  function openPreviewModal(pack) {
    const jsonText = pack.rawJson || JSON.stringify(pack.flags, null, 2);
    const count = Object.keys(pack.flags).length;
    window.APP.openModal({
      title: pack.title,
      subtitle: `${pack.category} · by ${pack.author} · ${count} FFlags`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${pack.preview ? `<img src="${pack.preview}" alt="" style="width:100%;max-height:170px;object-fit:cover;border-radius:10px;border:1px solid var(--border);">` : ""}
          ${pack.desc ? `<div style="font-size:12.5px;color:var(--fg2);line-height:1.45;">${pack.desc.replace(/</g, "&lt;")}</div>` : ""}
          <pre style="padding:12px;max-height:240px;border-radius:10px;background:var(--bg3);border:1px solid var(--border);font-family:var(--font-mono);font-size:12px;overflow:auto;user-select:text;color:var(--fg);">${jsonText.replace(/</g, "&lt;")}</pre>
        </div>`,
      footerHtml: `
        ${pack.placeId ? `<button type="button" class="btn btn-secondary" id="mJoinBtn">${window.ICONS.play}<span>Join Game</span></button>` : ""}
        <button type="button" class="btn btn-secondary" id="mCopyBtn">Copy JSON</button>
        <button type="button" class="btn btn-secondary" id="mEditorBtn">Open in Editor</button>
        <button type="button" class="btn btn-primary" id="mApplyBtn">Apply FFlags</button>`,
      onMount(modalEl) {
        const joinB = modalEl.querySelector("#mJoinBtn");
        if (joinB) joinB.addEventListener("click", () => joinGameForPack(pack));
        modalEl.querySelector("#mCopyBtn").addEventListener("click", () => {
          navigator.clipboard?.writeText(jsonText);
          window.APP.toast("Copied", "JSON copied to clipboard", "success");
        });
        modalEl.querySelector("#mEditorBtn").addEventListener("click", () => {
          window.APP.closeModal();
          recordRecent(pack);
          openInEditorFn(`${pack.id}.json`, jsonText);
        });
        modalEl.querySelector("#mApplyBtn").addEventListener("click", () => {
          window.APP.closeModal();
          applyPack(pack);
        });
      }
    });
  }

  function buildCardHtml(pack, savedIds) {
    const isSaved = savedIds.includes(pack.id);
    const flagCount = Object.keys(pack.flags).length;
    const metaText = pack.tagKind === "community"
      ? `${pack.author} · ${pack.downloads} downloads`
      : `${flagCount} flags`;
    return `
      <div class="hub-card" data-pack="${pack.id}">
        <div class="hub-card-thumb" style="background:${pack.gradient};">
          ${pack.preview
            ? `<img class="hub-thumb-img" src="${pack.preview}" alt="" loading="lazy">`
            : `<div class="hub-thumb-art">${window.ICONS.flag}<span class="hub-thumb-tag">${flagCount || "Preset"} FFlags</span></div>`}
          <div class="hub-badges">
            ${pack.tagKind === "community"
              ? `<span class="hub-pill hub-pill-verified">${window.ICONS.globe} Community</span>`
              : `<span class="hub-pill hub-pill-popular">${window.ICONS.flag} Default</span>`}
          </div>
          <div class="hub-card-dual-actions">
            <button type="button" class="hub-card-act-btn is-primary" data-action="apply">${window.ICONS.arrowDownTray}<span>Apply</span></button>
            ${pack.placeId ? `<button type="button" class="hub-card-act-btn" data-action="join">${window.ICONS.play}<span>Join Game</span></button>` : ""}
          </div>
        </div>
        <div class="hub-card-body">
          <span class="hub-card-cat">${pack.category}</span>
          <span class="hub-card-title">${pack.title}</span>
          ${pack.desc ? `<span class="hub-card-desc">${pack.desc}</span>` : ""}
          <div class="hub-card-foot">
            <span class="hub-card-meta">${metaText}</span>
            <div class="hub-card-btns">
              <button type="button" class="ibtn ibtn-save${isSaved ? " is-saved" : ""}" data-action="save" aria-label="Save">${window.ICONS.bookmark}</button>
              <button type="button" class="ibtn" data-action="editor" aria-label="Open in editor">${window.ICONS.code}</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderBody() {
    const savedIds = getSavedIds();
    const recentList = window.APP.getJson("leito_hub_recent", []);
    const all = getAllPacks();

    let list = all.filter((p) => {
      if (searchQuery) {
        const hay = `${p.title} ${p.category} ${p.author} ${p.desc}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    if (activeSub === "saved") {
      list = list.filter((p) => savedIds.includes(p.id));
    } else if (activeSub === "recent") {
      const order = new Map(recentList.map((r, i) => [r.id, i]));
      list = list.filter((p) => order.has(p.id)).sort((a, b) => order.get(a.id) - order.get(b.id));
    } else if (activeSub === "browse") {
      if (activeTag === "community") {
        list = list.filter((p) => p.tagKind === "community");
      } else if (activeTag === "default") {
        list = list.filter((p) => p.tagKind === "default");
      } else {
        const topComm = list.filter((p) => p.tagKind === "community").sort((a, b) => b.downloads - a.downloads);
        const topDef = list.filter((p) => p.tagKind === "default");
        list = topComm.concat(topDef);
      }
    }

    body.innerHTML = `
      <div class="pane-wrap-wide pane-enter">
        ${activeSub === "browse" ? `
          <div class="hub-tags-bar">
            <div class="seg-group">
              <button type="button" class="seg-btn${activeTag === "popular" ? " is-on" : ""}" data-hub-tag="popular">Popular</button>
              <button type="button" class="seg-btn${activeTag === "community" ? " is-on" : ""}" data-hub-tag="community">Community</button>
              <button type="button" class="seg-btn${activeTag === "default" ? " is-on" : ""}" data-hub-tag="default">Default</button>
            </div>
            <button type="button" class="btn btn-secondary" id="hubRefreshComm">
              ${window.ICONS.arrowPath}
              <span>Sync Community</span>
            </button>
          </div>` : ""}
        ${activeSub === "saved" ? `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
            <h1 class="pane-title" style="margin:0;">Saved FFlags</h1>
            ${savedIds.length ? `<button type="button" class="btn btn-secondary" id="hubClearSaved">Clear Saved</button>` : ""}
          </div>` : ""}
        ${activeSub === "recent" ? `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
            <h1 class="pane-title" style="margin:0;">Recent Activity</h1>
            ${recentList.length ? `<button type="button" class="btn btn-secondary" id="hubClearRecent">Clear History</button>` : ""}
          </div>` : ""}
        ${activeSub === "browse" && activeTag === "community" && communityLoading && !communityPacks.length ? `
          <div class="custom-section-body" style="padding:36px;text-align:center;color:var(--fg3);">Loading live community FFlags...</div>` :
          list.length ? `<div class="sgrid">${list.map((p) => buildCardHtml(p, savedIds)).join("")}</div>` : `
          <div class="custom-section-body" style="padding:36px;text-align:center;color:var(--fg3);">
            No matching FFlag packs found.
          </div>`}
      </div>`;

    body.querySelectorAll("[data-hub-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTag = btn.dataset.hubTag;
        if (window.SOUNDS) window.SOUNDS.play("click");
        renderBody();
      });
    });

    const syncBtn = body.querySelector("#hubRefreshComm");
    if (syncBtn) {
      syncBtn.addEventListener("click", () => {
        communityLoading = true;
        window.APP.sendHost({ type: "getCommunityFFlags" });
        window.APP.toast("Community FFlags", "Syncing from leitostrap.netlify.app...", "info");
        renderBody();
      });
    }

    const clrSaved = body.querySelector("#hubClearSaved");
    if (clrSaved) clrSaved.addEventListener("click", () => {
      window.APP.setJson("leito_hub_saved", []);
      renderBody();
    });
    const clrRecent = body.querySelector("#hubClearRecent");
    if (clrRecent) clrRecent.addEventListener("click", () => {
      window.APP.setJson("leito_hub_recent", []);
      renderBody();
    });

    body.querySelectorAll(".hub-card").forEach((card) => {
      const pack = all.find((p) => p.id === card.dataset.pack);
      if (!pack) return;
      card.addEventListener("click", (e) => {
        const actionEl = e.target.closest("[data-action]");
        if (actionEl) {
          e.stopPropagation();
          const act = actionEl.dataset.action;
          if (act === "save") toggleSaved(pack.id);
          else if (act === "apply") applyPack(pack);
          else if (act === "join") joinGameForPack(pack);
          else if (act === "editor") {
            recordRecent(pack);
            openInEditorFn(`${pack.id}.json`, pack.rawJson || JSON.stringify(pack.flags, null, 2));
          }
          return;
        }
        openPreviewModal(pack);
      });
    });
  }

  window.addEventListener("leito:community-fflags", (e) => {
    communityLoading = false;
    communityPacks = mapCommunityRows(e.detail || []);
    renderBody();
  });

  if (Array.isArray(window.APP.communityFFlags)) {
    communityLoading = false;
    communityPacks = mapCommunityRows(window.APP.communityFFlags);
  } else {
    window.APP.sendHost({ type: "getCommunityFFlags" });
  }

  loadDefaultManifest();
  renderBody();
  return {
    onShow() {
      sidebar.repositionPill();
    }
  };
};

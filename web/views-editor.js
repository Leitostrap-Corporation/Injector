window.mountEditorView = function (root) {
  const DEFAULT_FF_NAME = "FFlag-1.json";
  const LEGACY_FF_NAME = "ClientAppSettings.json";
  const LEGACY_PRESETS = ["FPS_Unlocker.json", "Low_Latency.json"];

  const DEFAULT_FILES = {
    FFlags: {
      [DEFAULT_FF_NAME]: "{\n}"
    },
    Presets: {}
  };

  function firstFFKey(folder) {
    const names = Object.keys(folder || {});
    if (names.includes(DEFAULT_FF_NAME)) return DEFAULT_FF_NAME;
    if (names.includes(LEGACY_FF_NAME)) return LEGACY_FF_NAME;
    return names[0] || DEFAULT_FF_NAME;
  }

  function needsMigration(saved) {
    if (!saved || typeof saved !== "object") return false;
    if (saved.AutoExec) return true;
    if (saved.FFlags && saved.FFlags[LEGACY_FF_NAME]) return true;
    if (saved.Presets && LEGACY_PRESETS.some((n) => saved.Presets[n])) return true;
    if (saved.FFlags && !Object.keys(saved.FFlags).length) return true;
    return false;
  }

  function migrate(saved) {
    const next = { FFlags: {}, Presets: {} };
    const ff = (saved.FFlags && typeof saved.FFlags === "object") ? saved.FFlags : {};
    const legacyKeys = [DEFAULT_FF_NAME, LEGACY_FF_NAME, ...LEGACY_PRESETS];
    const mainKey = firstFFKey(ff);
    next.FFlags[DEFAULT_FF_NAME] = ff[mainKey] != null ? ff[mainKey] : "{\n}";
    const presets = (saved.Presets && typeof saved.Presets === "object") ? saved.Presets : {};
    Object.keys(presets).forEach((n) => {
      if (!LEGACY_PRESETS.includes(n)) next.Presets[n] = presets[n];
    });
    void legacyKeys;
    return next;
  }

  function loadFiles() {
    let saved = window.APP.getJson("leito_editor_files", null);
    if (saved && needsMigration(saved)) {
      saved = migrate(saved);
      window.APP.setJson("leito_editor_files", saved);
    }
    if (saved && saved.FFlags && Object.keys(saved.FFlags).length) return saved;
    window.APP.setJson("leito_editor_files", DEFAULT_FILES);
    return JSON.parse(JSON.stringify(DEFAULT_FILES));
  }

  function migrateTabs(tabs, fileSet) {
    if (!Array.isArray(tabs) || !tabs.length) return [{ folder: "FFlags", name: DEFAULT_FF_NAME }];
    const next = tabs
      .map((t) => (t && t.folder === "FFlags" && t.name === LEGACY_FF_NAME)
        ? { folder: "FFlags", name: DEFAULT_FF_NAME }
        : t)
      .filter((t) => t && fileSet[t.folder] && fileSet[t.folder][t.name] != null);
    if (!next.length) return [{ folder: "FFlags", name: DEFAULT_FF_NAME }];
    if (!next.some((t) => t.folder === "FFlags")) next.unshift({ folder: "FFlags", name: DEFAULT_FF_NAME });
    return next;
  }

  function inferType(val) {
    if (typeof val === "boolean") return "Bool";
    if (typeof val === "number") return "Int";
    return "String";
  }

  function jsonToRows(jsonText) {
    try {
      const obj = JSON.parse(jsonText || "{}");
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return [];
      return Object.entries(obj).map(([name, val]) => ({
        name,
        value: val,
        type: inferType(val)
      }));
    } catch {
      return [];
    }
  }

  function rowsToJson(rows) {
    const obj = {};
    rows.forEach((r) => {
      const name = (r.name || "").trim();
      if (!name) return;
      if (r.type === "Bool") {
        obj[name] = r.value === true || r.value === "true";
      } else if (r.type === "Int") {
        const n = Number(r.value);
        obj[name] = Number.isFinite(n) ? Math.trunc(n) : 0;
      } else {
        obj[name] = String(r.value ?? "");
      }
    });
    return JSON.stringify(obj, null, 2);
  }

  let files = loadFiles();
  let openTabs = migrateTabs(window.APP.getJson("leito_editor_tabs", null), files);
  let activeTabIdx = 0;
  let openFolders = new Set(["FFlags", "Presets"]);
  let explorerCompact = localStorage.getItem("leito_explorer_compact") === "true";
  let explorerSearch = "";
  let tableSearch = "";
  let selectedRowIdx = -1;
  let termOpen = !window.APP.get("setting_hideTerminal") && window.APP.get("setting_pinTerminal");
  let logs = ["[Leitostrap] FFlag Table Editor ready."];
  const PAGE_SIZE = 100;
  let currentPage = 0;
  let cachedRows = null;
  let persistTimer = 0;

  root.innerHTML = `
    <div class="ed-shell${window.APP.get("setting_explorerSide") === "right" ? " explorer-right" : ""}" id="edShell">
      <aside class="sp-panel${explorerCompact ? " is-compact" : ""}" id="spPanel">
        <div class="sp-header">
          <span class="sp-title">Explorer</span>
          <div class="sp-header-actions">
            <button type="button" class="sp-hdr-btn sp-extra-actions" id="spNewFileBtn" title="New file" aria-label="New file">${window.ICONS.plus}</button>
            <button type="button" class="sp-hdr-btn sp-hdr-toggle" id="spToggleBtn" title="Toggle Explorer" aria-label="Toggle Explorer">
              <span class="sp-compact-default">${explorerCompact ? window.ICONS.folder : window.ICONS.sidebarPanel}</span>
              <span class="sp-compact-chevron">${window.ICONS.chevronRight}</span>
            </button>
          </div>
        </div>
        <div class="sp-search-wrap">
          <div class="sb-search-box" style="height:30px;">
            <span class="sb-search-ico">${window.ICONS.search}</span>
            <input type="text" class="sb-search-input" id="spSearchInput" placeholder="Search files..." autocomplete="off" spellcheck="false">
          </div>
        </div>
        <div class="sp-tree" id="spTree"></div>
      </aside>
      <div class="ed-main">
        <div class="ed-tabbar" id="edTabbar"></div>
        <div class="ed-toolbar">
          <div class="ed-toolbar-group">
            <button type="button" class="btn btn-primary" id="edAddRowBtn">${window.ICONS.plus}<span>Add FFlag</span></button>
            <button type="button" class="btn btn-secondary" id="edApplyBtn">${window.ICONS.play}<span>Apply FFlags</span></button>
            <button type="button" class="btn btn-secondary" id="edClearBtn">${window.ICONS.trash}<span>Clear</span></button>
          </div>
          <div class="ed-toolbar-group">
            <button type="button" class="btn btn-secondary" id="edImportBtn">${window.ICONS.arrowDownTray}<span>Import</span></button>
            <button type="button" class="btn btn-secondary" id="edExportBtn">${window.ICONS.arrowUpTray}<span>Export</span></button>
            <button type="button" class="btn btn-secondary" id="edTermBtn">${window.ICONS.terminal}<span>Output</span></button>
            <input type="file" id="edFileInput" accept=".json" hidden>
          </div>
        </div>
        <div class="ed-workspace">
          <div class="ff-table-toolbar">
            <div class="ff-table-search">
              ${window.ICONS.search}
              <input type="text" id="ffSearchInput" placeholder="Filter FFlags by name or value..." autocomplete="off" spellcheck="false">
            </div>
            <span id="ffCountBadge" style="font-size:11.5px;color:#8c8c92;font-weight:600;">0 FFlags</span>
          </div>
          <div class="ff-table-wrap" id="ffTableWrap">
            <table class="ff-table">
              <thead>
                <tr>
                  <th style="width:46%;">Name</th>
                  <th style="width:30%;">Value</th>
                  <th style="width:16%;">Type</th>
                  <th style="width:8%;text-align:right;"></th>
                </tr>
              </thead>
              <tbody id="ffTableBody"></tbody>
            </table>
            <div class="ff-empty" id="ffEmpty" hidden>No FFlags in this file. Click "Add FFlag" to create one.</div>
            <div class="ff-pager" id="ffPager" hidden>
              <button type="button" class="btn btn-secondary" id="ffPrevPage">Prev</button>
              <span id="ffPageInfo">Page 1 / 1</span>
              <button type="button" class="btn btn-secondary" id="ffNextPage">Next</button>
            </div>
          </div>
          <div class="ed-terminal" id="edTerminal" ${termOpen ? "" : "hidden"}>
            <div class="ed-term-head">
              <span>Output</span>
              <button type="button" class="btn btn-secondary" id="edTermClear" style="height:22px;padding:0 8px;font-size:11px;">Clear</button>
            </div>
            <div class="ed-term-body" id="edTermBody"></div>
          </div>
        </div>
        <div class="ed-status-bar" id="edStatusBar">
          <span id="edStatusPath">FFlags › FFlag-1.json</span>
          <div class="ed-status-vals">
            <span id="edStatusCount">0 FFlags</span>
            <span>Table Mode</span>
            <span>UTF-8</span>
          </div>
        </div>
      </div>
    </div>`;

  const shell = root.querySelector("#edShell");
  const spPanel = root.querySelector("#spPanel");
  const spToggleBtn = root.querySelector("#spToggleBtn");
  const spSearchInput = root.querySelector("#spSearchInput");
  const spTree = root.querySelector("#spTree");
  const edTabbar = root.querySelector("#edTabbar");
  const ffTableWrap = root.querySelector("#ffTableWrap");
  const ffTable = root.querySelector("#ffTableWrap .ff-table");
  const ffTableBody = root.querySelector("#ffTableBody");
  const ffEmpty = root.querySelector("#ffEmpty");
  const ffPager = root.querySelector("#ffPager");
  const ffPageInfo = root.querySelector("#ffPageInfo");
  const ffPrevPage = root.querySelector("#ffPrevPage");
  const ffNextPage = root.querySelector("#ffNextPage");
  const ffSearchInput = root.querySelector("#ffSearchInput");
  const ffCountBadge = root.querySelector("#ffCountBadge");
  const termEl = root.querySelector("#edTerminal");
  const termBody = root.querySelector("#edTermBody");
  const statusBar = root.querySelector("#edStatusBar");
  const statusPath = root.querySelector("#edStatusPath");
  const statusCount = root.querySelector("#edStatusCount");

  window.APP.attachSmoothScroll(spTree);
  window.APP.attachSmoothScroll(ffTableWrap);
  window.APP.attachSmoothScroll(termBody);

  function logLine(text) {
    const maxLines = Math.max(50, Number(window.APP.get("setting_maxOutputLines")));
    logs.push(`[${new Date().toLocaleTimeString()}] ${text}`);
    if (logs.length > maxLines) logs = logs.slice(-maxLines);
    termBody.innerHTML = logs.map(() => `<div class="ed-term-line"></div>`).join("");
    Array.from(termBody.children).forEach((el, idx) => { el.textContent = logs[idx]; });
    termBody.scrollTop = termBody.scrollHeight;
  }

  function activeTab() {
    return openTabs[activeTabIdx] || openTabs[0];
  }

  function getActiveRows() {
    if (cachedRows) return cachedRows;
    const tab = activeTab();
    if (!tab) return [];
    const content = (files[tab.folder] && files[tab.folder][tab.name]) ?? "{}";
    cachedRows = jsonToRows(content);
    return cachedRows;
  }

  function flushPersist(rows) {
    const tab = activeTab();
    if (!tab) return;
    if (!files[tab.folder]) files[tab.folder] = {};
    files[tab.folder][tab.name] = rowsToJson(rows);
    window.APP.setJson("leito_editor_files", files);
    window.APP.sendHost({ type: "saveEditorFiles", files });
    try { localStorage.removeItem("leito_fflag_table"); } catch { }
    window.APP.notifyFFlagsChanged();
  }

  function persistFiles() {
    window.APP.setJson("leito_editor_files", files);
    window.APP.sendHost({ type: "saveEditorFiles", files });
  }

  function saveActiveRows(rows, immediate = false) {
    cachedRows = rows;
    if (persistTimer) clearTimeout(persistTimer);
    if (immediate) {
      flushPersist(rows);
      return;
    }
    persistTimer = setTimeout(() => {
      persistTimer = 0;
      flushPersist(cachedRows || getActiveRows());
    }, 180);
  }

  function saveTabs() {
    if (window.APP.get("setting_saveTabs")) {
      window.APP.setJson("leito_editor_tabs", openTabs);
    }
  }

  function updateStatusAndCounts(rows) {
    const tab = activeTab();
    const validCount = rows.filter((r) => r.name.trim() !== "").length;
    statusPath.textContent = tab
      ? `${window.APP.get("setting_statusBarFullPath") ? "%LocalAppData%\\Leitostrap\\" : ""}${tab.folder} › ${tab.name}`
      : "";
    ffCountBadge.textContent = `${validCount} FFlags`;
    statusCount.textContent = `${validCount} FFlags`;
  }

  function escapeAttr(val) {
    return String(val ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function renderTable() {
    const rows = getActiveRows();
    updateStatusAndCounts(rows);

    const indexed = [];
    if (!tableSearch) {
      for (let i = 0; i < rows.length; i++) indexed.push({ row: rows[i], idx: i });
    } else {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.name.toLowerCase().includes(tableSearch) || String(r.value).toLowerCase().includes(tableSearch)) {
          indexed.push({ row: r, idx: i });
        }
      }
    }

    const totalPages = Math.max(1, Math.ceil(indexed.length / PAGE_SIZE));
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    if (currentPage < 0) currentPage = 0;

    const start = currentPage * PAGE_SIZE;
    const slice = indexed.slice(start, start + PAGE_SIZE);

    ffEmpty.hidden = indexed.length > 0;
    if (ffPager) {
      ffPager.hidden = indexed.length <= PAGE_SIZE;
      ffPageInfo.textContent = `Page ${currentPage + 1} / ${totalPages} (${indexed.length})`;
      ffPrevPage.disabled = currentPage <= 0;
      ffNextPage.disabled = currentPage >= totalPages - 1;
    }

    ffTableBody.innerHTML = slice.map(({ row, idx }) => {
      const selCls = idx === selectedRowIdx ? " is-selected" : "";
      let valHtml;
      if (row.type === "Bool") {
        const isTrue = row.value === true || row.value === "true";
        valHtml = `<button type="button" class="ff-bool-btn ${isTrue ? "is-true" : "is-false"}" data-act="bool">${isTrue ? "True" : "False"}</button>`;
      } else {
        const inType = row.type === "Int" ? "number" : "text";
        const ph = row.type === "Int" ? "0" : "Value...";
        valHtml = `<input type="${inType}" class="ff-cell-input" data-field="value" placeholder="${ph}" value="${escapeAttr(row.value)}">`;
      }
      return `
        <tr class="${selCls}" data-idx="${idx}">
          <td><input type="text" class="ff-cell-input" data-field="name" placeholder="FFlagName..." value="${escapeAttr(row.name)}"></td>
          <td>${valHtml}</td>
          <td><button type="button" class="ff-type-select" data-act="type">${row.type}</button></td>
          <td style="text-align:right;"><button type="button" class="ff-del-btn" data-act="del" aria-label="Remove FFlag">${window.ICONS.trash}</button></td>
        </tr>`;
    }).join("");
  }

  ffTableBody.addEventListener("focusin", (e) => {
    const tr = e.target.closest("tr[data-idx]");
    if (tr) selectedRowIdx = Number(tr.dataset.idx);
  });

  ffTableBody.addEventListener("input", (e) => {
    const tr = e.target.closest("tr[data-idx]");
    if (!tr) return;
    const idx = Number(tr.dataset.idx);
    const rows = getActiveRows();
    const row = rows[idx];
    if (!row) return;
    const field = e.target.dataset.field;
    if (field === "name") {
      row.name = e.target.value;
      saveActiveRows(rows);
      updateStatusAndCounts(rows);
    } else if (field === "value") {
      row.value = row.type === "Int" ? Number(e.target.value || 0) : e.target.value;
      saveActiveRows(rows);
    }
  });

  ffTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const tr = btn.closest("tr[data-idx]");
    if (!tr) return;
    const idx = Number(tr.dataset.idx);
    const rows = getActiveRows();
    const row = rows[idx];
    if (!row) return;
    const act = btn.dataset.act;
    if (act === "bool") {
      row.value = !(row.value === true || row.value === "true");
      saveActiveRows(rows, true);
      renderTable();
    } else if (act === "type") {
      const order = ["Bool", "Int", "String"];
      const nextType = order[(order.indexOf(row.type) + 1) % order.length];
      row.type = nextType;
      if (nextType === "Bool") row.value = false;
      else if (nextType === "Int") row.value = Number.isFinite(Number(row.value)) ? Math.trunc(Number(row.value)) : 0;
      else row.value = String(row.value ?? "");
      saveActiveRows(rows, true);
      renderTable();
    } else if (act === "del") {
      const removed = row.name || "FFlag";
      rows.splice(idx, 1);
      selectedRowIdx = -1;
      saveActiveRows(rows, true);
      renderTable();
      logLine(`Removed ${removed}`);
    }
  });

  if (ffPrevPage) {
    ffPrevPage.addEventListener("click", () => {
      if (currentPage > 0) {
        currentPage--;
        renderTable();
      }
    });
  }
  if (ffNextPage) {
    ffNextPage.addEventListener("click", () => {
      currentPage++;
      renderTable();
    });
  }

  function renderTree() {
    const active = activeTab();
    spTree.innerHTML = Object.keys(files).map((folder) => {
      const entries = Object.keys(files[folder]).filter((name) => {
        if (!explorerSearch) return true;
        return name.toLowerCase().includes(explorerSearch);
      });
      const isOpen = openFolders.has(folder);
      return `
        <div class="folder-group" data-folder="${folder}">
          <button type="button" class="folder-item${isOpen ? " is-open" : ""}" data-toggle-folder="${folder}">
            <span class="fold-arrow">${window.ICONS.chevronRight}</span>
            <span class="folder-ico">${isOpen ? window.ICONS.folderOpen : window.ICONS.folder}</span>
            <span>${folder}</span>
            <span class="folder-badge">${Object.keys(files[folder]).length}</span>
          </button>
          ${isOpen ? `
            <div class="file-list">
              ${entries.map((name) => {
                const isActive = active && active.folder === folder && active.name === name;
                const ext = name.includes(".") ? name.split(".").pop() : "json";
                return `
                  <button type="button" class="file-item${isActive ? " is-active" : ""}" data-folder="${folder}" data-file="${name}">
                    <span class="file-ico">${window.ICONS.doc}</span>
                    <span class="file-name">${name}</span>
                    <span class="file-ext">${ext}</span>
                  </button>`;
              }).join("")}
            </div>` : ""}
        </div>`;
    }).join("");

    spTree.querySelectorAll("[data-toggle-folder]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.toggleFolder;
        if (openFolders.has(f)) openFolders.delete(f);
        else openFolders.add(f);
        renderTree();
      });
    });

    spTree.querySelectorAll(".file-item").forEach((btn) => {
      btn.addEventListener("click", () => openFile(btn.dataset.folder, btn.dataset.file));
      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        showFileContextMenu(e.clientX, e.clientY, btn.dataset.folder, btn.dataset.file);
      });
    });
  }

  function renderTabs() {
    edTabbar.innerHTML = openTabs.map((t, i) => `
      <div class="etab${i === activeTabIdx ? " is-active" : ""}" data-idx="${i}">
        <span class="etab-ico">${window.ICONS.doc}</span>
        <span>${t.name}</span>
        ${openTabs.length > 1 ? `<button type="button" class="etab-close" data-close-idx="${i}" aria-label="Close tab">${window.ICONS.xMark}</button>` : ""}
      </div>`).join("") + `<button type="button" class="etab-add" id="edNewTabBtn" aria-label="New tab">${window.ICONS.plus}</button>`;

    edTabbar.querySelectorAll(".etab").forEach((tabEl) => {
      tabEl.addEventListener("click", (e) => {
        const closeBtn = e.target.closest("[data-close-idx]");
        if (closeBtn) {
          closeTab(Number(closeBtn.dataset.closeIdx));
          return;
        }
        activeTabIdx = Number(tabEl.dataset.idx);
        selectedRowIdx = -1;
        renderTabs();
        renderTree();
        renderTable();
      });
    });

    edTabbar.querySelector("#edNewTabBtn").addEventListener("click", createNewFile);
  }

  function openFile(folder, name) {
    let idx = openTabs.findIndex((t) => t.folder === folder && t.name === name);
    if (idx === -1) {
      openTabs.push({ folder, name });
      idx = openTabs.length - 1;
      saveTabs();
    }
    activeTabIdx = idx;
    selectedRowIdx = -1;
    cachedRows = null;
    currentPage = 0;
    renderTabs();
    renderTree();
    renderTable();
  }

  function closeTab(idx) {
    if (openTabs.length <= 1) return;
    openTabs.splice(idx, 1);
    if (activeTabIdx >= openTabs.length) activeTabIdx = openTabs.length - 1;
    selectedRowIdx = -1;
    cachedRows = null;
    currentPage = 0;
    saveTabs();
    renderTabs();
    renderTree();
    renderTable();
  }

  function createNewFile() {
    let num = 1;
    while (files.FFlags[`fflag_${num}.json`]) num++;
    const name = `fflag_${num}.json`;
    files.FFlags[name] = window.APP.get("setting_defaultTabContent") || "{\n}";
    persistFiles();
    openFolders.add("FFlags");
    openFile("FFlags", name);
    logLine(`Created FFlags/${name}`);
  }

  function openAddFFlagModal() {
    window.APP.openModal({
      title: "Add FFlag",
      subtitle: `Adding to ${activeTab().name}`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:11.5px;color:var(--fg3);margin-bottom:5px;">Name</label>
            <input type="text" class="ui-input" id="newFfName" placeholder="DFIntTaskSchedulerTargetFps" style="width:100%;font-family:var(--font-mono);">
          </div>
          <div style="display:grid;grid-template-columns:1fr 130px;gap:10px;">
            <div>
              <label style="display:block;font-size:11.5px;color:var(--fg3);margin-bottom:5px;">Value</label>
              <input type="text" class="ui-input" id="newFfVal" placeholder="240" style="width:100%;font-family:var(--font-mono);">
            </div>
            <div>
              <label style="display:block;font-size:11.5px;color:var(--fg3);margin-bottom:5px;">Type</label>
              <div id="newFfTypeSlot"></div>
            </div>
          </div>
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="addFfCancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="addFfSave">Add</button>`,
      onMount(m) {
        const nameInp = m.querySelector("#newFfName");
        const valInp = m.querySelector("#newFfVal");
        let chosenType = "Int";
        const typeSlot = m.querySelector("#newFfTypeSlot");
        typeSlot.replaceWith(window.APP.createCustomSelect({
          options: [
            { value: "Bool", label: "Bool" },
            { value: "Int", label: "Int" },
            { value: "String", label: "String" }
          ],
          value: chosenType,
          width: "100%",
          onChange: (v) => { chosenType = v; }
        }));
        nameInp.focus();

        m.querySelector("#addFfCancel").addEventListener("click", window.APP.closeModal);
        m.querySelector("#addFfSave").addEventListener("click", () => {
          const name = nameInp.value.trim();
          if (!name) return;
          const type = chosenType;
          let value = valInp.value.trim();
          if (type === "Bool") value = value.toLowerCase() === "true";
          else if (type === "Int") value = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;

          const rows = getActiveRows();
          const existing = rows.find((r) => r.name === name);
          if (existing) {
            existing.value = value;
            existing.type = type;
          } else {
            rows.push({ name, value, type });
          }
          saveActiveRows(rows);
          window.APP.closeModal();
          renderTable();
          logLine(`Added ${name} (${type}) = ${value}`);
          window.APP.toast("FFlag Added", name, "success");
        });
      }
    });
  }

  function showFileContextMenu(x, y, folder, name) {
    const layer = document.getElementById("ctxMenuLayer");
    if (!layer) return;
    layer.hidden = false;
    layer.innerHTML = `
      <div class="ctx-menu" style="left:${Math.min(x, window.innerWidth - 190)}px;top:${Math.min(y, window.innerHeight - 140)}px;">
        <button type="button" class="ctx-item" data-act="open">${window.ICONS.doc}<span>Open in Table</span></button>
        <button type="button" class="ctx-item" data-act="rename">${window.ICONS.pencil}<span>Rename</span></button>
        <div class="ctx-sep"></div>
        <button type="button" class="ctx-item is-danger" data-act="delete">${window.ICONS.trash}<span>Delete</span></button>
      </div>`;

    const closeCtx = () => {
      layer.hidden = true;
      layer.innerHTML = "";
    };

    layer.addEventListener("pointerdown", (e) => {
      if (e.target === layer) closeCtx();
    }, { once: true });

    layer.querySelectorAll(".ctx-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.act;
        closeCtx();
        if (act === "open") openFile(folder, name);
        else if (act === "rename") {
          window.APP.openModal({
            title: "Rename File",
            bodyHtml: `<input type="text" class="ui-input" id="renInput" value="${name}" style="width:100%;">`,
            footerHtml: `<button type="button" class="btn btn-secondary" id="renCancel">Cancel</button><button type="button" class="btn btn-primary" id="renSave">Rename</button>`,
            onMount(m) {
              const inp = m.querySelector("#renInput");
              inp.focus();
              inp.select();
              m.querySelector("#renCancel").addEventListener("click", window.APP.closeModal);
              m.querySelector("#renSave").addEventListener("click", () => {
                const next = inp.value.trim();
                if (!next || next === name || files[folder][next]) return;
                files[folder][next] = files[folder][name];
                delete files[folder][name];
                openTabs.forEach((t) => {
                  if (t.folder === folder && t.name === name) t.name = next;
                });
                window.APP.setJson("leito_editor_files", files);
                persistFiles();
                saveTabs();
                window.APP.closeModal();
                renderTabs();
                renderTree();
                renderTable();
              });
            }
          });
        } else if (act === "delete") {
          if (Object.keys(files[folder]).length <= 1 && folder === "FFlags") {
            window.APP.toast("Protected", "Keep at least one file in FFlags", "warning");
            return;
          }
          delete files[folder][name];
          openTabs = openTabs.filter((t) => !(t.folder === folder && t.name === name));
          if (!openTabs.length) openTabs = [{ folder: "FFlags", name: Object.keys(files.FFlags)[0] }];
          activeTabIdx = Math.min(activeTabIdx, openTabs.length - 1);
          persistFiles();
          saveTabs();
          renderTabs();
          renderTree();
          renderTable();
          logLine(`Deleted ${folder}/${name}`);
        }
      });
    });
  }

  spToggleBtn.addEventListener("click", () => {
    explorerCompact = !explorerCompact;
    localStorage.setItem("leito_explorer_compact", String(explorerCompact));
    spPanel.classList.toggle("is-compact", explorerCompact);
    const defSpan = spToggleBtn.querySelector(".sp-compact-default");
    defSpan.innerHTML = explorerCompact ? window.ICONS.folder : window.ICONS.sidebarPanel;
  });

  root.querySelector("#spNewFileBtn").addEventListener("click", createNewFile);

  spSearchInput.addEventListener("input", () => {
    explorerSearch = spSearchInput.value.trim().toLowerCase();
    renderTree();
  });

  ffSearchInput.addEventListener("input", () => {
    tableSearch = ffSearchInput.value.trim().toLowerCase();
    currentPage = 0;
    renderTable();
  });

  root.querySelector("#edAddRowBtn").addEventListener("click", openAddFFlagModal);

  root.querySelector("#edApplyBtn").addEventListener("click", () => {
    const rows = getActiveRows().filter((r) => r.name.trim() !== "");
    saveActiveRows(rows);
    if (window.COSMETICS) window.COSMETICS.recordMissionProgress("fflags", 1);
    if (window.SOUNDS) window.SOUNDS.play("success");
    logLine(`Applied ${rows.length} FFlags from ${activeTab().name}`);
    window.APP.toast("FFlags Applied", `${rows.length} flags saved`, "success");
    const payload = JSON.stringify(window.APP.collectMergedFFlagsObject(), null, 2);
    logLine("Sending apply flow to host...");
    window.APP.sendHost({ type: "applyFFlagsFlow", fflags: payload });
  });

  root.querySelector("#edClearBtn").addEventListener("click", () => {
    saveActiveRows([], true);
    currentPage = 0;
    renderTable();
    logLine(`Cleared ${activeTab().name}`);
  });

  const fileInput = root.querySelector("#edFileInput");
  root.querySelector("#edImportBtn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      files.FFlags[file.name] = text;
      persistFiles();
      openFolders.add("FFlags");
      openFile("FFlags", file.name);
      window.APP.notifyFFlagsChanged();
      logLine(`Imported ${file.name}`);
      window.APP.toast("Imported", file.name, "success");
    } catch (err) {
      const msg = (err && err.message) || String(err);
      logLine(`Import failed for ${file.name}: ${msg}`);
      window.APP.toast("Import failed", msg, "error");
    }
  });

  root.querySelector("#edExportBtn").addEventListener("click", () => {
    const tab = activeTab();
    const content = (files[tab.folder] && files[tab.folder][tab.name]) || "{}";
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = tab ? tab.name : DEFAULT_FF_NAME;
    a.click();
    URL.revokeObjectURL(url);
    logLine(`Exported ${tab.name}`);
  });

  root.querySelector("#edTermBtn").addEventListener("click", () => {
    termOpen = !termOpen;
    termEl.hidden = !termOpen;
    if (termOpen) window.APP.sendHost({ type: "getOuttopReport" });
  });

  root.querySelector("#edTermClear").addEventListener("click", () => {
    logs = [];
    termBody.innerHTML = "";
  });

  window.addEventListener("leito:setting", (e) => {
    const k = e.detail.key;
    if (k === "setting_explorerSide") {
      shell.classList.toggle("explorer-right", e.detail.value === "right");
    } else if (k === "setting_editorStatusBar") {
      statusBar.hidden = !e.detail.value;
    } else if (k === "setting_hideTerminal") {
      if (e.detail.value) termEl.hidden = true;
    } else if (k === "setting_statusBarFullPath") {
      updateStatusAndCounts(getActiveRows());
    }
  });

  window.addEventListener("leito:editor-reload", () => {
    files = loadFiles();
    cachedRows = null;
    renderTree();
    renderTable();
  });

  window.addEventListener("leito:editor-files-disk", (e) => {
    const disk = e.detail;
    if (!disk || typeof disk !== "object") return;
    const next = {
      FFlags: (disk.FFlags && Object.keys(disk.FFlags).length) ? disk.FFlags : { [DEFAULT_FF_NAME]: "{\n}" },
      Presets: (disk.Presets && typeof disk.Presets === "object") ? disk.Presets : {}
    };
    const localRows = getActiveRows();
    const diskRows = jsonToRows(next.FFlags[firstFFKey(next.FFlags)] || "{}");
    if (localRows.length > 0 && diskRows.length === 0) {
      persistFiles();
      return;
    }
    files = next;
    cachedRows = null;
    window.APP.setJson("leito_editor_files", files);
    openTabs = migrateTabs(openTabs, files);
    activeTabIdx = Math.min(activeTabIdx, openTabs.length - 1);
    renderTabs();
    renderTree();
    renderTable();
  });

  window.addEventListener("leito:native-logs", (e) => {
    const d = e.detail || {};
    if (Array.isArray(d.lines)) {
      d.lines.forEach((line) => {
        if (line && typeof line === "string") logLine(`[memory] ${line}`);
      });
    }
    if (typeof d.outtop === "string" && d.outtop.trim()) {
      const entries = d.outtop.trim().split(/\r?\n/).filter(Boolean);
      logLine(`[outtop] ${entries.length} active flags held by watchdog:`);
      entries.slice(0, 24).forEach((entry) => logLine(`  ${entry}`));
      if (entries.length > 24) logLine(`  ... +${entries.length - 24} more`);
    }
  });

  statusBar.hidden = !window.APP.get("setting_editorStatusBar");
  renderTabs();
  renderTree();
  renderTable();
  logLine("Workspace loaded.");
  window.APP.sendHost({ type: "getEditorFiles" });

  return {
    onShow() {
      renderTable();
    },
    openVirtualFile(name, content) {
      files.Presets[name] = content;
      persistFiles();
      openFolders.add("Presets");
      openFile("Presets", name);
      window.APP.notifyFFlagsChanged();
      logLine(`Opened Presets/${name}`);
    }
  };
};

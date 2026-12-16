import { exportSingleIntelXlsx, exportBatchIntelXlsx } from "./js/xlsx-export.js";

const STORAGE_KEY = "macaupulse_local_state_v1";

const WATCHLIST = [
  { code: "CT", name: "CT（中國電信澳門）", group: "Telecom", site: "https://www.1888.com.mo/", fb: "https://www.facebook.com/search/posts/?q=%E4%B8%AD%E5%9C%8B%E9%9B%BB%E4%BF%A1%E6%BE%B3%E9%96%80" },
  { code: "MTel", name: "MTel 電信", group: "Telecom", site: "https://www.mtel.mo/discount", fb: "https://www.facebook.com/search/posts/?q=MTel%E9%9B%BB%E4%BF%A1" },
  { code: "CU", name: "CU（中國聯通澳門）", group: "Telecom", site: "https://www.cuniq.com/", fb: "https://www.facebook.com/search/posts/?q=%E4%B8%AD%E5%9C%8B%E8%81%AF%E9%80%9A+%E6%BE%B3%E9%96%80" },
  { code: "CMHK", name: "CMHK（澳門／跨境／企業）", group: "Telecom", site: "https://www.hk.chinamobile.com/tc/home/plan", fb: "https://www.facebook.com/search/posts/?q=CMHK+%E6%BE%B3%E9%96%80" },
  { code: "HKBN_JOS", name: "HKBN JOS（澳門）", group: "SI_ICT", site: "https://www.hkbnes.com/web/gba/hkbnjos/", fb: "https://www.facebook.com/search/posts/?q=HKBN+JOS+%E6%BE%B3%E9%96%80" },
  { code: "BoardWare", name: "博維（BoardWare）", group: "SI_ICT", site: "https://www.boardware.com.mo/", fb: "https://www.facebook.com/search/posts/?q=BoardWare+%E5%8D%9A%E7%B6%AD" },
  { code: "GuangLian", name: "光聯世紀（Fnetlink）", group: "SI_ICT", site: "https://www.fnetlink.com/", fb: "https://www.facebook.com/search/posts/?q=%E5%85%89%E8%81%AF%E4%B8%96%E7%B4%80+%E6%BE%B3%E9%96%80" },
  { code: "NetCraft", name: "天網資訊科技（NetCraft）", group: "SI_ICT", site: "https://www.netcraft.com.mo/", fb: "https://www.facebook.com/search/posts/?q=NetCraft+%E5%A4%A9%E7%B6%B2%E8%B3%87%E8%A8%8A%E7%A7%91%E6%8A%80" },
  { code: "Alibaba", name: "阿里雲（澳門活動／生態）", group: "Cloud_Event", site: "https://www.alibabacloud.com/tc/eventswebinars_overview", fb: "https://www.facebook.com/search/posts/?q=%E9%98%BF%E9%87%8C%E9%9B%B2+%E6%BE%B3%E9%96%80" },
  { code: "Feishu", name: "飛書 / Lark（澳門活動）", group: "Cloud_Event", site: "https://www.feishu.cn/", fb: "https://www.facebook.com/search/posts/?q=%E9%A3%9B%E6%9B%B8+%E6%BE%B3%E9%96%80" },
  { code: "Tencent", name: "騰訊雲（澳門活動／生態）", group: "Cloud_Event", site: "https://www.tencentcloud.com/zh", fb: "https://www.facebook.com/search/posts/?q=%E9%A8%B0%E8%A8%8A%E9%9B%B2+%E6%BE%B3%E9%96%80" },
  { code: "CTT", name: "郵電局 CTT（電信監管）", group: "Policy", site: "https://telecommunications.ctt.gov.mo/", fb: "https://www.ctt.gov.mo/news/list/TEL" }
];

const PILLARS = [
  { key: "all", label: "全部情報", desc: "今日 5 大板塊總覽" },
  { key: "telecom_ict", label: "電信 / ICT / 雲", desc: "澳門營運商 Plan、本地 SI 及雲巨頭活動" },
  { key: "macau_policy", label: "澳門政策 / CTT", desc: "郵電局監管、經科局、琴澳及本地時事基建" },
  { key: "gba_trends", label: "港澳大灣區", desc: "香港及內地營運商新玩法、5G-A 與企業數碼轉型" },
  { key: "global_tech", label: "全球科技與終端", desc: "AI 產業、電信前沿及旗艦硬件動態" },
  { key: "deep_learn", label: "每日精選學習", desc: "商業策略、市場拆解與架構深度閱讀" }
];

const GROUP_LABELS = {
  Telecom: "電信營運商",
  SI_ICT: "本地 SI / ICT",
  Cloud_Event: "雲巨頭・澳門活動",
  Policy: "監管政策"
};

const STATUS_LABELS = {
  unread: "未讀",
  pending: "待匯報",
  reported: "已匯報",
  saved: "收藏"
};

const appState = {
  briefings: [],
  viewMode: "daily",
  currentDate: "",
  activePillar: "all",
  activeGroup: "all",
  activeStatus: "all",
  searchQuery: "",
  query: {
    keyword: "",
    company: "all",
    pillar: "all",
    changeType: "all",
    fromDate: "",
    toDate: ""
  },
  openNoteIds: new Set(),
  modalItem: null,
  editingItem: null,
  liveSyncAt: "",
  local: loadLocalState()
};

function loadLocalState() {
  const fallback = {
    theme: "light",
    statuses: {},
    notes: {},
    customItems: {},
    fbCheckedByDate: {},
    customFbUrls: {},
    webAppUrl: "",
    webAppToken: ""
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.local));
  } catch {
    showToast("本機儲存空間不足，請先匯出備份");
  }
}

function isWebAppConnected() {
  return Boolean(appState.local.webAppUrl && appState.local.webAppToken);
}

async function callWebAppApi(action, payload = {}, method = "POST") {
  if (!isWebAppConnected()) {
    throw new Error("尚未連接 Google Apps Script Web App");
  }
  const baseUrl = appState.local.webAppUrl.trim();
  const token = appState.local.webAppToken.trim();

  let res;
  if (method === "GET") {
    const u = new URL(baseUrl);
    u.searchParams.set("action", action);
    u.searchParams.set("token", token);
    res = await fetch(u.toString(), { method: "GET", redirect: "follow" });
  } else {
    // Use text/plain to avoid CORS preflight OPTIONS request on Apps Script
    res = await fetch(baseUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, token, ...payload })
    });
  }

  if (!res.ok) {
    throw new Error(`Web App HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || "Web App 回傳錯誤");
  }
  return data;
}

let cloudSyncTimer = null;
function schedulePrivateStateSync() {
  if (!isWebAppConnected()) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    syncPrivateStateToCloud(false).catch(() => {});
  }, 700);
}

async function syncPrivateStateToCloud(showMessage = true) {
  if (!isWebAppConnected()) return;
  await callWebAppApi("savePrivateState", {
    privateState: {
      __replace: true,
      statuses: appState.local.statuses,
      notes: appState.local.notes,
      fbCheckedByDate: appState.local.fbCheckedByDate,
      customFbUrls: appState.local.customFbUrls
    }
  });
  if (showMessage) showToast("已同步閱讀狀態與備註至私人雲端表");
}

async function pullLiveFromWebApp({ silent = false } = {}) {
  const data = await callWebAppApi("getAll", {}, "GET");
  if (Array.isArray(data.briefings) && data.briefings.length > 0) {
    appState.briefings = data.briefings;
    if (!appState.briefings.some((b) => b.date === appState.currentDate)) {
      const sortedDesc = [...appState.briefings].sort((a, b) => b.date.localeCompare(a.date));
      appState.currentDate = sortedDesc[0]?.date || "";
    }
  }
  if (data.privateState) {
    appState.local.statuses = { ...(data.privateState.statuses || {}), ...appState.local.statuses };
    appState.local.notes = { ...(data.privateState.notes || {}), ...appState.local.notes };
    appState.local.fbCheckedByDate = { ...(data.privateState.fbCheckedByDate || {}), ...appState.local.fbCheckedByDate };
    appState.local.customFbUrls = { ...(data.privateState.customFbUrls || {}), ...appState.local.customFbUrls };
    saveLocalState();
  }
  appState.liveSyncAt = new Date().toLocaleTimeString("zh-HK", { hour12: false, hour: "2-digit", minute: "2-digit" });
  updateWebAppUI();
  renderAll();
  if (!silent) showToast(`已從 Google Sheet 即時同步最新資料（${appState.liveSyncAt}）`);
}

function updateWebAppUI() {
  const openBtn = document.getElementById("openWebAppBtn");
  const pullBtn = document.getElementById("livePullBtn");
  const statusText = document.getElementById("webAppStatusText");
  const openStandalone = document.getElementById("waOpenStandaloneLink");
  const connected = isWebAppConnected();

  if (openBtn) {
    openBtn.textContent = connected ? "Web App 已連線" : "雲端 Web App";
    openBtn.classList.toggle("btn-connected", connected);
  }
  if (pullBtn) {
    pullBtn.classList.toggle("hidden", !connected);
  }
  if (statusText) {
    statusText.textContent = connected
      ? `已連線至 Google Apps Script Web App${appState.liveSyncAt ? `（最近即時拉取：${appState.liveSyncAt}）` : ""}`
      : "尚未連線（目前使用 09:15 / 17:00 自動同步靜態資料 + 本機儲存）";
  }
  if (openStandalone) {
    if (connected) {
      openStandalone.href = appState.local.webAppUrl;
      openStandalone.style.display = "inline-flex";
    } else {
      openStandalone.style.display = "none";
    }
  }
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeList(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeBriefing(rec) {
  const date = String(rec.date || "").trim();
  const telecomBase = safeList(rec.telecom_ict ?? rec.telecom_ict_json);
  const localCustom = Array.isArray(appState.local.customItems[date])
    ? appState.local.customItems[date]
    : [];

  return {
    date,
    daily_brief: rec.daily_brief || "",
    alert_count: Number(rec.alert_count) || telecomBase.length,
    telecom_ict: [...localCustom, ...telecomBase].map((it, idx) => ({
      ...it,
      id: it.id || `${date}-t-${idx + 1}`,
      pillarKey: "telecom_ict",
      pillarLabel: "電信 / ICT / 雲"
    })),
    macau_policy: safeList(rec.macau_policy ?? rec.macau_policy_json).map((it, idx) => ({
      ...it,
      id: it.id || `${date}-p-${idx + 1}`,
      pillarKey: "macau_policy",
      pillarLabel: "澳門政策 / CTT"
    })),
    gba_trends: safeList(rec.gba_trends ?? rec.gba_trends_json).map((it, idx) => ({
      ...it,
      id: it.id || `${date}-g-${idx + 1}`,
      pillarKey: "gba_trends",
      pillarLabel: "港澳大灣區"
    })),
    global_tech: safeList(rec.global_tech ?? rec.global_tech_json).map((it, idx) => ({
      ...it,
      id: it.id || `${date}-w-${idx + 1}`,
      pillarKey: "global_tech",
      pillarLabel: "全球科技與終端"
    })),
    deep_learn: safeList(rec.deep_learn ?? rec.deep_learn_json).map((it, idx) => ({
      ...it,
      id: it.id || `${date}-l-${idx + 1}`,
      pillarKey: "deep_learn",
      pillarLabel: "每日精選學習"
    }))
  };
}

function getCurrentBriefing() {
  const raw = appState.briefings.find((b) => b.date === appState.currentDate);
  return raw ? normalizeBriefing(raw) : null;
}

function getAllItems(briefing) {
  if (!briefing) return [];
  return [
    ...briefing.telecom_ict,
    ...briefing.macau_policy,
    ...briefing.gba_trends,
    ...briefing.global_tech,
    ...briefing.deep_learn
  ];
}

function getItemStatus(id) {
  return appState.local.statuses[id] || "unread";
}

function setItemStatus(id, status) {
  if (status === "unread") {
    delete appState.local.statuses[id];
  } else {
    appState.local.statuses[id] = status;
  }
  saveLocalState();
  schedulePrivateStateSync();
  renderAll();
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function applyTheme() {
  const isDark = appState.local.theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  document.getElementById("themeToggleBtn").textContent = isDark ? "淺色" : "深色";
}

function changeTypeBadgeClass(type) {
  if (type === "新Plan") return "badge-plan";
  if (type === "方案改動") return "badge-change";
  if (type === "活動預告") return "badge-event";
  if (type === "合作/中標") return "badge-deal";
  return "badge-neutral";
}

function formatDateDMY(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || "");
}

function matchesFilters(item) {
  if (appState.activePillar === "telecom_ict" && appState.activeGroup !== "all") {
    if (item.group !== appState.activeGroup && item.company_code !== appState.activeGroup) {
      return false;
    }
  }
  const st = getItemStatus(item.id);
  if (appState.activeStatus !== "all" && st !== appState.activeStatus) {
    return false;
  }
  const q = appState.searchQuery.trim().toLowerCase();
  if (q) {
    const hay = [
      item.company,
      item.company_code,
      item.tag,
      item.topic,
      item.title,
      item.diff_note,
      item.price_mop,
      item.impact,
      item.apply_to_work,
      ...(item.highlights || []),
      ...(item.takeaways || []),
      appState.local.notes[item.id] || ""
    ]
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function renderCard(item) {
  const status = getItemStatus(item.id);
  const noteText = appState.local.notes[item.id] || "";
  const isNoteOpen = appState.openNoteIds.has(item.id) || Boolean(noteText.trim());
  const bullets = item.highlights || item.takeaways || [];
  const impactText = item.impact || item.apply_to_work || "";
  const impactTitle = item.pillarKey === "deep_learn" ? "工作應用啟示：" : "市場影響分析：";

  const badges = [];
  if (item.company) {
    badges.push(`<span class="badge badge-company">${escapeHtml(item.company)}</span>`);
  } else if (item.tag || item.topic) {
    badges.push(`<span class="badge badge-company">${escapeHtml(item.tag || item.topic)}</span>`);
  }
  if (item.group && GROUP_LABELS[item.group]) {
    badges.push(`<span class="badge badge-group-tag">${escapeHtml(GROUP_LABELS[item.group])}</span>`);
  }
  if (item.change_type) {
    badges.push(`<span class="badge ${changeTypeBadgeClass(item.change_type)}">${escapeHtml(item.change_type)}</span>`);
  }
  if (item.reading_min) {
    badges.push(`<span class="badge badge-neutral">約 ${escapeHtml(item.reading_min)} 分鐘</span>`);
  }
  if (item.isCustom) {
    badges.push(`<span class="badge badge-local">本機快記</span>`);
  }

  const diffBlock =
    item.diff_note || item.price_mop
      ? `<div class="diff-strip">
          <div>${item.diff_note ? `<span class="diff-label">變化對比：</span>${escapeHtml(item.diff_note)}` : ""}</div>
          ${item.price_mop ? `<span class="price-pill">${escapeHtml(item.price_mop)}</span>` : ""}
        </div>`
      : "";

  const statusButtons = Object.entries(STATUS_LABELS)
    .map(([k, label]) => {
      const cls = status === k ? `status-btn active-${k}` : "status-btn";
      return `<button type="button" class="${cls}" data-action="status" data-id="${escapeHtml(item.id)}" data-status="${k}">${label}</button>`;
    })
    .join("");

  const customDeleteBtn = item.isCustom
    ? `<button type="button" class="btn btn-ghost btn-sm" data-action="delete-custom" data-id="${escapeHtml(item.id)}" title="刪除此筆本機快記">刪除</button>`
    : "";

  const editSheetBtn = isWebAppConnected() && !item.isCustom
    ? `<button type="button" class="btn btn-sm" data-action="edit-item" data-id="${escapeHtml(item.id)}">編輯 Sheet</button>`
    : "";

  return `
    <article class="card status-${status}" data-card-id="${escapeHtml(item.id)}">
      <div class="card-meta">
        <div class="badge-group">${badges.join("")}</div>
        <div class="card-date">${escapeHtml(item.launch_date || appState.currentDate)}${item.channel ? ` · ${escapeHtml(item.channel)}` : ""}</div>
      </div>

      <h3 class="card-title">${escapeHtml(item.title)}</h3>
      ${diffBlock}

      ${bullets.length ? `<ul class="bullet-list">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}

      ${impactText ? `<div class="impact-box"><span class="impact-label">${impactTitle}</span>${escapeHtml(impactText)}</div>` : ""}

      <div class="card-footer">
        <div class="status-pills" aria-label="追蹤狀態">${statusButtons}</div>
        <div class="card-actions">
          <button type="button" class="btn btn-sm" data-action="toggle-note" data-id="${escapeHtml(item.id)}">${noteText ? "備註 ✓" : "加備註"}</button>
          <button type="button" class="btn btn-sm" data-action="open-report" data-id="${escapeHtml(item.id)}">生成匯報</button>
          <button type="button" class="btn btn-sm" data-action="dl-xlsx" data-id="${escapeHtml(item.id)}">.xlsx</button>
          ${editSheetBtn}
          ${customDeleteBtn}
          ${item.source_url ? `<a class="source-link" href="${escapeHtml(item.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.source_name || "原文")} ↗</a>` : ""}
        </div>
      </div>

      ${isNoteOpen ? `
        <div class="note-box">
          <textarea data-note-id="${escapeHtml(item.id)}" placeholder="記低你嘅跟進重點、內部對比或待核實細節（僅存於本機，不會上傳公開試算表）...">${escapeHtml(noteText)}</textarea>
          <div class="note-hint">本機自動儲存 · 匯出 .xlsx 時會自動帶入 Remark 欄</div>
        </div>
      ` : ""}
    </article>
  `;
}

function renderDateControls() {
  const select = document.getElementById("dateSelect");
  const sortedDesc = [...appState.briefings].sort((a, b) => b.date.localeCompare(a.date));
  select.innerHTML = sortedDesc
    .map((b) => `<option value="${escapeHtml(b.date)}" ${b.date === appState.currentDate ? "selected" : ""}>${escapeHtml(b.date)}</option>`)
    .join("");

  const idx = sortedDesc.findIndex((b) => b.date === appState.currentDate);
  document.getElementById("prevDateBtn").disabled = idx === -1 || idx >= sortedDesc.length - 1;
  document.getElementById("nextDateBtn").disabled = idx <= 0;
}

function renderAll() {
  renderDateControls();
  const briefing = getCurrentBriefing();
  const feedRoot = document.getElementById("feedRoot");

  if (!briefing) {
    document.getElementById("briefDateLabel").textContent = "尚無資料";
    document.getElementById("dailyBriefText").textContent = "目前尚未同步到任何情報列，請確認 Google Sheet 或手動執行同步。";
    feedRoot.innerHTML = `<div class="empty-state">尚未載入任何日期資料。</div>`;
    return;
  }

  const allItems = getAllItems(briefing);
  const pendingCount = allItems.filter((it) => getItemStatus(it.id) === "pending").length;
  const reportedCount = allItems.filter((it) => getItemStatus(it.id) === "reported").length;
  const savedCount = allItems.filter((it) => getItemStatus(it.id) === "saved").length;

  document.getElementById("briefDateLabel").textContent = `${briefing.date} 晨間情報`;
  document.getElementById("dailyBriefText").textContent = briefing.daily_brief || "今日情報已就緒。";
  document.getElementById("kpiTelecom").textContent = String(briefing.telecom_ict.length);
  document.getElementById("kpiPending").textContent = String(pendingCount);
  document.getElementById("kpiReported").textContent = String(reportedCount);
  document.getElementById("kpiSaved").textContent = String(savedCount);
  document.getElementById("syncFooterMeta").textContent = `收錄期數：${appState.briefings.length} 日 · 目前檢視：${briefing.date}`;

  // Render Pillar Tabs
  const pillarCounts = {
    all: allItems.length,
    telecom_ict: briefing.telecom_ict.length,
    macau_policy: briefing.macau_policy.length,
    gba_trends: briefing.gba_trends.length,
    global_tech: briefing.global_tech.length,
    deep_learn: briefing.deep_learn.length
  };
  document.getElementById("pillarTabs").innerHTML = PILLARS.map(
    (p) => `
      <button type="button" role="tab" aria-selected="${appState.activePillar === p.key}" class="tab-btn ${appState.activePillar === p.key ? "active" : ""}" data-pillar="${p.key}">
        <span>${p.label}</span>
        <span class="tab-count">${pillarCounts[p.key]}</span>
      </button>
    `
  ).join("");

  // Sub-filters when viewing Telecom/ICT pillar
  const subFiltersEl = document.getElementById("subFilters");
  if (appState.activePillar === "telecom_ict") {
    const chips = [
      { key: "all", label: "全部對象" },
      { key: "Telecom", label: "電信營運商" },
      { key: "SI_ICT", label: "SI / ICT" },
      { key: "Cloud_Event", label: "雲巨頭澳門" }
    ];
    const companyCodes = [...new Set(briefing.telecom_ict.map((i) => i.company_code).filter(Boolean))];
    companyCodes.forEach((code) => chips.push({ key: code, label: code }));
    subFiltersEl.innerHTML = chips
      .map((c) => `<button type="button" class="chip ${appState.activeGroup === c.key ? "active" : ""}" data-group="${escapeHtml(c.key)}">${escapeHtml(c.label)}</button>`)
      .join("");
  } else {
    subFiltersEl.innerHTML = `<span style="font-size:12.5px;color:var(--ink-muted);">${escapeHtml(PILLARS.find((p) => p.key === appState.activePillar)?.desc || "")}</span>`;
  }

  // Status filter chips
  const statusChips = [
    { key: "all", label: "全部狀態" },
    { key: "unread", label: "未讀" },
    { key: "pending", label: `待匯報 (${pendingCount})` },
    { key: "reported", label: `已匯報 (${reportedCount})` },
    { key: "saved", label: `收藏 (${savedCount})` }
  ];
  document.getElementById("statusFilters").innerHTML = statusChips
    .map((s) => `<button type="button" class="chip ${appState.activeStatus === s.key ? "active" : ""}" data-status-filter="${s.key}">${escapeHtml(s.label)}</button>`)
    .join("");

  // Feed rendering
  const visiblePillars =
    appState.activePillar === "all"
      ? PILLARS.filter((p) => p.key !== "all")
      : PILLARS.filter((p) => p.key === appState.activePillar);

  let html = "";
  let totalRendered = 0;

  for (const pillar of visiblePillars) {
    const items = (briefing[pillar.key] || []).filter(matchesFilters);
    if (!items.length) continue;
    totalRendered += items.length;
    html += `
      <section class="pillar-section">
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(pillar.label)}</h2>
          <span class="section-meta">${items.length} 則 · ${escapeHtml(pillar.desc)}</span>
        </div>
        <div class="cards-stack">
          ${items.map(renderCard).join("")}
        </div>
      </section>
    `;
  }

  feedRoot.innerHTML =
    totalRendered > 0
      ? html
      : `<div class="empty-state">目前篩選條件下沒有符合的情報。可切換狀態為「全部狀態」或清除搜尋關鍵字。</div>`;

  if (appState.viewMode === "query") {
    renderQueryView();
  }
}

function getAllDatabaseItems() {
  const rows = [];
  for (const raw of appState.briefings) {
    const nb = normalizeBriefing(raw);
    for (const it of getAllItems(nb)) {
      const pubDate = (it.launch_date && /^\d{4}-\d{2}-\d{2}$/.test(it.launch_date)) ? it.launch_date : nb.date;
      rows.push({ ...it, __rowDate: nb.date, __pubDate: pubDate });
    }
  }
  rows.sort((a, b) => String(b.__pubDate || "").localeCompare(String(a.__pubDate || "")));
  return rows;
}

function getFilteredQueryItems() {
  const all = getAllDatabaseItems();
  const q = appState.query;
  const kw = q.keyword.trim().toLowerCase();

  return all.filter((it) => {
    if (q.pillar !== "all" && it.pillarKey !== q.pillar) return false;
    if (q.changeType !== "all" && (it.change_type || "") !== q.changeType) return false;
    if (q.company !== "all") {
      const code = it.company_code || "";
      const comp = it.company || it.tag || "";
      if (code !== q.company && !comp.includes(q.company)) return false;
    }
    if (q.fromDate && (it.__pubDate || "") < q.fromDate) return false;
    if (q.toDate && (it.__pubDate || "") > q.toDate) return false;
    if (kw) {
      const hay = [
        it.company, it.company_code, it.tag, it.topic, it.title,
        it.diff_note, it.price_mop, it.impact, it.apply_to_work,
        ...(it.highlights || []), ...(it.takeaways || []),
        appState.local.notes[it.id] || ""
      ].join(" ").toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}

function renderQueryView() {
  const all = getAllDatabaseItems();
  const dates = all.map((i) => i.__pubDate).filter(Boolean).sort();
  const minD = dates[0] || "--";
  const maxD = dates[dates.length - 1] || "--";
  document.getElementById("queryDbRangeMeta").textContent =
    `全庫共 ${appState.briefings.length} 個發布日 · ${all.length} 則情報（${minD} 至 ${maxD}）`;

  // Populate company dropdown once with Watchlist + any extra seen codes
  const qCompanyEl = document.getElementById("qCompany");
  if (qCompanyEl && qCompanyEl.options.length <= 1) {
    const seen = new Map();
    WATCHLIST.forEach((w) => seen.set(w.code, w.name));
    all.forEach((it) => {
      if (it.company_code && !seen.has(it.company_code)) {
        seen.set(it.company_code, it.company || it.company_code);
      }
    });
    for (const [code, label] of seen.entries()) {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = label;
      qCompanyEl.appendChild(opt);
    }
    qCompanyEl.value = appState.query.company;
  }

  const matched = getFilteredQueryItems();
  const byType = {};
  const byCompany = {};
  for (const it of matched) {
    const t = it.change_type || it.tag || it.pillarLabel || "其他";
    byType[t] = (byType[t] || 0) + 1;
    const c = it.company_code || it.company || it.tag || "其他";
    byCompany[c] = (byCompany[c] || 0) + 1;
  }

  const topCompanies = Object.entries(byCompany)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const statsHtml = `
    <div class="stat-summary-row">
      <div class="stat-pill"><strong>${matched.length}</strong> 則符合條件</div>
      <div class="stat-pill"><strong>${byType["新Plan"] || 0}</strong> 新Plan</div>
      <div class="stat-pill"><strong>${byType["方案改動"] || 0}</strong> 方案改動</div>
      <div class="stat-pill"><strong>${byType["活動預告"] || 0}</strong> 活動預告</div>
      <div class="stat-pill"><strong>${byType["合作/中標"] || 0}</strong> 合作/中標</div>
    </div>
    ${topCompanies.length ? `
      <div class="chip-row">
        <span style="font-size:12px;color:var(--ink-muted);">分佈統計：</span>
        ${topCompanies.map(([k, cnt]) => `<span class="chip">${escapeHtml(k)} · ${cnt}</span>`).join("")}
      </div>
    ` : ""}
  `;
  document.getElementById("queryStatsStrip").innerHTML = statsHtml;

  const root = document.getElementById("queryResultsRoot");
  if (!matched.length) {
    root.innerHTML = `<div class="empty-state">沒有符合查詢條件的新聞紀錄，請放寬日期或關鍵字。</div>`;
    return;
  }
  root.innerHTML = `
    <div class="cards-stack">
      ${matched.map(renderCard).join("")}
    </div>
  `;
}

// --- Email Draft & Single Report Modal ---
function buildEmailDraft(item) {
  const code = item.company_code || item.tag || "Market";
  const name = item.company || item.tag || "Market Intel";
  const dateStr = formatDateDMY(item.launch_date || appState.currentDate);
  const channel = item.channel || item.source_name || "Official Website / Public News";
  const actionVerb =
    item.change_type === "新Plan"
      ? "Launched"
      : item.change_type === "方案改動"
        ? "Updated"
        : item.change_type === "活動預告"
          ? "Event / Workshop"
          : "Update";
  const subject = `${code} ${actionVerb} - ${item.title}`;
  const bullets = item.highlights || item.takeaways || [];
  const impact = item.impact || item.apply_to_work || "";
  const note = appState.local.notes[item.id] || "";

  const htmlBody = `
    <div style="font-family:Calibri,Arial,'Noto Sans TC',sans-serif;font-size:14px;color:#111827;line-height:1.6;">
      <p style="margin:0 0 6px;"><u><b>${escapeHtml(code)}</b></u></p>
      <p style="margin:0 0 10px;"><b>${escapeHtml(item.title)}</b></p>
      <p style="margin:0 0 2px;">Launch date: ${escapeHtml(dateStr)}</p>
      <p style="margin:0 0 12px;">Promotion channel: ${escapeHtml(channel)}</p>
      <table style="border-collapse:collapse;width:100%;max-width:640px;margin-bottom:12px;font-size:13px;">
        <thead>
          <tr style="background:#0F766E;color:#FFFFFF;">
            <th style="border:1px solid #CBD5E1;padding:6px 10px;text-align:left;width:28%;">Item</th>
            <th style="border:1px solid #CBD5E1;padding:6px 10px;text-align:left;">Detail</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;background:#F8FAFC;">Company</td>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;">${escapeHtml(name)}</td>
          </tr>
          <tr style="background:#E2EFDA;">
            <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;">Offer / Price (MOP)</td>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;">${escapeHtml(item.price_mop || "See details below")}</td>
          </tr>
          <tr style="background:#E2EFDA;">
            <td style="border:1px solid #CBD5E1;padding:6px 10px;font-weight:600;">Change vs Previous</td>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;">${escapeHtml(item.diff_note || "Initial capture / see details")}</td>
          </tr>
        </tbody>
      </table>
      <p style="margin:0 0 4px;"><b>Detail:</b></p>
      <ol style="margin:0 0 12px;padding-left:20px;">
        ${bullets.map((b) => `<li style="margin-bottom:4px;">${escapeHtml(b)}</li>`).join("")}
      </ol>
      ${impact ? `<p style="margin:0 0 10px;"><b>Market Impact:</b> ${escapeHtml(impact)}</p>` : ""}
      ${note ? `<p style="margin:0 0 10px;"><b>Remark:</b> ${escapeHtml(note)}</p>` : ""}
      ${item.source_url ? `<p style="margin:0 0 10px;"><b>Source:</b> <a href="${escapeHtml(item.source_url)}">${escapeHtml(item.source_url)}</a></p>` : ""}
      <p style="margin:12px 0 0;color:#6B7280;font-size:12px;">[Screenshot placement: Left — Facebook/WeChat post text capture | Right — Official poster / plan table]</p>
    </div>
  `.trim();

  const plainBody = [
    code,
    item.title,
    `Launch date: ${dateStr}`,
    `Promotion channel: ${channel}`,
    item.price_mop ? `Offer / Price (MOP): ${item.price_mop}` : "",
    item.diff_note ? `Change vs Previous: ${item.diff_note}` : "",
    "",
    "Detail:",
    ...bullets.map((b, i) => `${i + 1}. ${b}`),
    impact ? `\nMarket Impact: ${impact}` : "",
    note ? `Remark: ${note}` : "",
    item.source_url ? `Source: ${item.source_url}` : ""
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  return { subject, htmlBody, plainBody };
}

function openReportModal(item) {
  appState.modalItem = item;
  const draft = buildEmailDraft(item);
  document.getElementById("emailSubjectInput").value = draft.subject;
  document.getElementById("emailHtmlPreview").innerHTML = draft.htmlBody;
  document.getElementById("backdrop").classList.add("open");
  document.getElementById("reportModal").classList.add("open");
}

function openEditModal(item) {
  appState.editingItem = item;
  document.getElementById("eiCompany").value = item.company || item.tag || item.topic || "";
  document.getElementById("eiChangeType").value = item.change_type || "動態";
  document.getElementById("eiTitle").value = item.title || "";
  document.getElementById("eiPrice").value = item.price_mop || "";
  document.getElementById("eiChannel").value = item.channel || item.source_name || "";
  document.getElementById("eiDiff").value = item.diff_note || "";
  document.getElementById("eiHighlights").value = (item.highlights || item.takeaways || []).join("\n");
  document.getElementById("eiImpact").value = item.impact || item.apply_to_work || "";
  document.getElementById("eiUrl").value = item.source_url || "";
  document.getElementById("backdrop").classList.add("open");
  document.getElementById("editItemModal").classList.add("open");
}

function closeAllOverlays() {
  document.getElementById("backdrop").classList.remove("open");
  document.getElementById("watchlistDrawer").classList.remove("open");
  document.getElementById("reportModal").classList.remove("open");
  document.getElementById("backupModal").classList.remove("open");
  document.getElementById("webAppModal").classList.remove("open");
  document.getElementById("editItemModal").classList.remove("open");
}

// --- Watchlist Drawer ---
function renderWatchlistDrawer() {
  const dateKey = appState.currentDate || new Date().toISOString().slice(0, 10);
  const checkedSet = new Set(appState.local.fbCheckedByDate[dateKey] || []);
  const pct = Math.round((checkedSet.size / WATCHLIST.length) * 100);
  document.getElementById("sweepCounter").textContent = `${checkedSet.size} / ${WATCHLIST.length}`;
  document.getElementById("sweepFill").style.width = `${pct}%`;

  const groups = ["Telecom", "SI_ICT", "Cloud_Event", "Policy"];
  let html = "";
  for (const g of groups) {
    const members = WATCHLIST.filter((w) => w.group === g);
    html += `<div class="watch-group-label">${escapeHtml(GROUP_LABELS[g])}</div>`;
    for (const w of members) {
      const isChecked = checkedSet.has(w.code);
      const fbUrl = appState.local.customFbUrls[w.code] || w.fb;
      html += `
        <div class="watch-row ${isChecked ? "checked" : ""}">
          <label class="watch-left" style="cursor:pointer;">
            <input type="checkbox" data-watch-check="${escapeHtml(w.code)}" ${isChecked ? "checked" : ""} />
            <span class="watch-name">${escapeHtml(w.name)}</span>
          </label>
          <div class="watch-links">
            <a class="btn btn-sm" href="${escapeHtml(w.site)}" target="_blank" rel="noopener noreferrer">官網 ↗</a>
            <a class="btn btn-sm" href="${escapeHtml(fbUrl)}" target="_blank" rel="noopener noreferrer">FB ↗</a>
            <button type="button" class="btn btn-ghost btn-sm" data-edit-fb="${escapeHtml(w.code)}" title="自訂此公司專頁 FB 連結">✎</button>
          </div>
        </div>
      `;
    }
  }
  document.getElementById("watchlistContainer").innerHTML = html;

  const qaCompany = document.getElementById("qaCompany");
  if (!qaCompany.options.length) {
    qaCompany.innerHTML = WATCHLIST.filter((w) => w.group !== "Policy")
      .map((w) => `<option value="${escapeHtml(w.code)}">${escapeHtml(w.name)}</option>`)
      .join("");
  }
}

function setViewMode(mode) {
  appState.viewMode = mode;
  const isQuery = mode === "query";
  document.getElementById("dailyView").classList.toggle("hidden", isQuery);
  document.getElementById("queryView").classList.toggle("hidden", !isQuery);
  document.getElementById("dateNavWrap").classList.toggle("hidden", isQuery);
  document.getElementById("modeDailyBtn").classList.toggle("active", !isQuery);
  document.getElementById("modeQueryBtn").classList.toggle("active", isQuery);
  if (isQuery) {
    renderQueryView();
  } else {
    renderAll();
  }
}

function handleCardActionClick(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const item = getAllDatabaseItems().find((i) => i.id === id);

  if (action === "status") {
    setItemStatus(id, btn.dataset.status);
  } else if (action === "toggle-note") {
    if (appState.openNoteIds.has(id)) appState.openNoteIds.delete(id);
    else appState.openNoteIds.add(id);
    renderAll();
  } else if (action === "open-report" && item) {
    openReportModal(item);
  } else if (action === "edit-item" && item) {
    openEditModal(item);
  } else if (action === "dl-xlsx" && item) {
    exportSingleIntelXlsx(item, {
      briefingDate: item.__pubDate || appState.currentDate,
      personalNote: appState.local.notes[item.id] || ""
    });
    showToast("已下載單則 .xlsx 競品報告");
  } else if (action === "delete-custom") {
    const dKey = item?.__rowDate || appState.currentDate;
    const list = appState.local.customItems[dKey] || [];
    appState.local.customItems[dKey] = list.filter((x) => x.id !== id);
    saveLocalState();
    renderAll();
    showToast("已刪除本機快記");
  }
}

function handleCardNoteInput(e) {
  const ta = e.target.closest("textarea[data-note-id]");
  if (!ta) return;
  const id = ta.dataset.noteId;
  if (ta.value.trim()) appState.local.notes[id] = ta.value;
  else delete appState.local.notes[id];
  saveLocalState();
  schedulePrivateStateSync();
}

function bindEvents() {
  document.getElementById("modeDailyBtn").addEventListener("click", () => setViewMode("daily"));
  document.getElementById("modeQueryBtn").addEventListener("click", () => setViewMode("query"));

  document.getElementById("qKeyword").addEventListener("input", (e) => {
    appState.query.keyword = e.target.value;
    renderQueryView();
  });
  document.getElementById("qCompany").addEventListener("change", (e) => {
    appState.query.company = e.target.value;
    renderQueryView();
  });
  document.getElementById("qPillar").addEventListener("change", (e) => {
    appState.query.pillar = e.target.value;
    renderQueryView();
  });
  document.getElementById("qChangeType").addEventListener("change", (e) => {
    appState.query.changeType = e.target.value;
    renderQueryView();
  });
  document.getElementById("qFromDate").addEventListener("change", (e) => {
    appState.query.fromDate = e.target.value;
    renderQueryView();
  });
  document.getElementById("qToDate").addEventListener("change", (e) => {
    appState.query.toDate = e.target.value;
    renderQueryView();
  });
  document.querySelectorAll("[data-qrange]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const days = Number(btn.dataset.qrange);
      const end = new Date();
      const start = new Date(end.getTime() - days * 86400000);
      const toIso = end.toISOString().slice(0, 10);
      const fromIso = start.toISOString().slice(0, 10);
      appState.query.fromDate = fromIso;
      appState.query.toDate = toIso;
      document.getElementById("qFromDate").value = fromIso;
      document.getElementById("qToDate").value = toIso;
      renderQueryView();
    });
  });
  document.getElementById("qResetBtn").addEventListener("click", () => {
    appState.query = { keyword: "", company: "all", pillar: "all", changeType: "all", fromDate: "", toDate: "" };
    document.getElementById("qKeyword").value = "";
    document.getElementById("qCompany").value = "all";
    document.getElementById("qPillar").value = "all";
    document.getElementById("qChangeType").value = "all";
    document.getElementById("qFromDate").value = "";
    document.getElementById("qToDate").value = "";
    renderQueryView();
  });
  document.getElementById("qExportXlsxBtn").addEventListener("click", () => {
    const matched = getFilteredQueryItems();
    if (!matched.length) {
      showToast("沒有可匯出的查詢結果");
      return;
    }
    exportBatchIntelXlsx(matched, {
      briefingDate: new Date().toISOString().slice(0, 10),
      notesMap: appState.local.notes,
      statusMap: appState.local.statuses,
      label: "Database_Query"
    });
    showToast(`已匯出 ${matched.length} 筆全庫查詢結果至 .xlsx`);
  });

  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    appState.local.theme = appState.local.theme === "dark" ? "light" : "dark";
    saveLocalState();
    applyTheme();
  });

  document.getElementById("dateSelect").addEventListener("change", (e) => {
    appState.currentDate = e.target.value;
    renderAll();
  });

  document.getElementById("prevDateBtn").addEventListener("click", () => {
    const sorted = [...appState.briefings].sort((a, b) => b.date.localeCompare(a.date));
    const idx = sorted.findIndex((b) => b.date === appState.currentDate);
    if (idx >= 0 && idx < sorted.length - 1) {
      appState.currentDate = sorted[idx + 1].date;
      renderAll();
    }
  });

  document.getElementById("nextDateBtn").addEventListener("click", () => {
    const sorted = [...appState.briefings].sort((a, b) => b.date.localeCompare(a.date));
    const idx = sorted.findIndex((b) => b.date === appState.currentDate);
    if (idx > 0) {
      appState.currentDate = sorted[idx - 1].date;
      renderAll();
    }
  });

  document.querySelectorAll("[data-kpi]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.kpi;
      if (k === "telecom") {
        appState.activePillar = "telecom_ict";
        appState.activeStatus = "all";
      } else {
        appState.activePillar = "all";
        appState.activeStatus = k;
      }
      renderAll();
    });
  });

  document.getElementById("pillarTabs").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pillar]");
    if (!btn) return;
    appState.activePillar = btn.dataset.pillar;
    appState.activeGroup = "all";
    renderAll();
  });

  document.getElementById("subFilters").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-group]");
    if (!chip) return;
    appState.activeGroup = chip.dataset.group;
    renderAll();
  });

  document.getElementById("statusFilters").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-status-filter]");
    if (!chip) return;
    appState.activeStatus = chip.dataset.statusFilter;
    renderAll();
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    appState.searchQuery = e.target.value;
    renderAll();
  });

  // Delegated card actions for both Daily and Full-Database Query views
  document.getElementById("feedRoot").addEventListener("click", handleCardActionClick);
  document.getElementById("queryResultsRoot").addEventListener("click", handleCardActionClick);
  document.getElementById("feedRoot").addEventListener("input", handleCardNoteInput);
  document.getElementById("queryResultsRoot").addEventListener("input", handleCardNoteInput);

  // Batch Excel Export
  document.getElementById("exportBatchBtn").addEventListener("click", () => {
    const briefing = getCurrentBriefing();
    if (!briefing) return;
    const allItems = getAllItems(briefing);
    const pending = allItems.filter((it) => getItemStatus(it.id) === "pending");
    const targets = pending.length ? pending : briefing.telecom_ict;
    const label = pending.length ? "Pending_Updates" : "Telecom_ICT_Digest";
    if (!targets.length) {
      showToast("今日暫無可匯出項目");
      return;
    }
    exportBatchIntelXlsx(targets, {
      briefingDate: appState.currentDate,
      notesMap: appState.local.notes,
      statusMap: appState.local.statuses,
      label
    });
    showToast(`已匯出 ${targets.length} 筆情報至 .xlsx`);
  });

  // Watchlist Drawer open/close
  document.getElementById("openWatchlistBtn").addEventListener("click", () => {
    renderWatchlistDrawer();
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("watchlistDrawer").classList.add("open");
  });
  document.getElementById("closeWatchlistBtn").addEventListener("click", closeAllOverlays);
  document.getElementById("closeReportBtn").addEventListener("click", closeAllOverlays);
  document.getElementById("closeBackupBtn").addEventListener("click", closeAllOverlays);
  document.getElementById("closeWebAppBtn").addEventListener("click", closeAllOverlays);
  document.getElementById("closeEditItemBtn").addEventListener("click", closeAllOverlays);
  document.getElementById("backdrop").addEventListener("click", closeAllOverlays);

  // Web App Connection Modal & Live Pull
  document.getElementById("openWebAppBtn").addEventListener("click", () => {
    document.getElementById("waUrlInput").value = appState.local.webAppUrl || "";
    document.getElementById("waTokenInput").value = appState.local.webAppToken || "";
    updateWebAppUI();
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("webAppModal").classList.add("open");
  });

  document.getElementById("livePullBtn").addEventListener("click", async () => {
    try {
      showToast("正在從 Google Sheet 即時拉取...");
      await pullLiveFromWebApp({ silent: false });
    } catch (err) {
      showToast(`即時拉取失敗：${err.message}`);
    }
  });

  document.getElementById("waConnectBtn").addEventListener("click", async () => {
    const url = document.getElementById("waUrlInput").value.trim();
    const tok = document.getElementById("waTokenInput").value.trim();
    if (!url || !tok) {
      showToast("請填入 Web App URL 及存取密碼");
      return;
    }
    const prevUrl = appState.local.webAppUrl;
    const prevTok = appState.local.webAppToken;
    appState.local.webAppUrl = url;
    appState.local.webAppToken = tok;
    try {
      await callWebAppApi("ping", {}, "GET");
      saveLocalState();
      await pullLiveFromWebApp({ silent: true });
      updateWebAppUI();
      showToast("Web App 連線成功！已啟用 Google Sheet 即時雙向寫入");
    } catch (err) {
      appState.local.webAppUrl = prevUrl;
      appState.local.webAppToken = prevTok;
      showToast(`連線失敗：${err.message}`);
    }
  });

  document.getElementById("waPullBtn").addEventListener("click", async () => {
    try {
      await pullLiveFromWebApp({ silent: false });
    } catch (err) {
      showToast(`拉取失敗：${err.message}`);
    }
  });

  document.getElementById("waPushStateBtn").addEventListener("click", async () => {
    try {
      await syncPrivateStateToCloud(true);
    } catch (err) {
      showToast(`同步失敗：${err.message}`);
    }
  });

  document.getElementById("waDisconnectBtn").addEventListener("click", () => {
    appState.local.webAppUrl = "";
    appState.local.webAppToken = "";
    appState.liveSyncAt = "";
    saveLocalState();
    updateWebAppUI();
    renderAll();
    document.getElementById("waUrlInput").value = "";
    document.getElementById("waTokenInput").value = "";
    showToast("已中斷 Web App 連線，切回本機模式");
  });

  // Edit Item Modal (Write back to Google Sheet)
  document.getElementById("editItemForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const orig = appState.editingItem;
    if (!orig) return;
    const bullets = document.getElementById("eiHighlights").value.trim().split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const updated = { ...orig };
    const compVal = document.getElementById("eiCompany").value.trim();

    if (orig.pillarKey === "telecom_ict") {
      updated.company = compVal;
      updated.change_type = document.getElementById("eiChangeType").value;
      updated.price_mop = document.getElementById("eiPrice").value.trim();
      updated.channel = document.getElementById("eiChannel").value.trim();
      updated.diff_note = document.getElementById("eiDiff").value.trim();
      updated.highlights = bullets;
      updated.impact = document.getElementById("eiImpact").value.trim();
    } else if (orig.pillarKey === "deep_learn") {
      updated.topic = compVal;
      updated.takeaways = bullets;
      updated.apply_to_work = document.getElementById("eiImpact").value.trim();
    } else {
      updated.tag = compVal;
      updated.highlights = bullets;
      updated.impact = document.getElementById("eiImpact").value.trim();
    }
    updated.title = document.getElementById("eiTitle").value.trim();
    updated.source_url = document.getElementById("eiUrl").value.trim();

    try {
      showToast("正在寫回 Google Sheet...");
      await callWebAppApi("upsertItem", {
        date: appState.currentDate,
        pillarKey: orig.pillarKey,
        item: updated
      });
      await pullLiveFromWebApp({ silent: true });
      closeAllOverlays();
      showToast("已寫回《MacauPulse_資料庫》Google Sheet");
    } catch (err) {
      showToast(`寫入失敗：${err.message}`);
    }
  });

  document.getElementById("eiDeleteSheetBtn").addEventListener("click", async () => {
    const orig = appState.editingItem;
    if (!orig) return;
    if (!window.confirm("確定要從 Google Sheet 永久刪除此則情報？")) return;
    try {
      await callWebAppApi("deleteItem", {
        date: appState.currentDate,
        pillarKey: orig.pillarKey,
        id: orig.id
      });
      await pullLiveFromWebApp({ silent: true });
      closeAllOverlays();
      showToast("已從 Google Sheet 刪除");
    } catch (err) {
      showToast(`刪除失敗：${err.message}`);
    }
  });

  document.getElementById("watchlistContainer").addEventListener("change", (e) => {
    const cb = e.target.closest("input[data-watch-check]");
    if (!cb) return;
    const code = cb.dataset.watchCheck;
    const dateKey = appState.currentDate || new Date().toISOString().slice(0, 10);
    const set = new Set(appState.local.fbCheckedByDate[dateKey] || []);
    if (cb.checked) set.add(code);
    else set.delete(code);
    appState.local.fbCheckedByDate[dateKey] = Array.from(set);
    saveLocalState();
    schedulePrivateStateSync();
    renderWatchlistDrawer();
  });

  document.getElementById("watchlistContainer").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-edit-fb]");
    if (!btn) return;
    const code = btn.dataset.editFb;
    const w = WATCHLIST.find((x) => x.code === code);
    const current = appState.local.customFbUrls[code] || w?.fb || "";
    const nextUrl = window.prompt(`輸入 ${w?.name || code} 的專屬 Facebook 專頁網址（留空恢復預設）：`, current);
    if (nextUrl === null) return;
    if (nextUrl.trim()) appState.local.customFbUrls[code] = nextUrl.trim();
    else delete appState.local.customFbUrls[code];
    saveLocalState();
    schedulePrivateStateSync();
    renderWatchlistDrawer();
    showToast("已更新專屬 Facebook 連結");
  });

  // Quick Add Manual Record (Local + Optional direct write to Google Sheet via Web App)
  document.getElementById("quickAddForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("qaCompany").value;
    const w = WATCHLIST.find((x) => x.code === code);
    const title = document.getElementById("qaTitle").value.trim();
    const highlightsRaw = document.getElementById("qaHighlights").value.trim();
    if (!title || !highlightsRaw) return;

    const dateKey = appState.currentDate || new Date().toISOString().slice(0, 10);
    const syncToSheet = Boolean(document.getElementById("qaSyncToSheet")?.checked) && isWebAppConnected();
    const id = `${dateKey}-${syncToSheet ? "web" : "local"}-${Date.now()}`;

    const newItem = {
      id,
      company: w ? w.name : code,
      company_code: code,
      group: w ? w.group : "Telecom",
      change_type: document.getElementById("qaChangeType").value,
      title,
      launch_date: dateKey,
      channel: document.getElementById("qaChannel").value.trim() || "Facebook",
      diff_note: document.getElementById("qaDiff").value.trim(),
      price_mop: document.getElementById("qaPrice").value.trim(),
      highlights: highlightsRaw.split(/\n+/).map((s) => s.trim()).filter(Boolean),
      impact: "手動巡查補充紀錄（已收錄至情報看板，可直接生成匯報）。",
      source_name: syncToSheet ? "Web App 巡查寫入" : "手動快記來源",
      source_url: document.getElementById("qaUrl").value.trim(),
      isCustom: !syncToSheet
    };

    appState.local.statuses[id] = "pending";

    if (syncToSheet) {
      try {
        showToast("正在寫入 Google Sheet 資料庫...");
        await callWebAppApi("upsertItem", { date: dateKey, pillarKey: "telecom_ict", item: newItem });
        saveLocalState();
        schedulePrivateStateSync();
        await pullLiveFromWebApp({ silent: true });
        e.target.reset();
        document.getElementById("qaChannel").value = "Facebook / 官網";
        closeAllOverlays();
        appState.activePillar = "telecom_ict";
        appState.activeStatus = "all";
        renderAll();
        showToast("已直接寫入《MacauPulse_資料庫》並標記「待匯報」");
        return;
      } catch (err) {
        showToast(`寫入 Sheet 失敗，已暫存本機：${err.message}`);
        newItem.isCustom = true;
      }
    }

    if (!Array.isArray(appState.local.customItems[dateKey])) {
      appState.local.customItems[dateKey] = [];
    }
    appState.local.customItems[dateKey].unshift(newItem);
    saveLocalState();

    e.target.reset();
    document.getElementById("qaChannel").value = "Facebook / 官網";
    closeAllOverlays();
    appState.activePillar = "telecom_ict";
    appState.activeStatus = "all";
    renderAll();
    showToast("已加入今日看板並標記「待匯報」");
  });

  // Report Modal actions
  document.getElementById("copyRichEmailBtn").addEventListener("click", async () => {
    if (!appState.modalItem) return;
    const draft = buildEmailDraft(appState.modalItem);
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        const htmlBlob = new Blob([draft.htmlBody], { type: "text/html" });
        const textBlob = new Blob([`${draft.subject}\n\n${draft.plainBody}`], { type: "text/plain" });
        await navigator.clipboard.write([new ClipboardItem({ "text/html": htmlBlob, "text/plain": textBlob })]);
      } else {
        await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.plainBody}`);
      }
      showToast("已複製富文本 Email（直接貼入 Outlook / Gmail 保留表格格式）");
    } catch {
      showToast("瀏覽器權限限制，請改用「複製純文字」");
    }
  });

  document.getElementById("copyPlainEmailBtn").addEventListener("click", async () => {
    if (!appState.modalItem) return;
    const draft = buildEmailDraft(appState.modalItem);
    await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.plainBody}`);
    showToast("已複製純文字 Email 草案");
  });

  document.getElementById("downloadSingleXlsxBtn").addEventListener("click", () => {
    if (!appState.modalItem) return;
    exportSingleIntelXlsx(appState.modalItem, {
      briefingDate: appState.currentDate,
      personalNote: appState.local.notes[appState.modalItem.id] || ""
    });
    showToast("已下載 .xlsx 競品報告");
  });

  document.getElementById("markReportedModalBtn").addEventListener("click", () => {
    if (!appState.modalItem) return;
    setItemStatus(appState.modalItem.id, "reported");
    closeAllOverlays();
    showToast("已標記為「已匯報 ✓」");
  });

  // Backup Modal
  document.getElementById("openBackupBtn").addEventListener("click", () => {
    document.getElementById("importStateTextarea").value = "";
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("backupModal").classList.add("open");
  });

  document.getElementById("exportStateFileBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(appState.local, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `macaupulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 600);
    showToast("已下載本機狀態備份檔");
  });

  document.getElementById("copyStateJsonBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText(JSON.stringify(appState.local));
    showToast("已複製 JSON 狀態碼");
  });

  document.getElementById("importStateBtn").addEventListener("click", () => {
    const raw = document.getElementById("importStateTextarea").value.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      appState.local = { ...appState.local, ...parsed };
      saveLocalState();
      applyTheme();
      updateWebAppUI();
      renderAll();
      closeAllOverlays();
      showToast("已還原本機狀態");
    } catch {
      showToast("JSON 格式錯誤，請檢查貼上內容");
    }
  });
}

async function init() {
  applyTheme();
  updateWebAppUI();
  bindEvents();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  try {
    const res = await fetch("./data/briefings.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    appState.briefings = Array.isArray(data) ? data : [];
    const sortedDesc = [...appState.briefings].sort((a, b) => b.date.localeCompare(a.date));
    appState.currentDate = sortedDesc[0]?.date || "";
    renderAll();
  } catch (err) {
    document.getElementById("dailyBriefText").textContent = `載入情報資料失敗（${err.message}），請稍後重新整理。`;
    document.getElementById("feedRoot").innerHTML = `<div class="empty-state">無法讀取 <code>./data/briefings.json</code>，請檢查網路或同步狀態。</div>`;
  }

  if (isWebAppConnected()) {
    pullLiveFromWebApp({ silent: true }).catch(() => {});
  }
}

init();

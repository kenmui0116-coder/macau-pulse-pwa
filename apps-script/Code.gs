/**
 * MacauPulse — Google Apps Script Web App Backend
 *
 * 綁定於《MacauPulse_資料庫》試算表，提供兩大能力：
 * 1. 獨立網頁應用（Web App UI）：直接打開部署網址即可閱讀、編輯與新增情報至 Google Sheet。
 * 2. 雙向 JSON API（供 GitHub Pages PWA 呼叫）：支援即時拉取最新資料、直接寫入/修改 Sheet 情報列，
 *    並將個人閱讀狀態與備註安全儲存於獨立的私人試算表（MacauPulse_Private_State），不污染公開資料庫。
 */

const MAIN_HEADERS = [
  "date",
  "daily_brief",
  "alert_count",
  "telecom_ict_json",
  "macau_policy_json",
  "gba_trends_json",
  "global_tech_json",
  "deep_learn_json"
];

const PILLAR_COLUMN_MAP = {
  telecom_ict: "telecom_ict_json",
  macau_policy: "macau_policy_json",
  gba_trends: "gba_trends_json",
  global_tech: "global_tech_json",
  deep_learn: "deep_learn_json"
};

const PROP_TOKEN_KEY = "MACAUPULSE_API_TOKEN";
const PROP_PRIVATE_SHEET_ID = "MACAUPULSE_PRIVATE_SHEET_ID";

/**
 * 建議在 Apps Script 編輯器手動執行一次（或直接透過網頁首次設定）
 */
function setupMacauPulseToken() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(PROP_TOKEN_KEY)) {
    const generated = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
    props.setProperty(PROP_TOKEN_KEY, generated);
    Logger.log("已自動產生 MacauPulse 存取 Token：" + generated);
  } else {
    Logger.log("現有 MacauPulse 存取 Token：" + props.getProperty(PROP_TOKEN_KEY));
  }
  getOrCreatePrivateSpreadsheet_();
}

function getMainSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error("找不到綁定的試算表，請從《MacauPulse_資料庫》的「擴充功能 > Apps Script」建立此腳本。");
  }
  const sheet = ss.getSheets()[0];
  ensureMainHeaders_(sheet);
  return sheet;
}

function ensureMainHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(MAIN_HEADERS);
    return;
  }
  const firstRow = sheet.getRange(1, 1, 1, MAIN_HEADERS.length).getValues()[0];
  if (!String(firstRow[0] || "").trim()) {
    sheet.getRange(1, 1, 1, MAIN_HEADERS.length).setValues([MAIN_HEADERS]);
  }
}

function getOrCreatePrivateSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let privId = props.getProperty(PROP_PRIVATE_SHEET_ID);
  if (privId) {
    try {
      const ss = SpreadsheetApp.openById(privId);
      return ss;
    } catch (e) {
      // Recreate if deleted
    }
  }
  const ss = SpreadsheetApp.create("MacauPulse_Private_State");
  const sh = ss.getSheets()[0];
  sh.setName("user_state");
  sh.getRange(1, 1, 1, 3).setValues([["state_key", "updated_at", "state_json"]]);
  sh.getRange(2, 1, 1, 3).setValues([
    [
      "default",
      new Date().toISOString(),
      JSON.stringify({
        statuses: {},
        notes: {},
        fbCheckedByDate: {},
        customFbUrls: {}
      })
    ]
  ]);
  props.setProperty(PROP_PRIVATE_SHEET_ID, ss.getId());
  return ss;
}

function isTokenConfigured_() {
  return Boolean(PropertiesService.getScriptProperties().getProperty(PROP_TOKEN_KEY));
}

function verifyToken_(token) {
  const saved = PropertiesService.getScriptProperties().getProperty(PROP_TOKEN_KEY);
  if (!saved) {
    throw new Error("尚未設定存取密碼（Token），請先透過 Web App 初始化或執行 setupMacauPulseToken。");
  }
  if (!token || String(token).trim() !== String(saved).trim()) {
    throw new Error("存取密碼（Token）不正確，已拒絕存取。");
  }
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeDateCell_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Macau", "yyyy-MM-dd");
  }
  return String(val || "").trim();
}

function readAllBriefings_() {
  const sheet = getMainSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map((h) => String(h || "").trim());
  const records = [];

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const dateVal = normalizeDateCell_(row[0]);
    if (!dateVal) continue;

    const rec = {};
    for (let c = 0; c < headers.length; c++) {
      const colName = headers[c] || ("col_" + c);
      const raw = c === 0 ? dateVal : String(row[c] ?? "").trim();

      if (colName.endsWith("_json")) {
        const targetKey = colName.slice(0, -5);
        if (!raw) {
          rec[targetKey] = [];
        } else {
          try {
            rec[targetKey] = JSON.parse(raw);
          } catch (err) {
            rec[targetKey] = [];
          }
        }
      } else {
        rec[colName] = raw;
      }
    }
    records.push(rec);
  }

  records.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return records;
}

function readPrivateState_() {
  const ss = getOrCreatePrivateSpreadsheet_();
  const sh = ss.getSheetByName("user_state") || ss.getSheets()[0];
  const raw = String(sh.getRange(2, 3).getValue() || "{}");
  try {
    return JSON.parse(raw);
  } catch (e) {
    return { statuses: {}, notes: {}, fbCheckedByDate: {}, customFbUrls: {} };
  }
}

function writePrivateState_(incoming) {
  const ss = getOrCreatePrivateSpreadsheet_();
  const sh = ss.getSheetByName("user_state") || ss.getSheets()[0];
  const current = readPrivateState_();
  const merged = {
    statuses: Object.assign({}, current.statuses || {}, incoming.statuses || {}),
    notes: Object.assign({}, current.notes || {}, incoming.notes || {}),
    fbCheckedByDate: Object.assign({}, current.fbCheckedByDate || {}, incoming.fbCheckedByDate || {}),
    customFbUrls: Object.assign({}, current.customFbUrls || {}, incoming.customFbUrls || {})
  };
  // Clean explicitly cleared keys if client sent full replacement flag
  if (incoming.__replace === true) {
    merged.statuses = incoming.statuses || {};
    merged.notes = incoming.notes || {};
    merged.fbCheckedByDate = incoming.fbCheckedByDate || {};
    merged.customFbUrls = incoming.customFbUrls || {};
  }
  sh.getRange(2, 1, 1, 3).setValues([
    ["default", new Date().toISOString(), JSON.stringify(merged)]
  ]);
  return merged;
}

function findOrCreateDateRow_(sheet, dateStr) {
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const dateCol = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < dateCol.length; i++) {
      if (normalizeDateCell_(dateCol[i][0]) === dateStr) {
        return i + 2;
      }
    }
  }
  const newRow = [dateStr, "", "0", "[]", "[]", "[]", "[]", "[]"];
  sheet.appendRow(newRow);
  return sheet.getLastRow();
}

function upsertBriefingItem_(payload) {
  const dateStr = String(payload.date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error("日期格式須為 YYYY-MM-DD");
  }
  const pillarKey = payload.pillarKey || "telecom_ict";
  const colName = PILLAR_COLUMN_MAP[pillarKey];
  if (!colName) {
    throw new Error("不支援的板塊：" + pillarKey);
  }

  const sheet = getMainSheet_();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h).trim());
  const colIdx = headers.indexOf(colName) + 1;
  if (colIdx <= 0) {
    throw new Error("試算表缺少欄位：" + colName);
  }

  const rowIndex = findOrCreateDateRow_(sheet, dateStr);
  const cell = sheet.getRange(rowIndex, colIdx);
  let items = [];
  const raw = String(cell.getValue() || "").trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) items = parsed;
    } catch (e) {
      throw new Error("該列現有 JSON 格式損壞，為免覆蓋歷史資料已停止寫入：" + e.message);
    }
  }

  const incomingItem = Object.assign({}, payload.item || {});
  delete incomingItem.pillarKey;
  delete incomingItem.pillarLabel;
  delete incomingItem.isCustom;

  if (!incomingItem.id) {
    incomingItem.id = dateStr + "-web-" + Date.now();
  }

  const existingIdx = items.findIndex((it) => it && it.id === incomingItem.id);
  if (existingIdx >= 0) {
    items[existingIdx] = Object.assign({}, items[existingIdx], incomingItem);
  } else {
    items.unshift(incomingItem);
  }

  cell.setValue(JSON.stringify(items));

  if (pillarKey === "telecom_ict") {
    const alertIdx = headers.indexOf("alert_count") + 1;
    if (alertIdx > 0) {
      sheet.getRange(rowIndex, alertIdx).setValue(String(items.length));
    }
  }

  if (payload.daily_brief !== undefined) {
    const briefIdx = headers.indexOf("daily_brief") + 1;
    if (briefIdx > 0) {
      sheet.getRange(rowIndex, briefIdx).setValue(String(payload.daily_brief));
    }
  }

  return {
    ok: true,
    date: dateStr,
    pillarKey: pillarKey,
    item: incomingItem,
    totalInPillar: items.length
  };
}

function deleteBriefingItem_(payload) {
  const dateStr = String(payload.date || "").trim();
  const pillarKey = payload.pillarKey || "telecom_ict";
  const itemId = String(payload.id || "").trim();
  const colName = PILLAR_COLUMN_MAP[pillarKey];
  if (!dateStr || !colName || !itemId) {
    throw new Error("缺少 date、pillarKey 或 id");
  }

  const sheet = getMainSheet_();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h).trim());
  const colIdx = headers.indexOf(colName) + 1;
  const rowIndex = findOrCreateDateRow_(sheet, dateStr);
  const cell = sheet.getRange(rowIndex, colIdx);
  const raw = String(cell.getValue() || "[]").trim();
  const items = JSON.parse(raw || "[]");
  const nextItems = items.filter((it) => it && it.id !== itemId);
  cell.setValue(JSON.stringify(nextItems));

  if (pillarKey === "telecom_ict") {
    const alertIdx = headers.indexOf("alert_count") + 1;
    if (alertIdx > 0) {
      sheet.getRange(rowIndex, alertIdx).setValue(String(nextItems.length));
    }
  }
  return { ok: true, remaining: nextItems.length };
}

function updateDailyBrief_(payload) {
  const dateStr = String(payload.date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error("日期格式須為 YYYY-MM-DD");
  }
  const sheet = getMainSheet_();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h).trim());
  const briefIdx = headers.indexOf("daily_brief") + 1;
  const rowIndex = findOrCreateDateRow_(sheet, dateStr);
  sheet.getRange(rowIndex, briefIdx).setValue(String(payload.daily_brief || ""));
  return { ok: true, date: dateStr };
}

function handleApiAction_(action, payload) {
  if (action === "initToken") {
    if (isTokenConfigured_()) {
      throw new Error("存取密碼已設定過，不可透過網頁重設。如需更改請前往 Apps Script 專案設定。");
    }
    const newTok = String(payload.token || "").trim();
    if (newTok.length < 6) {
      throw new Error("存取密碼至少需要 6 個字元。");
    }
    PropertiesService.getScriptProperties().setProperty(PROP_TOKEN_KEY, newTok);
    getOrCreatePrivateSpreadsheet_();
    return { ok: true, message: "存取密碼設定成功！" };
  }

  verifyToken_(payload.token);

  if (action === "ping") {
    const sheet = getMainSheet_();
    const priv = getOrCreatePrivateSpreadsheet_();
    return {
      ok: true,
      spreadsheetName: sheet.getParent().getName(),
      rowCount: Math.max(0, sheet.getLastRow() - 1),
      privateStateSheetId: priv.getId(),
      tokenConfigured: true
    };
  }
  if (action === "getAll") {
    return {
      ok: true,
      briefings: readAllBriefings_(),
      privateState: readPrivateState_()
    };
  }
  if (action === "upsertItem") {
    return upsertBriefingItem_(payload);
  }
  if (action === "deleteItem") {
    return deleteBriefingItem_(payload);
  }
  if (action === "updateBrief") {
    return updateDailyBrief_(payload);
  }
  if (action === "savePrivateState") {
    return {
      ok: true,
      privateState: writePrivateState_(payload.privateState || {})
    };
  }
  throw new Error("未知的 action：" + action);
}

/**
 * HTTP GET：
 * - 無 action 參數：回傳獨立的 Google Apps Script Web App 介面（WebApp.html）
 * - 有 action 參數：回傳 JSON API（供 PWA 跨網域即時讀取）
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = params.action;

  if (!action) {
    const tpl = HtmlService.createTemplateFromFile("WebApp");
    tpl.tokenConfigured = isTokenConfigured_();
    return tpl
      .evaluate()
      .setTitle("MacauPulse Web App｜Google Sheet 雙向工作台")
      .addMetaTag("viewport", "width=device-width, initial-scale=1")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  try {
    return jsonOutput_(handleApiAction_(action, params));
  } catch (err) {
    return jsonOutput_({ ok: false, error: err.message });
  }
}

/**
 * HTTP POST：
 * 接收來自 GitHub Pages PWA 的 text/plain JSON 請求（免 CORS preflight）
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const payload = JSON.parse(raw);
    const action = payload.action || "";
    return jsonOutput_(handleApiAction_(action, payload));
  } catch (err) {
    return jsonOutput_({ ok: false, error: err.message });
  }
}

/**
 * 供 WebApp.html 透過 google.script.run 直接呼叫
 */
function runWebAppRpc(action, payload) {
  return handleApiAction_(action, payload || {});
}

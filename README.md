# MacauPulse｜澳門科技與 ICT 每日情報站

單人專用的每日市場情報與澳門電信／ICT 監察 PWA（GitHub Pages）。

## 零憑證雙向同步架構

- **內容引擎（Gemini Deep Search）**：每日澳門時間 `08:30` 執行深度檢索，將 5 大板塊結構化摘要寫入 Google Drive `MacauPulse_Drive` 內的 `MacauPulse_資料庫` 試算表，並同步更新 `00_SYNC_STATE_AND_PROTOCOL.md`。
- **自動同步（GitHub Actions）**：每日澳門時間 `09:15`（UTC `15 1 * * *`）與 `17:00`（UTC `0 9 * * *`）零憑證拉取 Google Sheet → 更新 `./data/briefings.json` → 自動發佈至 GitHub Pages。
- **前端維護（Antigravity）**：所有前端修改均先讀取 `00_SYNC_STATE_AND_PROTOCOL.md`，並在變更後回寫協議日誌。

## 核心功能

1. **5 大情報板塊**：澳門電信／SI／雲巨頭動態、澳門政策與 CTT 郵電局、港澳大灣區趨勢、全球科技與終端、每日深度學習。
2. **公開與本機嚴格隔離**：所有閱讀狀態（未讀／待匯報／已匯報／收藏）、個人備註及手動快記僅儲存在瀏覽器 `localStorage`（附一鍵 JSON 備份/還原）。
3. **一鍵競品匯報工具**：任何動態皆可一鍵複製富文本 Email 草案（含 `#E2EFDA` 亮綠色標示表）及瀏覽器離線匯出 `.xlsx` 競品摘要表。
4. **Facebook 快速巡查抽屜**：內置各監察公司官網及 FB 專頁捷徑（支援自訂專頁連結與每日巡查進度），快速補漏並納入匯報。
5. **Google Apps Script Web App（選用雙向寫回）**：`apps-script/Code.gs` 與 `apps-script/WebApp.html` 可部署為獨立雲端 Web App，並與本 PWA 接通，支援即時拉取 Google Sheet、直接新增／修改試算表情報列，以及將個人狀態加密同步至私人試算表 `MacauPulse_Private_State`（見 `apps-script/SETUP_GUIDE.md`）。

# MacauPulse Google Apps Script Web App 部署指南（2 分鐘一次性設定）

完成以下 4 步後，你就會同時擁有：
1. **獨立的 Google 雲端 Web App**（在瀏覽器打開即可直接讀寫《MacauPulse_資料庫》）。
2. **GitHub Pages PWA 即時雙向寫回能力**（在 PWA 內新增 FB 動態、修改價格／差異對比、或切換「待匯報／已匯報」狀態，會即時寫入 Google Sheet 並跨裝置同步）。

---

## 步驟 1：打開試算表的 Apps Script 編輯器
1. 打開你的 Google Sheet：**[MacauPulse_資料庫](https://docs.google.com/spreadsheets/d/1atTmSqxzDGNfuiC0vdC5Iop5NMZ7xR8vkAQOZjvihdQ/edit)**
2. 頂部選單點選 **「擴充功能」→「Apps Script」**。

## 步驟 2：貼上兩個程式碼檔案
1. 將預設的 `程式碼.gs`（或 `Code.gs`）內容全部清空，貼上本資料夾中 **`Code.gs`** 的完整內容，按 `Ctrl/Cmd + S` 儲存。
2. 點左邊「檔案」旁的 **`＋` →「HTML」**，命名為 **`WebApp`**（Apps Script 會自動儲存為 `WebApp.html`），清空並貼上 **`WebApp.html`** 的完整內容，按 `Ctrl/Cmd + S` 儲存。

## 步驟 3：部署為「網頁應用程式（Web App）」
1. 點右上角 **「部署」→「新增部署作業」**。
2. 左側齒輪選擇類型：**「網頁應用程式」**。
3. 設定如下：
   - **說明**：`MacauPulse Web App v1`
   - **執行身分**：**我（你的 Google 帳號）**
   - **誰可以存取**：**所有人** *(必須選「所有人」，GitHub Pages PWA 才能透過 API 呼叫；所有讀寫均強制驗證你的私人存取密碼 Token)*
4. 點 **「部署」**，依提示完成 Google 授權核准。
5. 複製產生的 **「網頁應用程式網址（Web App URL）」**（格式為 `https://script.google.com/macros/s/.../exec`）。

## 步驟 4：設定密碼並接通 MacauPulse PWA
1. 先用瀏覽器直接打開該 **Web App URL**，設定一組至少 6 位元的**存取密碼（Token）**並解鎖進入（系統會自動於你的私人雲端硬碟根目錄建立不對外公開的 `MacauPulse_Private_State` 儲存你的狀態與備註）。
2. 回到 **MacauPulse PWA**（`https://kenmui0116-coder.github.io/macau-pulse-pwa/`），點右上角 **「雲端 Web App」**，貼上 **Web App URL** 與 **存取密碼**，點 **「測試並儲存連線」** 即完成！

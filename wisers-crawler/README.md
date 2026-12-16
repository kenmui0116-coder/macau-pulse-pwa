# WisersOne 本地自動爬蟲（第一棒）

因為 WisersOne (`login.wisers.net`) 需要公司帳號登入及前端 JS 動態載入，Gemini App 無法直接模擬登入。此本地腳本運行於你自己的 Windows / Mac 電腦上，負責：
1. **一次性補齊一年歷史新聞**（按新聞實際發布日寫入）。
2. **每日定時爬取**（建議設為澳門時間 `09:50`，趕在 Gemini `10:00` Deep Search 之前完成），並可自動過濾無關新聞後寫入《MacauPulse_資料庫》。

## 快速安裝（只需做一次）

```bash
cd wisers-crawler
pip install -r requirements.txt
playwright install chromium
cp .env.example .env
# 編輯 .env 填入 WISERS_GROUP=CTM, WISERS_USER, WISERS_PASS 與 Web App 連線資訊
```

## 使用方法

### 1. 首次補齊過去一年歷史新聞（建議先開視窗 `--headed` 確認登入成功）
```bash
python wisers_crawler.py --days 365 --headed --out ./output/wisers_2026_archive.csv
```
- 產生的 `wisers_2026_archive.csv` 可直接拖入 Google Drive **`MacauPulse_Drive/01_Wisers_Archive`**，交給 Gemini 一次性精細整理。
- 或加上 `--push-sheet` 直接按發布日寫入《MacauPulse_資料庫》：
```bash
python wisers_crawler.py --days 365 --push-sheet
```

### 2. 每日 09:50 自動執行（Windows 工作排程器 / macOS crontab）
```bash
python wisers_crawler.py --days 1 --push-sheet
```
每則新聞都會自動對應其**實際發布日期（`publish_date`）**，寫入 `MacauPulse_資料庫` 對應那一天的紀錄列，之後即可喺 **MacauPulse「全庫問數」** 跨日查詢！

#!/usr/bin/env python3
"""
MacauPulse — Local WisersOne Crawler (Playwright)

執行於使用者本機（Windows / macOS），負責：
1. 自動登入 WisersOne（https://login.wisers.net/）
2. 抓取指定日期區間（--from YYYY-MM-DD --to YYYY-MM-DD）或過去 N 日（--days 365 / --days 1）新聞
3. 按新聞「實際發布日期（publish_date）」分類與過濾雜訊
4. 輸出至本地 CSV（可直接拖入 MacauPulse_Drive/01_Wisers_Archive）
   並可選擇透過 Apps Script Web App 直接寫入《MacauPulse_資料庫》對應發布日期列！
"""

import argparse
import csv
import datetime
import json
import os
import re
import sys
import time
from pathlib import Path

from dotenv import load_dotenv
from playwright.sync_api import sync_playwright
import requests

load_dotenv()

LOGIN_URL = (
    "https://login.wisers.net/?clang=zh-zh"
    "&fromUrl=https://datacenter.wisersone.com%2Fhome%2F786716"
    "&product=wiseone&groupId="
)

# 與 MacauPulse 高度相關的關鍵字（自動過濾無關的台灣地方／廣告／樓盤雜訊）
RELEVANCE_KEYWORDS = [
    "澳門", "Macau", "Macao", "CTM", "中國電信", "MTel", "聯通", "CU",
    "CMHK", "HKBN", "JOS", "博維", "BoardWare", "光聯", "天網", "NetCraft",
    "阿里雲", "飛書", "Lark", "騰訊雲", "郵電局", "CTT", "經科局", "5G",
    "寬頻", "光纖", "SD-WAN", "網安", "SOC", "AI", "人工智能", "大灣區",
    "橫琴", "琴澳", "電信", "雲端", "數碼轉型", "芯片", "智能手機"
]

NOISE_KEYWORDS = [
    "屏東", "臺東", "台東", "高雄郵輪", "淡水河口", "新北跨年",
    "阿嬤的家", "母嬰照顧", "傲玟", "麗晴花園", "樓價", "置業"
]


def parse_publish_date(text: str, fallback: str) -> str:
    m = re.search(r"(20\d{2})[-/](\d{1,2})[-/](\d{1,2})", text or "")
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    return fallback


def classify_article(title: str, snippet: str, source: str) -> tuple[str, dict]:
    text = f"{title} {snippet} {source}"
    # 判斷板塊
    if any(k in text for k in ["中國電信", "MTel", "聯通", "CMHK", "HKBN", "JOS", "博維", "BoardWare", "光聯", "天網", "NetCraft", "阿里雲", "飛書", "騰訊雲"]):
        pillar = "telecom_ict"
        item = {
            "company": source or "市場動態",
            "company_code": "Wisers",
            "group": "Telecom" if any(k in text for k in ["中國電信", "MTel", "聯通", "CMHK"]) else "SI_ICT",
            "change_type": "新Plan" if any(k in text for k in ["月費", "Plan", "優惠", "寬頻"]) else "動態",
            "title": title,
            "channel": f"WisersOne ({source})" if source else "WisersOne",
            "diff_note": "由 WisersOne 輿情自動收錄",
            "highlights": [snippet[:220]] if snippet else [title],
            "impact": "自動收錄自 WisersOne 每日輿情，供電信／ICT 追蹤與全庫問數。",
            "price_mop": "",
            "source_name": source or "WisersOne",
            "source_url": ""
        }
    elif any(k in text for k in ["澳門", "Macau", "CTT", "郵電局", "經科局", "琴澳", "橫琴"]):
        pillar = "macau_policy"
        item = {
            "tag": "澳門時事 / 輿情",
            "title": title,
            "highlights": [snippet[:220]] if snippet else [title],
            "impact": "澳門本地政策與科技經濟動態。",
            "source_name": source or "WisersOne",
            "source_url": ""
        }
    elif any(k in text for k in ["大灣區", "前海", "香港", "深圳", "廣州"]):
        pillar = "gba_trends"
        item = {
            "tag": "港澳大灣區",
            "title": title,
            "highlights": [snippet[:220]] if snippet else [title],
            "impact": "大灣區數碼與創科趨勢參考。",
            "source_name": source or "WisersOne",
            "source_url": ""
        }
    else:
        pillar = "global_tech"
        item = {
            "tag": "科技與終端",
            "title": title,
            "highlights": [snippet[:220]] if snippet else [title],
            "impact": "全球科技與產業動態。",
            "source_name": source or "WisersOne",
            "source_url": ""
        }
    return pillar, item


def is_relevant(title: str, snippet: str) -> bool:
    text = f"{title} {snippet}"
    if any(n in text for n in NOISE_KEYWORDS):
        return False
    return any(k.lower() in text.lower() for k in RELEVANCE_KEYWORDS)


def push_to_webapp(webapp_url: str, token: str, pub_date: str, pillar: str, item: dict):
    item_id = f"{pub_date}-wisers-{abs(hash(item['title'])) % 10**8}"
    item["id"] = item_id
    item["launch_date"] = pub_date
    payload = {
        "action": "upsertItem",
        "token": token,
        "date": pub_date,
        "pillarKey": pillar,
        "item": item
    }
    resp = requests.post(
        webapp_url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "text/plain;charset=utf-8"},
        timeout=30
    )
    resp.raise_for_status()
    data = resp.json()
    if not data.get("ok"):
        raise RuntimeError(data.get("error", "Unknown Web App error"))


def run_crawler(from_date: str, to_date: str, out_csv: Path, push_sheet: bool, headless: bool):
    group = os.getenv("WISERS_GROUP", "CTM").strip()
    user = os.getenv("WISERS_USER", "").strip()
    passwd = os.getenv("WISERS_PASS", "").strip()
    if not user or not passwd:
        print("錯誤：請先於 .env 設定 WISERS_USER 與 WISERS_PASS。", file=sys.stderr)
        sys.exit(1)

    webapp_url = os.getenv("MACAUPULSE_WEBAPP_URL", "").strip()
    webapp_token = os.getenv("MACAUPULSE_WEBAPP_TOKEN", "").strip()
    if push_sheet and (not webapp_url or not webapp_token):
        print("錯誤：啟用 --push-sheet 時須設定 MACAUPULSE_WEBAPP_URL 與 MACAUPULSE_WEBAPP_TOKEN。", file=sys.stderr)
        sys.exit(1)

    collected = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        context = browser.new_context(viewport={"width": 1366, "height": 860})
        page = context.new_page()

        print(f"[1/4] 正在開啟 WisersOne 登入頁：{LOGIN_URL}")
        page.goto(LOGIN_URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(2000)

        # 自動填寫 Group / Username / Password（支援常見 Wisers 登入表單欄位名稱）
        inputs = page.locator("input:visible")
        count = inputs.count()
        print(f"[2/4] 偵測到 {count} 個登入輸入欄，正在嘗試登入 ({group}/{user})...")

        for selector, val in [
            ("input[name*='group' i], input[placeholder*='組別' i], input[placeholder*='Group' i]", group),
            ("input[name*='user' i], input[name*='account' i], input[placeholder*='用戶' i], input[type='text']", user),
            ("input[type='password']", passwd),
        ]:
            loc = page.locator(selector).first
            if loc.count() > 0:
                loc.fill(val)

        submit_btn = page.locator("button[type='submit'], input[type='submit'], button:has-text('登入'), button:has-text('Login')").first
        if submit_btn.count() > 0:
            submit_btn.click()

        # 等待進入 datacenter.wisersone.com（若首次出現驗證碼，可用 --headed 人工點一下）
        page.wait_for_url("**/datacenter.wisersone.com/**", timeout=60000)
        print("[3/4] 登入成功！正在等待輿情列表載入...")
        page.wait_for_timeout(5000)

        # 捲動載入並抓取頁面可見文章卡片（相容 WisersOne 列表結構）
        for _ in range(12):
            page.mouse.wheel(0, 2000)
            page.wait_for_timeout(800)

        articles = page.evaluate("""() => {
            const nodes = document.querySelectorAll('article, .article-item, [class*="article"], [class*="news-item"], .list-item');
            const results = [];
            nodes.forEach((el) => {
                const titleEl = el.querySelector('h1, h2, h3, h4, .title, [class*="title"]');
                const title = titleEl ? titleEl.innerText.trim() : '';
                const text = el.innerText ? el.innerText.trim() : '';
                if (title && text.length > 20) {
                    results.push({ title, rawText: text });
                }
            });
            return results;
        }""")

        print(f"[4/4] 頁面共擷取 {len(articles)} 則原始條目，正在按新聞發布日過濾...")
        seen_titles = set()
        for art in articles:
            title = art["title"].strip()
            if not title or title in seen_titles:
                continue
            seen_titles.add(title)
            raw = art["rawText"]
            pub_date = parse_publish_date(raw, to_date)
            if pub_date < from_date or pub_date > to_date:
                continue
            lines = [ln.strip() for ln in raw.splitlines() if ln.strip() and ln.strip() != title]
            snippet = lines[0] if lines else ""
            source = lines[1].split("|")[0].strip() if len(lines) > 1 else ""
            collected.append({
                "publish_date": pub_date,
                "title": title,
                "source": source,
                "snippet": snippet,
                "relevant": is_relevant(title, snippet)
            })

        browser.close()

    out_csv.parent.mkdir(parents=True, exist_ok=True)
    with open(out_csv, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["publish_date", "title", "source", "snippet", "relevant"])
        w.writeheader()
        w.writerows(collected)
    print(f"已匯出 {len(collected)} 則新聞至 {out_csv}（其中高度相關：{sum(1 for x in collected if x['relevant'])} 則）")

    if push_sheet:
        pushed = 0
        for row in collected:
            if not row["relevant"]:
                continue
            pillar, item = classify_article(row["title"], row["snippet"], row["source"])
            push_to_webapp(webapp_url, webapp_token, row["publish_date"], pillar, item)
            pushed += 1
            time.sleep(0.4)
        print(f"已按實際發布日寫入 {pushed} 則相關新聞至《MacauPulse_資料庫》！")


def main():
    parser = argparse.ArgumentParser(description="MacauPulse Local WisersOne Crawler")
    parser.add_argument("--days", type=int, default=1, help="爬取過去 N 日（例：一年用 365，每日用 1）")
    parser.add_argument("--from", dest="from_date", default="", help="開始日期 YYYY-MM-DD")
    parser.add_argument("--to", dest="to_date", default="", help="結束日期 YYYY-MM-DD")
    parser.add_argument("--out", default="./output/wisers_export.csv", help="輸出 CSV 路徑")
    parser.add_argument("--push-sheet", action="store_true", help="直接透過 Apps Script Web App 按發布日寫入 Google Sheet")
    parser.add_argument("--headed", action="store_true", help="顯示瀏覽器視窗（首次驗證登入結構時建議開啟）")
    args = parser.parse_args()

    today = datetime.date.today()
    to_d = args.to_date or today.isoformat()
    from_d = args.from_date or (today - datetime.timedelta(days=args.days)).isoformat()

    run_crawler(from_d, to_d, Path(args.out), args.push_sheet, headless=not args.headed)


if __name__ == "__main__":
    main()

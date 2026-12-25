#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
جمع‌آوری آخرین پست‌های عمومی کانال‌های عضو «ویترین مینی» → جدول channel_posts
اجرای آن با GitHub Actions (eitaa_posts.yml)؛ نوشتن با REST سرویس‌رول آریانت.
صفر اینوکیشن تابع: هم خواندن فهرست کانال‌ها و هم نوشتن پست‌ها با REST مستقیم است.

Secrets لازم در گیت‌هاب (Settings → Secrets and variables → Actions):
  ARIANET_URL         مثلا https://yxmtq3caijh0fao8kfiu.baas.arianet.app/rest/v1
  ARIANET_SERVICE_KEY کلید سرویس‌رول از پنل آریانت (هرگز در کد/لاگ نوشته نمی‌شود)

الگو: eitaa_pulse.py پروژهٔ ویترینم — همان صفحهٔ عمومی eitaa.com/{username}
که نبض برای لوگو/عضو می‌خواند؛ اینجا پست‌ها (div.etme_widget_message) هم پارس می‌شوند.
"""
import json
import os
import re
import sys
import time

import requests
from bs4 import BeautifulSoup

REST = os.environ["ARIANET_URL"].rstrip("/")  # پایهٔ REST، مثل .../rest/v1
KEY = os.environ["ARIANET_SERVICE_KEY"]
HDRS = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
UA = {"User-Agent": "Mozilla/5.0 (compatible; MiniVitrinExplore/1.0; +https://mini-vitrin.site)"}

MAX_PER_RUN = int(os.environ.get("MAX_CHANNELS", "80"))
SLEEP_S = float(os.environ.get("SLEEP_S", "2"))
TEXT_MAX = 1200  # متن پست کوتاه می‌شود تا ردیف‌ها سبک بمانند

PUBLIC_RE = re.compile(r"^https://eitaa\.com/([A-Za-z0-9_]{3,64})/?$")
BG_URL_RE = re.compile(r"url\(['\"]?([^'\")]+)")


def fetch(url, tries=3):
    """دریافت صفحه با چند تلاش و مکث؛ None یعنی ناموفق."""
    last = None
    for i in range(tries):
        try:
            r = requests.get(url, headers=UA, timeout=(10, 45))
            if r.status_code == 200 and r.text:
                return r.text
            last = f"HTTP {r.status_code}"
        except Exception as e:  # noqa: BLE001
            last = str(e)[:120]
        time.sleep(3 * (i + 1))
    print(f"  ❌ {url} → {last}")
    return None


def parse_posts(html, channel_id):
    """پارس پست‌های صفحهٔ عمومی کانال — سلکتورها از الگوی etme_widget_message."""
    soup = BeautifulSoup(html, "html.parser")
    rows, seen = [], set()
    for node in soup.select("div.etme_widget_message"):
        dp = node.get("data-post") or ""
        m = re.search(r"/(\d+)$", dp)
        if not m:
            continue  # بدون شناسهٔ پست قابل آدرس‌دهی نیست
        pid = int(m.group(1))
        if pid in seen:
            continue
        seen.add(pid)

        t = node.select_one(".etme_widget_message_text")
        text = t.get_text(" ", strip=True)[:TEXT_MAX] if t else None

        media = None
        ph = node.select_one(".etme_widget_message_photo_wrap") or node.select_one(".etme_widget_message_photo")
        if ph:
            mm = BG_URL_RE.search(ph.get("style") or "")
            if mm:
                media = mm.group(1)

        posted = None
        tm = node.select_one("time[datetime]")
        if tm and tm.get("datetime"):
            posted = tm["datetime"]

        rows.append({
            "channel_id": channel_id,
            "eitaa_id": pid,
            "text": text,
            "media_url": media,
            "has_media": bool(media),
            "posted_at": posted,
        })
    return rows


def upsert(rows):
    if not rows:
        return 0
    r = requests.post(
        f"{REST}/channel_posts",
        params={"on_conflict": "channel_id,eitaa_id"},
        headers={**HDRS, "Prefer": "resolution=merge-duplicates"},
        data=json.dumps(rows, ensure_ascii=False).encode("utf-8"),
        timeout=60,
    )
    r.raise_for_status()
    return len(rows)


def main():
    r = requests.get(
        f"{REST}/channels",
        headers=HDRS,
        params={"select": "id,link", "status": "eq.approved", "kind": "eq.channel"},
        timeout=30,
    )
    r.raise_for_status()
    chans = r.json()

    targets = []
    for c in chans:
        m = PUBLIC_RE.match((c.get("link") or "").strip())
        if m:  # فقط کانال‌های عمومی؛ joinchat صفحهٔ پست ندارد
            targets.append((c["id"], m.group(1)))
    print(f"کانال‌های عمومی: {len(targets)} از {len(chans)} کانال تأییدشده")

    total = 0
    failed = 0
    for cid, user in targets[:MAX_PER_RUN]:
        html = fetch(f"https://eitaa.com/{user}")
        if not html:
            failed += 1
            continue
        try:
            rows = parse_posts(html, cid)
            upsert(rows)
            total += len(rows)
            print(f"  ✅ @{user}: {len(rows)} پست")
        except Exception as e:  # noqa: BLE001
            failed += 1
            print(f"  ⚠️ @{user}: {str(e)[:120]}")
        time.sleep(SLEEP_S)

    print(f"پایان — {total} ردیف ارسال شد، {failed} کانال ناموفق")
    # شکست کامل (هیچ کانالی خوانده نشد) را گزارش کن تا اکشن زرد شود و دیده بماند
    if targets and total == 0 and failed == len(targets[:MAX_PER_RUN]):
        sys.exit(1)


if __name__ == "__main__":
    main()

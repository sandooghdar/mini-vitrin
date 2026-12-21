"""نبض زندهٔ ویترین مینی: خواندن تعداد اعضای واقعی هر کانال تأییدشده از ایتا
و ثبت آن در جدول channels آریانت. با گیت‌هاب اکشنز اجرا می‌شود.

سبک‌شده از eitaa_pulse.py پروژهٔ اصلی (vitrin): جدول مینی فقط member_count
دارد (ستون‌های last_post_at و verify_code در مینی نیست)، پس فقط اعضا
به‌روزرسانی می‌شود. تعداد اعضا از Eitaa.get_info می‌آید؛ اگر خطا داد،
fallback از HTML صفحهٔ وب کانال."""

import os
import re
import socket
import time

import requests
from eitaa import Eitaa

# جلوگیری از هنگ کردن نامحدود تماس‌های داخلی کتابخانه ایتا (که timeout ندارند)
socket.setdefaulttimeout(30)

ARIANET_URL = os.environ.get("ARIANET_URL", "").rstrip("/")
ARIANET_ANON_KEY = os.environ.get("ARIANET_ANON_KEY", "")

if not ARIANET_URL or not ARIANET_ANON_KEY:
    raise SystemExit("خطا: ARIANET_URL یا ARIANET_ANON_KEY در ورک‌فلو تنظیم نشده‌اند.")
if not ARIANET_URL.startswith("http"):
    raise SystemExit("خطا: ARIANET_URL باید با https:// شروع شود.")

HEADERS = {
    "apikey": ARIANET_ANON_KEY,
    "Authorization": f"Bearer {ARIANET_ANON_KEY}",
    "Content-Type": "application/json",
    "Prefer": "return=minimal",
}

WEB_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    "Accept-Language": "fa,en;q=0.9",
}

FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫،", "01234567890123456789..")


def to_int(value):
    """«۴۳»، «43»، «1.3هزار»، «1.2K» و «۲ میلیون» را عدد می‌کند."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    s = str(value).translate(FA_DIGITS).strip()
    m = re.search(r"([0-9]+(?:\.[0-9]+)?)\s*(هزار|میلیون|[KkMm])?", s)
    if not m:
        return None
    n = float(m.group(1))
    unit = m.group(2)
    if unit in ("هزار", "K", "k"):
        n *= 1_000
    elif unit in ("میلیون", "M", "m"):
        n *= 1_000_000
    return int(n)


def extract_username(link):
    """آدرس ایتا (https://eitaa.com/username یا @username) → username"""
    if not link:
        return None
    s = str(link).strip()
    m = re.search(r"eitaa\.com/([A-Za-z0-9_]+)", s)
    if m:
        return m.group(1)
    m = re.match(r"^@?([A-Za-z0-9_]{4,})$", s)
    return m.group(1) if m else None


def get_channels():
    url = f"{ARIANET_URL}/channels?select=id,name,link,member_count&status=eq.approved&order=id.asc&limit=200"
    res = requests.get(url, headers=HEADERS, timeout=(10, 45))
    res.raise_for_status()
    return res.json()


def patch_channel(channel_id, payload):
    url = f"{ARIANET_URL}/channels?id=eq.{channel_id}"
    res = requests.patch(url, headers=HEADERS, json=payload, timeout=(10, 45))
    res.raise_for_status()


def fetch_page_html(username):
    url = f"https://eitaa.com/{username}"
    res = requests.get(url, headers=WEB_HEADERS, timeout=(10, 45))
    res.raise_for_status()
    return res.text


def members_from_html(html):
    """تعداد اعضا از HTML صفحهٔ وب ایتا (fallback وقتی get_info خطا داد)."""
    m = (
        re.search(r'etme_channel_info_members[^>]*>\s*<span[^>]*>([^<]+)<', html)
        or re.search(r'etme_channel_info_members[^>]*>\s*([^\s<]+)', html)
        or re.search(r'([\d۰-۹٠-٩.,]+\s*(?:هزار|میلیون)?)\s*(?:عضو|member)', html)
    )
    return to_int(m.group(1)) if m else None


def main():
    channels = get_channels()
    print(f"تعداد کانال‌ها برای بررسی نبض: {len(channels)}", flush=True)
    updated = 0

    for ch in channels:
        username = extract_username(ch.get("link", ""))
        if not username:
            print(f"⏭ کانال «{ch.get('name')}» نام کاربری معتبر ایتا ندارد؛ رد شد.", flush=True)
            continue

        member_count = to_int(ch.get("member_count")) or 0
        new_count = None

        # get_info با یک تلاش دوباره: خطای شبکهٔ گذرا نبض را خالی نگذارد
        for attempt in (1, 2):
            try:
                info = Eitaa.get_info(username)
                if isinstance(info, dict):
                    new_count = to_int(info.get("users"))
                    if new_count is None:
                        print(f"   ℹ get_info @{username} بدون «users»: {str(info)[:200]}", flush=True)
                else:
                    print(f"   ℹ get_info @{username} خروجی غیرمنتظره: {str(info)[:200]}", flush=True)
                if new_count is not None:
                    break
            except Exception as e:
                print(f"   ⚠ خطا در get_info برای @{username} (تلاش {attempt}): {e}", flush=True)
            if attempt == 1:
                time.sleep(3)

        if new_count is None:
            try:
                html = fetch_page_html(username)
                new_count = members_from_html(html)
                if new_count is None:
                    # قطعهٔ خام HTML برای ریشه‌یابی: الگوی اعضا در صفحه پیدا نشد
                    i = html.find("member")
                    j = html.find("عضو")
                    k = min([x for x in (i, j) if x >= 0], default=-1)
                    snippet = html[k:k + 240] if k >= 0 else f"طول HTML: {len(html)}؛ بدون کلمهٔ member/عضو"
                    print(f"   ℹ الگوی اعضا در HTML @{username} پیدا نشد → {snippet}", flush=True)
            except Exception as e:
                print(f"   ⚠ خطا در HTML وب برای @{username}: {e}", flush=True)

        if new_count is None:
            print(f"➖ @{username}: تعداد اعضا خوانده نشد؛ بدون تغییر ماند.", flush=True)
            continue

        if new_count != member_count:
            try:
                patch_channel(ch["id"], {"member_count": new_count})
                updated += 1
                print(f"✅ «{ch.get('name')}» @{username}: {member_count} → {new_count}", flush=True)
            except Exception as e:
                print(f"   ⚠ خطا در ثبت برای @{username}: {e}", flush=True)
        else:
            print(f"➖ @{username}: بدون تغییر ({new_count})", flush=True)

    print(f"پایان نبض: {updated} کانال به‌روزرسانی شد.", flush=True)


if __name__ == "__main__":
    main()

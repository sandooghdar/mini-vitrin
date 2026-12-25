#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
همگام‌سازی یک‌بارهٔ ویترینم → ویترین مینی
کانال‌های تأییدشده و نیازهای باز پروژهٔ ویترینم را می‌خواند و
آن‌ها را در دیتابیس اختصاصی مینی ثبت می‌کند (بدون تکرار).
با گیت‌هاب اکشنز (ورک‌فلو sync_from_vitrin.yml) اجرا می‌شود.
هر دو کلید Anon عمومی‌اند و در فرانت هر دو سایت هستند؛ هیچ رمزی اینجا نیست.
"""
import os
import sys
import json
import urllib.request
import urllib.error

# ── ویترینم (پروژهٔ اصلی؛ فقط خواندن عمومی) ──
VITRIN_URL = os.environ.get("VITRIN_URL", "").rstrip("/")
VITRIN_ANON_KEY = os.environ.get("VITRIN_ANON_KEY", "")

# ── ویترین مینی (پروژهٔ فعلی) ──
MINI_URL = os.environ.get("ARIANET_URL", "").rstrip("/")
MINI_ANON_KEY = os.environ.get("ARIANET_ANON_KEY", "")

if not VITRIN_URL or not VITRIN_ANON_KEY:
    raise SystemExit("خطا: VITRIN_URL یا VITRIN_ANON_KEY تنظیم نشده‌اند.")
if not MINI_URL or not MINI_ANON_KEY:
    raise SystemExit("خطا: ARIANET_URL یا ARIANET_ANON_KEY تنظیم نشده‌اند.")


def req(url, method="GET", payload=None, key=None):
    """درخواست REST با کلید داده‌شده؛ خروجی: (کد, متن)"""
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    r.add_header("apikey", key)
    r.add_header("Authorization", f"Bearer {key}")
    if data:
        r.add_header("Content-Type", "application/json")
        r.add_header("Prefer", "return=minimal")
    try:
        with urllib.request.urlopen(r, timeout=45) as res:
            return res.status, res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")[:300]


def norm_link(link):
    """نرمال‌سازی لینک برای مقایسهٔ بدون تکرار"""
    return (link or "").strip().rstrip("/").lower()


def get_json(url, key):
    code, text = req(url, key=key)
    if code != 200:
        raise SystemExit(f"خطا در GET {url.split('/rest/')[0]}: کد {code} — {text[:200]}")
    return json.loads(text) if text else []


def post_batch(url, rows, key, label):
    """ثبت دسته‌ای (حداکثر ۱۰۰ ردیف در هر درخواست)؛ هر شکست = خروج غیرصفر"""
    ok = 0
    for i in range(0, len(rows), 100):
        chunk = rows[i:i + 100]
        code, text = req(url, method="POST", payload=chunk, key=key)
        if code in (200, 201):
            ok += len(chunk)
            print(f"  ✓ {label}: {len(chunk)} ردیف ثبت شد", flush=True)
        else:
            print(f"  ✗ {label}: کد {code} — {text[:200]}", flush=True)
            raise SystemExit(f"ثبت {label} شکست خورد (کد {code}) — ورک‌فلو قرمز می‌شود تا مشکل دیده شود")
    return ok


def main():
    # ── ۱) کانال‌های تأییدشدهٔ ویترینم ──
    print("→ خواندن کانال‌های تأییدشدهٔ ویترینم…", flush=True)
    src = get_json(
        f"{VITRIN_URL}/channels?select=name,category,link,description,avatar_char,"
        f"member_count,votes,views_avg,status,created_at&status=eq.approved&order=id.asc&limit=1000",
        VITRIN_ANON_KEY,
    )
    print(f"  ویترینم: {len(src)} کانال تأییدشده", flush=True)

    # ── ۲) کانال‌های موجود مینی (برای ردن تکراری‌ها) ──
    dst = get_json(f"{MINI_URL}/channels?select=link&limit=1000", MINI_ANON_KEY)
    have = {norm_link(r.get("link")) for r in dst}
    print(f"  مینی (قبل): {len(dst)} کانال", flush=True)

    rows = []
    for c in src:
        link = (c.get("link") or "").strip()
        if not link or norm_link(link) in have:
            continue
        have.add(norm_link(link))
        rows.append({
            "name": c.get("name") or "بدون نام",
            "kind": "channel",
            "category": c.get("category") or "local",
            "link": link,
            "description": c.get("description"),
            "avatar_char": c.get("avatar_char"),
            "member_count": int(c.get("member_count") or 0),
            "votes": int(c.get("votes") or 0),
            "views_avg": int(c.get("views_avg") or 0),
            "status": "approved",
            "created_at": c.get("created_at"),
        })
    print(f"→ {len(rows)} کانال تازه برای ثبت", flush=True)
    n_ch = post_batch(f"{MINI_URL}/channels", rows, MINI_ANON_KEY, "کانال‌ها") if rows else 0

    # ── ۳) نیازهای باز ویترینم ──
    print("→ خواندن نیازهای باز ویترینم…", flush=True)
    try:
        needs = get_json(
            f"{VITRIN_URL}/needs?select=title,description,category,location,status,created_at"
            f"&status=eq.open&order=id.asc&limit=1000",
            VITRIN_ANON_KEY,
        )
    except SystemExit as e:
        print(f"  ⚠ خواندن نیازها ناموفق: {e}")
        needs = []
    print(f"  ویترینم: {len(needs)} نیاز باز", flush=True)

    n_ne = 0
    if needs:
        mine = get_json(f"{MINI_URL}/needs?select=title,created_at&limit=1000", MINI_ANON_KEY)
        have_t = {(r.get("title") or "").strip() for r in mine}
        nrows = []
        for n in needs:
            t = (n.get("title") or "").strip()
            if not t or t in have_t:
                continue
            have_t.add(t)
            nrow = {k: n.get(k) for k in ("title", "description", "category", "location", "status", "created_at")}
            # سیاست RLS جدول needs فقط status='pending' را می‌پذیرد (از ۱۴۰۵/۱۰/۰۱)؛
            # نیازهای همگام‌شده مثل ثبت کاربر به صف تأیید پنل می‌روند.
            nrow["status"] = "pending"
            nrows.append(nrow)
        print(f"→ {len(nrows)} نیاز تازه برای ثبت", flush=True)
        if nrows:
            n_ne = post_batch(f"{MINI_URL}/needs", nrows, MINI_ANON_KEY, "نیازها")

    print(f"\n✓ پایان: {n_ch} کانال و {n_ne} نیاز ثبت شد.", flush=True)
    if n_ch == 0 and len(rows) == 0:
        print("چیزی برای ثبت نبود (همه تکراری بودند).", flush=True)


if __name__ == "__main__":
    main()

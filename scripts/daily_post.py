# -*- coding: utf-8 -*-
"""پست‌های روزانهٔ مینی ویترین در کانال @vitrinam (شناسهٔ ۱۱۳۳۰۹۳۷).

از GitHub Actions با شش زمان‌بندی در روز اجرا می‌شود (۸ صبح تا ۹ شب به وقت ایران).
هر اجرا یک نوع پست می‌سازد از دل دادهٔ واقعی برنامک (REST آریانت با کلید anon)
و با توکن پنل ایتایار به کانال می‌فرستد.

نوع‌های پست (POST_TYPE):
  morning  ۸:۰۰   پیشنهاد امروز — معرفی چرخشی یک کانال (بدون تکرار ۶ روز)
  needs   ۱۰:۳۰   نیازهای باز امروز (یا دعوت به ثبت نیاز)
  noon    ۱۳:۰۰   کسب‌وکار نیم‌روز — معرفی چرخشی یک کسب‌وکار
  stats   ۱۶:۰۰   تازه‌ها و آمار زنده + تبلیغ جایگاه ویژهٔ فعال
  weekly  ۱۸:۳۰   برترین‌های این هفته (سه کانال پررای)
  night   ۲۰:۳۰   دعوت به ثبت کانال/کسب‌وکار/نیاز

DRY_RUN=1 → همه‌چیز ساخته می‌شود ولی ارسال نمی‌شود (متن در لاگ چاپ می‌شود).
"""

import os
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

# ---------- تنظیمات ----------
ARIANET_URL = os.environ.get("ARIANET_URL", "").rstrip("/")
# پایهٔ REST آریانت همیشه زیر /rest/v1 است؛ اگر آدرس خام داده شد خودش اضافه می‌کند
if ARIANET_URL and not ARIANET_URL.endswith("/rest/v1"):
    ARIANET_URL = f"{ARIANET_URL}/rest/v1"
ARIANET_ANON_KEY = os.environ.get("ARIANET_ANON_KEY", "")
EITAA_TOKEN = os.environ.get("EITAA_TOKEN", "")
EITAA_CHAT_ID = os.environ.get("EITAA_CHAT_ID", "11330937")
POST_TYPE = os.environ.get("POST_TYPE", "")
DRY_RUN = os.environ.get("DRY_RUN", "") in ("1", "true", "yes")

SITE = "https://mini-vitrin.site.arianet.app"

CATEGORIES = {
    "shopping":      {"label": "فروشگاهی", "hash": "فروشگاهی"},
    "service":       {"label": "خدمات",    "hash": "خدمات"},
    "education":     {"label": "آموزشی",   "hash": "آموزشی"},
    "entertainment": {"label": "سرگرمی",   "hash": "سرگرمی"},
    "news":          {"label": "خبری",     "hash": "خبری"},
    "local":         {"label": "محلی",     "hash": "محلی"},
}

FA_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")

POST_TYPES = ("morning", "needs", "noon", "stats", "weekly", "night")


def fa_num(value):
    """ارقام فارسی برای همهٔ اعداد پست"""
    return str(value).translate(FA_DIGITS)


def fa_count(n):
    """اعداد بزرگ خوانا: ۲۲۸٫۹ هزار / ۱٫۲ میلیون"""
    try:
        n = int(n or 0)
    except (TypeError, ValueError):
        return fa_num(0)
    if n >= 1_000_000:
        v = n / 1_000_000
        s = f"{v:.1f}".rstrip("0").rstrip(".")
        return fa_num(s) + " میلیون"
    if n >= 1_000:
        v = n / 1_000
        s = f"{v:.1f}".rstrip("0").rstrip(".")
        return fa_num(s) + " هزار"
    return fa_num(n)


def clean(text, limit=220):
    """متن را برای پست تمیز و کوتاه می‌کند"""
    t = " ".join(str(text or "").split())
    if len(t) > limit:
        t = t[: limit - 1].rsplit(" ", 1)[0] + "…"
    return t


def cat_label(category):
    return CATEGORIES.get(category, {}).get("label") or clean(category, 20)


def cat_hash(category):
    return "#" + (CATEGORIES.get(category, {}).get("hash") or clean(category, 20))


def rest_headers():
    return {
        "apikey": ARIANET_ANON_KEY,
        "Authorization": f"Bearer {ARIANET_ANON_KEY}",
        "Content-Type": "application/json",
    }


def rest_get(path, query=""):
    """خواندن از REST آریانت؛ خطا → None (اسکریپت هرگز با خطا نمی‌میرد)"""
    try:
        url = f"{ARIANET_URL}/{path}" + (f"?{query}" if query else "")
        r = requests.get(url, headers=rest_headers(), timeout=(10, 30))
        r.raise_for_status()
        return r.json()
    except Exception as exc:
        print(f"⚠ خواندن {path} ناموفق: {exc}")
        return None


def pick_fallback(kind, days=6):
    """مسیر جایگزین وقتی RPC در دسترس نیست (مثل 404 کش اسکیما):
    انتخاب چرخشی با خواندن مستقیم جدول‌ها و گزارش؛ فقط ثبت گزارش انجام نمی‌شود."""
    if kind == "channel":
        rows = rest_get(
            "channels",
            "select=id,name,link,description,category,member_count"
            "&status=eq.approved&order=member_count.desc.nullslast&limit=100",
        )
    else:
        rows = rest_get(
            "businesses",
            "select=id,name,text,city,category,contact,photo"
            "&status=eq.approved&order=id&limit=100",
        )
    if not rows:
        return None
    logged = rest_get(
        "post_log",
        f"select=ref_id&kind=eq.{kind}&order=posted_at.desc&limit=200",
    ) or []
    recent = {l.get("ref_id") for l in logged}
    fresh = [r for r in rows if r.get("id") not in recent]
    pool = fresh or rows
    return pool[0]


def rpc_pick(kind, slot, days=6):
    """انتخاب چرخشی کانال/کسب‌وکار (بدون تکرار در days روز) + ثبت در گزارش"""
    try:
        url = f"{ARIANET_URL}/rpc/daily_post_pick"
        r = requests.post(
            url,
            headers=rest_headers(),
            json={"p_kind": kind, "p_slot": slot, "p_days": days},
            timeout=(10, 30),
        )
        r.raise_for_status()
        data = r.json()
        if isinstance(data, dict) and data.get("ok") is False:
            print(f"⚠ daily_post_pick خالی برگشت: {data}")
            return None
        return data
    except Exception as exc:
        body = ""
        resp = getattr(exc, "response", None)
        if resp is not None:
            body = f" | پاسخ: {clean(str(resp.text), 200)}"
        print(f"⚠ daily_post_pick ناموفق: {exc}{body}")
        print("↩ استفاده از مسیر جایگزین انتخاب چرخشی")
        return pick_fallback(kind, days)


# ---------- سازندهٔ متن هر پست ----------

def post_morning():
    ch = rpc_pick("channel", "morning")
    if not ch:
        return None
    lines = [
        "🌅 صبح‌تان بخیر، کاشان!",
        "",
        "✨ پیشنهاد امروز مینی ویترین",
        "",
        f"📌 {ch.get('name', '')}",
        f"📂 دسته: {cat_label(ch.get('category'))}",
    ]
    if ch.get("member_count"):
        lines.append(f"👥 اعضا: {fa_count(ch.get('member_count'))}")
    desc = clean(ch.get("description"))
    if desc:
        lines.append(f"📝 {desc}")
    lines += [
        "",
        f"🔗 {ch.get('link', '')}",
        "",
        "🔎 کانال‌ها، گروه‌ها و کسب‌وکارهای بیشتر در برنامک مینی ویترین:",
        f"🌐 {SITE}",
        "",
        f"#مینی_ویترین {cat_hash(ch.get('category'))}",
    ]
    return "\n".join(lines)


def post_needs():
    needs = rest_get("needs", "select=id,title,category,created_at&status=eq.open&order=created_at.desc&limit=5")
    today = datetime.now(ZoneInfo("Asia/Tehran")).strftime("%Y-%m-%d")
    today_needs = [n for n in (needs or []) if str(n.get("created_at", "")).startswith(today)]
    lines = ["🧭 بازار نیاز مینی ویترین", ""]
    if today_needs:
        lines.append(f"نیازهای باز امروز: {fa_num(len(today_needs))}")
        lines.append("")
        for i, n in enumerate(today_needs, 1):
            lines.append(f"{fa_num(i)}. {clean(n.get('title'), 70)} ({cat_label(n.get('category'))})")
        lines += [
            "",
            "می‌توانی پاسخ بدهی یا نیازت را ثبت کنی:",
        ]
    else:
        lines += [
            "امروز هنوز نیازی باز نیست.",
            "",
            "دنبال چی می‌گردی؟ نیازت را در مینی ویترین ثبت کن",
            "تا کانال‌دارها و فروشنده‌ها ببینند و پاسخ بدهند.",
        ]
    lines += [
        "",
        f"🌐 {SITE}",
        "",
        "#مینی_ویترین #بازار_نیاز",
    ]
    return "\n".join(lines)


def post_noon():
    b = rpc_pick("business", "noon")
    if not b:
        return None
    lines = [
        "🏪 کسب‌وکار نیم‌روز مینی ویترین",
        "",
        f"📌 {b.get('name', '')}",
    ]
    parts = []
    if b.get("category"):
        parts.append(f"دسته: {cat_label(b.get('category'))}")
    if b.get("city"):
        parts.append(f"📍 {b.get('city')}")
    if parts:
        lines.append(" | ".join(parts))
    text = clean(b.get("text"))
    if text:
        lines += ["", f"📝 {text}"]
    if b.get("contact"):
        lines.append(f"☎️ {b.get('contact')}")
    lines += [
        "",
        "🔎 کسب‌وکارهای محلی بیشتر در برنامک مینی ویترین:",
        f"🌐 {SITE}",
        "",
        f"#مینی_ویترین {cat_hash(b.get('category'))}",
    ]
    return "\n".join(lines)


def post_stats():
    channels = rest_get("channels", "select=id&status=eq.approved&limit=1000") or []
    businesses = rest_get("businesses", "select=id&status=eq.approved&limit=1000") or []
    needs = rest_get("needs", "select=id&status=eq.open&limit=1000") or []
    ad = rest_get("explore_ads", "select=title,link&status=eq.active&limit=1") or []
    lines = [
        "📊 تازه‌های مینی ویترین",
        "",
        f"📺 کانال‌های ثبت‌شده: {fa_num(len(channels))}",
        f"🏪 کسب‌وکارهای محلی: {fa_num(len(businesses))}",
        f"🧭 نیازهای باز: {fa_num(len(needs))}",
    ]
    if ad:
        lines += [
            "",
            f"🎯 تبلیغ ویژهٔ امروز: {clean(ad[0].get('title'), 50)}",
            f"🔗 {ad[0].get('link', '')}",
        ]
    lines += [
        "",
        "همه‌چیز در برنامک مینی ویترین:",
        f"🌐 {SITE}",
        "",
        "#مینی_ویترین",
    ]
    return "\n".join(lines)


def post_weekly():
    try:
        url = f"{ARIANET_URL}/rpc/featured_channels"
        r = requests.post(url, headers=rest_headers(), json={}, timeout=(10, 30))
        r.raise_for_status()
        rows = r.json()
    except Exception as exc:
        print(f"⚠ featured_channels ناموفق: {exc}")
        rows = None
    if not isinstance(rows, list) or not rows:
        # جایگزین: سه کانال پررای از خود جدول channels (مثل جایگزین برنامک)
        chans = rest_get(
            "channels",
            "select=name,link,votes&status=eq.approved&order=votes.desc.nullslast&limit=3",
        ) or []
        rows = chans
    if not rows:
        return None
    medals = ["🥇", "🥈", "🥉"]
    lines = [
        "🏆 برترین‌های این هفته در مینی ویترین",
        "",
    ]
    for i, ch in enumerate(rows[:3]):
        votes = fa_num(ch.get("votes") or 0)
        lines.append(f"{medals[i]} {ch.get('name', '')} — {votes} رأی")
        link = ch.get("link")
        if link:
            lines.append(f"🔗 {link}")
    lines += [
        "",
        "رأی‌های این هفته را تو هم می‌توانی عوض کنی؛",
        "در برنامک مینی ویترین به کانال موردعلاقه‌ات رأی بده:",
        f"🌐 {SITE}",
        "",
        "#مینی_ویترین #برترین‌های_هفته",
    ]
    return "\n".join(lines)


def post_night():
    lines = [
        "🌙 شب‌تان آرام، کاشان!",
        "",
        "کانال، گروه یا کسب‌وکار داری؟",
        "همین امشب در مینی ویترین ثبتش کن",
        "تا هزاران کاربر ایتا ببینندش.",
        "",
        "🧭 دنبال چی می‌گردی؟ نیازت را هم می‌توانی ثبت کنی",
        "تا فروشنده‌ها و کانال‌دارها پاسخ بدهند.",
        "",
        f"🌐 {SITE}",
        "",
        "#مینی_ویترین",
    ]
    return "\n".join(lines)


BUILDERS = {
    "morning": post_morning,
    "needs": post_needs,
    "noon": post_noon,
    "stats": post_stats,
    "weekly": post_weekly,
    "night": post_night,
}


def send(text):
    """ارسال به کانال با توکن پنل ایتایار (همان مسیر پخش روزانهٔ ویترین)"""
    if DRY_RUN:
        print("🧪 DRY_RUN — ارسال انجام نشد؛ متن پست:")
        print(text)
        return True
    if not EITAA_TOKEN:
        print("❌ EITAA_TOKEN تنظیم نشده است (Secret گیت‌هاب)")
        return False
    try:
        from eitaa import Eitaa

        e = Eitaa(EITAA_TOKEN)
        resp = e.send_message(chat_id=EITAA_CHAT_ID, text=text, pin=False)
        print("پاسخ ارسال:", resp)
        return True
    except Exception as exc:
        print(f"❌ ارسال به ایتا ناموفق: {exc}")
        return False


def main():
    if not ARIANET_URL or not ARIANET_ANON_KEY:
        print("❌ ARIANET_URL یا ARIANET_ANON_KEY تنظیم نشده است")
        sys.exit(1)
    if POST_TYPE not in POST_TYPES:
        print(f"❌ POST_TYPE نامعتبر: {POST_TYPE!r} (باید یکی از {POST_TYPES} باشد)")
        sys.exit(1)
    label = {
        "morning": "پیشنهاد امروز",
        "needs": "نیازهای باز",
        "noon": "کسب‌وکار نیم‌روز",
        "stats": "تازه‌ها و آمار",
        "weekly": "برترین‌های هفته",
        "night": "دعوت به ثبت",
    }[POST_TYPE]
    now = datetime.now(ZoneInfo("Asia/Tehran"))
    print(f"=== پست {POST_TYPE} ({label}) — {now.strftime('%Y-%m-%d %H:%M')} تهران ===")

    text = BUILDERS[POST_TYPE]()
    if not text:
        print("⚠ داده‌ای برای این پست نبود؛ امروز این پست ارسال نمی‌شود (کانال خالی نمی‌ماند، پست بی‌محتوای عمومی هم نمی‌رود)")
        sys.exit(0)

    ok = send(text)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()

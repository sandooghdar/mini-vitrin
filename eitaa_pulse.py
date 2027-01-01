"""نبض زندهٔ ویترین مینی: خواندن دادهٔ واقعی هر کانال تأییدشده از ایتا و
ثبت آن در جدول channels آریانت. با گیت‌هاب اکشنز اجرا می‌شود.

هم‌تراز با eitaa_pulse.py پروژهٔ اصلی (vitrin) — برای هر کانال:
  member_count (اعضای واقعی)، last_post_at (زمان آخرین پست)،
  name و description (نام و بیوگرافی واقعی)، avatar_url (لوگوی واقعی).
  eitaa_verified (تیک تأیید مالکیت مینی ویترین) هرگز از نبض نوشته نمی‌شود.
منابع: Eitaa.get_info + HTML صفحهٔ وب کانال (fallback و زمان آخرین پست).

ستون‌های نوشتنی با کلید عمومی در مایگریشن rls_write_policies مجاز شده‌اند."""

import os
import re
import socket
import time
from datetime import datetime, timezone

import requests
from urllib.parse import quote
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

GENERIC_DESC = "پیام‌رسان ایرانی ایتا"  # توضیح عمومی سایت؛ بیوگرافی واقعی نیست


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


def parse_time(value):
    """تبدیل زمان برگشتی ایتا به datetime با منطقه زمانی UTC"""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        ts = value / 1000 if value > 1e12 else value
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    s = str(value).translate(FA_DIGITS).strip()
    if s.isdigit():
        ts = int(s)
        if ts > 1e12:
            ts = ts / 1000
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError:
        return None


def extract_username(link):
    """آدرس ایتا (https://eitaa.com/username یا @username) → username
    لینک‌های joinchat (گروه‌های خصوصی) نام کاربری ندارند → None
    لینک چندبخشی (مثل eitaa.com/vitrino_app/bibi_moon که کاربر می‌فرستد)
    → آخرین بخشِ نام‌مانند (نه عددی)؛ لینک پست (کانال/عدد) → بخش اول."""
    if not link:
        return None
    s = str(link).strip()
    if "/joinchat/" in s:
        return None
    m = re.search(r"eitaa\.com/([A-Za-z0-9_]+(?:/[A-Za-z0-9_]+)*)", s)
    if m:
        parts = [p for p in m.group(1).split("/") if p]
        for p in reversed(parts):
            if re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{3,}", p):
                return p
        return parts[0] if parts else None
    m = re.match(r"^@?([A-Za-z0-9_]{4,})$", s)
    return m.group(1) if m else None


def extract_joinchat_hash(link):
    """لینک گروه خصوصی (https://eitaa.com/joinchat/HASH) → HASH"""
    m = re.search(r"/joinchat/([A-Za-z0-9_-]+)", str(link or ""))
    return m.group(1) if m else None


def request_with_retry(method, url, retries=4, backoff=5, timeout=(10, 45), headers=None, **kwargs):
    """ارسال درخواست با تلاش مجدد در خطای موقت شبکه یا 5xx (الگوی پروژهٔ اصلی)."""
    use_headers = headers if headers is not None else HEADERS
    last_exc = None
    for attempt in range(1, retries + 1):
        try:
            res = requests.request(method, url, headers=use_headers, timeout=timeout, **kwargs)
            if res.status_code >= 500:
                raise requests.exceptions.HTTPError(f"{res.status_code} server error")
            res.raise_for_status()
            return res
        except requests.exceptions.HTTPError as e:
            status = getattr(e.response, "status_code", None) if e.response is not None else None
            if status is not None and 400 <= status < 500:
                raise  # خطای 4xx یعنی مشکل از درخواست ماست؛ تلاش مجدد بی‌فایده
            last_exc = e
            print(f"   ⚠ خطای موقت در تلاش {attempt}: {e}", flush=True)
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as e:
            last_exc = e
            print(f"   ⚠ خطای موقت در تلاش {attempt}: {e}", flush=True)
        if attempt < retries:
            wait = backoff * attempt
            print(f"   ⏳ {wait} ثانیه صبر و تلاش مجدد...", flush=True)
            time.sleep(wait)
    raise last_exc


def get_channels():
    url = (
        f"{ARIANET_URL}/channels?select=id,name,link,member_count,last_post_at,"
        "avatar_url,eitaa_verified,eitaa_gid,member_count_prev&status=eq.approved&order=id.asc&limit=200"
    )
    print(f"→ دریافت لیست کانال‌ها از آریانت: {url}", flush=True)
    res = request_with_retry("GET", url)
    data = res.json()
    print(f"✓ اتصال به آریانت برقرار شد (تعداد کانال‌ها: {len(data)})", flush=True)
    return data


def patch_channel(channel_id, payload):
    url = f"{ARIANET_URL}/channels?id=eq.{channel_id}"
    request_with_retry("PATCH", url, json=payload)


def norm_page_text(html: str) -> str:
    """نرمال‌سازی متن صفحه برای جست‌وجو: حذف تگ‌های HTML (آیدی‌های ایتا داخل
    تگ لینک هستند و بدون این، واژه‌های تبلیغ پشت تگ از هم جدا می‌شوند)،
    ارقام فارسی به لاتین، حروف کوچک، نویسهٔ | (جداکنندهٔ ساختار تبلیغ) مثل
    فاصله، فاصله‌های تکراری به یکی (تا بیو و پست ایتا با هر چینش تطبیق شوند)."""
    if not html:
        return ""
    t = re.sub(r"<[^>]+>", " ", str(html))
    t = t.translate(FA_DIGITS).lower().replace("|", " ")
    return " ".join(t.split())


def strip_md(s: str) -> str:
    """پاک‌سازی متن تبلیغ برای تطبیق: حذف ستاره/زیرخط مارک‌داون و تبدیل
    نویسهٔ | (جداکنندهٔ ساختار) به فاصله؛ متن کپی‌شدهٔ کاربر ستاره ندارد و
    پست ایتا با هر جداکننده‌ای باید قابل تطبیق باشد."""
    return re.sub(r"\*+", "", str(s)).replace("|", " ")


def check_ownership_code(html: str, code, name=None, ad_snapshot=None) -> bool:
    """بررسی تأیید مالکیت با ضدتقلب: فقط کد کافی نیست. هر سه جزء باید در
    صفحهٔ وب کانال (بیوگرافی یا پست‌ها) دیده شود:
      ۱) جملهٔ «{نام} در مینی ویترین ثبت شد»
      ۲) «کد تأیید: {کد}»
      ۳) متن تبلیغِ عکس‌گرفته‌شده هنگام تولید کد (اگر هنگام ثبت تبلیغ فعال بود)
    تطبیق تبلیغ با مرز واژه است (نه زیررشته) تا تغییر آیدی (@arzoonee1 به‌جای
    @arzoonee) و جاافتادن بخشی از تبلیغ، تأیید را رد کند. تبلیغ به‌صورت پستِ
    جدا در کانال ارسال می‌شود (نه بیو)، پس ترتیب کد و تبلیغ در HTML صفحه چک
    نمی‌شود؛ ترتیب درون خود تبلیغ (متن سپس آیدی/لینک) با تطبیق مرتب واژه‌ها
    رعایت می‌شود."""
    text = norm_page_text(html)
    if not text or not code:
        return False
    if f"کد تأیید: {str(code).strip().lower()}" not in text:
        return False
    if name:
        nl = " ".join(str(name).strip().lower().split())
        phrase = (f"{nl} در مینی ویترین ثبت شد", f"{nl} در ویترین مینی ثبت شد")
        if not any(p in text for p in phrase):
            return False
    if ad_snapshot:
        ad_words = " ".join(strip_md(ad_snapshot).strip().lower().split()).split()
        if not ad_words or not _words_in_order(ad_words, text):
            return False
    return True


def _words_in_order(words, text):
    """آیا همهٔ واژه‌ها به همین ترتیب و پیوسته (با مرز واژه) در متن هستند؟"""
    pattern = r"(?<![^\s])" + r"\s+".join(re.escape(w) for w in words) + r"(?![^\s])"
    return re.search(pattern, text) is not None


def process_submissions():
    """تأیید خودکار ثبت‌های در انتظار با کد مالکیت: ثبت‌ها از RPC امن
    pulse_pending_submissions خوانده می‌شود (جدول channel_submissions سیاست
    anon ندارد و مستقیم خواندنی نیست)؛ اگر کد در بیو/پست‌های صفحهٔ کانال بود،
    RPC امن pulse_approve_submission کانال/کسب‌وکار را می‌سازد و ثبت را
    approved می‌کند. اگر کد نبود، ثبت دست‌نخورده می‌ماند تا مدیر دستی تأیید کند."""
    try:
        subs = request_with_retry(
            "POST", f"{ARIANET_URL}/rpc/pulse_pending_submissions", json={}
        ).json()
    except Exception as e:
        print(f"⚠ خواندن ثبت‌های در انتظار ناموفق: {e}", flush=True)
        # ضربان خطا: تا از پایگاه‌داده معلوم شود ران اجرا شد ولی شبکه بسته بود
        try:
            request_with_retry("POST", f"{ARIANET_URL}/rpc/pulse_heartbeat",
                json={"p_note": {"error": str(e)[:300],
                                 "at": datetime.now(timezone.utc).isoformat()}})
        except Exception as e2:
            print(f"⚠ ضربان خطا هم ناموفق: {e2}", flush=True)
        return
    if not subs:
        print("ثبت در انتظاری با کد تأیید نیست", flush=True)
        return
    print(f"تعداد ثبت‌های در انتظار با کد تأیید: {len(subs)}", flush=True)
    results = []
    for sb in subs:
        code = sb.get("verify_code")
        eff_ad = strip_md(sb.get("eff_ad")) if sb.get("eff_ad") else None
        link = sb.get("link", "")
        username = extract_username(link)
        jhash = extract_joinchat_hash(link)
        page_html = None
        fetched = False
        try:
            if jhash:
                page_html = fetch_page_html(f"joinchat/{jhash}")
            elif username:
                page_html = fetch_page_html(username)
            fetched = bool(page_html)
        except Exception as e:
            print(f"   ⚠ واکشی صفحه برای ثبت {sb['id']} ناموفق: {e}", flush=True)
        matched = bool(page_html and check_ownership_code(page_html, code, sb.get("name"), eff_ad))
        # تشخیص: کدام جزء در صفحه هست/نیست + عنوان صفحه، در ضربان ثبت می‌شود
        m_title = re.search(r"<title[^>]*>(.*?)</title>", page_html or "", re.S | re.I)
        page_title = strip_tags(m_title.group(1)).strip()[:120] if m_title else None
        diag = {}
        if page_html:
            t = norm_page_text(page_html)
            diag = {
                "code": bool(code and f"کد تأیید: {str(code).strip().lower()}" in t),
                "sentence": False, "ad": False,
                "len": len(t),
            }
            if sb.get("name"):
                nl = " ".join(str(sb["name"]).strip().lower().split())
                diag["sentence"] = any(
                    p in t for p in (f"{nl} در مینی ویترین ثبت شد", f"{nl} در ویترین مینی ثبت شد"))
            if eff_ad:
                ad_words = " ".join(strip_md(eff_ad).strip().lower().split()).split()
                diag["ad"] = bool(ad_words) and _words_in_order(ad_words, t)
            # بافت پست دور کد: تا معلوم شود کاربر دقیقاً چه متنی را پست کرده
            if code:
                i = t.find(f"کد تأیید: {str(code).strip().lower()}")
                if i >= 0:
                    diag["ctx"] = t[max(0, i - 80): i + 180]
        results.append({
            "id": sb["id"], "user": username or (f"joinchat:{jhash}" if jhash else None),
            "fetched": fetched, "matched": matched,
            "title": page_title, **diag,
        })
        if matched:
            try:
                request_with_retry(
                    "POST", f"{ARIANET_URL}/rpc/pulse_approve_submission",
                    json={"p_id": sb["id"]},
                )
                print(f"   ✅ ثبت «{sb.get('name')}» خودکار تأیید شد (کد در کانال پیدا شد)", flush=True)
            except Exception as e:
                print(f"   ⚠ تأیید ثبت {sb['id']} ناموفق: {e}", flush=True)
        else:
            print(f"   ⏳ ثبت «{sb.get('name')}»: متن کامل کد تأیید (کد + تبلیغ) هنوز در کانال دیده نشده", flush=True)
    try:
        request_with_retry(
            "POST", f"{ARIANET_URL}/rpc/pulse_heartbeat",
            json={"p_note": {"subs": results,
                             "pending": len(subs),
                             "at": datetime.now(timezone.utc).isoformat()}},
        )
    except Exception as e:
        print(f"⚠ ضربان نبض ارسال نشد: {e}", flush=True)


def fetch_page_html(username):
    """یک بار دریافت HTML صفحهٔ وب کانال ایتا؛ برای زمان آخرین پست، لوگو و
    fallback نام/بیوگرافی. بازدید پست‌ها از این صفحه خواندنی نیست (همیشه ۰ یا ۱)."""
    url = f"https://eitaa.com/{username}"
    print(f"   🌐 دریافت صفحه وب کانال: {url}", flush=True)
    res = request_with_retry("GET", url, headers=WEB_HEADERS, timeout=(10, 30))
    return res.text


def members_from_html(html):
    """تعداد اعضا از HTML صفحهٔ وب ایتا (fallback وقتی get_info خطا داد).
    صفحهٔ کانال «عضو» می‌گوید و صفحهٔ پیوستن گروه (joinchat) «دنبال‌کننده»."""
    m = (
        re.search(r'etme_channel_info_members[^>]*>\s*<span[^>]*>([^<]+)<', html)
        or re.search(r'etme_channel_info_members[^>]*>\s*([^\s<]+)', html)
        or re.search(r'([\d۰-۹٠-٩.,]+\s*(?:هزار|میلیون)?)\s*(?:عضو|دنبال‌کننده|member|follower)', html)
    )
    return to_int(m.group(1)) if m else None


def avatar_from_html(html):
    """آدرس لوگو از HTML صفحهٔ ایتا (og:image یا تصویر پروفایل)."""
    m = (
        re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', html, re.I)
        or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']', html, re.I)
        or re.search(r'tgme_page_photo_image[^>]*src=["\']([^"\']+)["\']', html)
    )
    return m.group(1) if m else None


def extract_last_post_time(html):
    """زمان آخرین پست از HTML صفحهٔ وب کانال (تگ time با صفت datetime)."""
    candidates = []
    for m in re.finditer(r'<time[^>]+datetime=["\']([^"\']+)["\']', html, re.I):
        dt = parse_time(m.group(1))
        if dt:
            candidates.append(dt)
    if not candidates:
        for m in re.finditer(r'datetime=["\']([^"\']+)["\']', html, re.I):
            dt = parse_time(m.group(1))
            if dt:
                candidates.append(dt)
    return max(candidates) if candidates else None


def strip_tags(s):
    """حذف تگ‌های HTML و فشرده‌سازی فاصله‌ها"""
    s = re.sub(r"<[^>]+>", " ", s or "")
    return " ".join(s.replace("&nbsp;", " ").split())


def extract_channel_meta(html):
    """Fallback نام و توضیح کانال از HTML صفحهٔ وب ایتا (سلکتورهای واقعی ایتا)."""
    name = desc = None
    m = (
        re.search(r'etme_channel_info_header_title[^>]*>\s*<span[^>]*>([^<]+)<', html)
        or re.search(r'etme_page_title[^>]*>\s*<span[^>]*>([^<]+)<', html)
    )
    if m:
        name = " ".join(m.group(1).split())
    m = re.search(r'etme_channel_info_description[^>]*>(.*?)</div>', html, re.S)
    if m:
        desc = " ".join(strip_tags(m.group(1)).split())
    return name, desc


def clean_name(raw):
    """حذف پیشوند «ایتا - » از نام کانال"""
    return re.sub(r"^ایتا\s*-\s*", "", (raw or "").strip()).strip()


def html_unescape(text):
    """تبدیل نهادهای HTML (&amp; و…) به نویسهٔ اصلی"""
    import html as _html
    return _html.unescape(text or "")


def description_from_html(html):
    """بیوی واقعی از صفحه (og:description / meta description).

    متن دعوت عمومی صفحهٔ پیوستن («شما دعوت شده‌اید…») بیو نیست و رد می‌شود —
    درس کاربر: گروه بیو دارد و همان باید در کارت بیاید.
    """
    if not html:
        return None
    m = re.search(r'<meta[^>]+(?:property|name)=["\'](?:og:description|description|etme_page_description)["\'][^>]+content=["\']([^"\']+)["\']', html)
    if not m:
        m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\'](?:og:description|description|etme_page_description)["\']', html)
    if not m:
        return None
    desc = html_unescape(m.group(1)).strip()
    if not desc or len(desc) < 5:
        return None
    # متن‌های عمومی صفحهٔ پیوستن بیو نیستند
    if "دعوت شده" in desc or "برای پیوستن" in desc or "پیوستن به" in desc:
        return None
    return desc


def extract_public_username(html):
    """نام کاربری عمومی گروه از og:url/canonical صفحهٔ پیوستن (اگر باشد)."""
    if not html:
        return None
    m = re.search(r'(?:og:url|canonical)["\'][^>]*(?:content|href)=["\']https?://eitaa\.com/([A-Za-z0-9_]{4,32})/?["\']', html)
    if not m or m.group(1).lower() == "joinchat" or m.group(1).isdigit():
        return None
    return m.group(1)


def extract_gid_probe(html):
    """شناسهٔ عددی گروه از og:url/canonical صفحهٔ پیوستن (اگر ایتا بگذارد)."""
    if not html:
        return None
    m = re.search(r'(?:og:url|canonical)["\'][^>]*(?:content|href)=["\']https?://eitaa\.com/(\d{5,20})/?["\']', html)
    return m.group(1) if m else None


def og_meta(html, prop):
    """مقدار یک متاتگ og/description از HTML خام."""
    if not html:
        return None
    m = re.search(r'<meta[^>]+(?:property|name)=["\']' + prop + r'["\'][^>]+content=["\']([^"\']+)["\']', html)
    if not m:
        m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + prop + r'["\']', html)
    return html_unescape(m.group(1)).strip() if m else None


def is_default_avatar(url):
    """تشخیص لوگوی پیش‌فرض خود ایتا (e_logo.png) و هر تصویر عمومی دیگر."""
    if not url:
        return True
    u = str(url).lower()
    return "e_logo.png" in u or "eitaa_logo" in u or "/img/logo" in u or "default" in u


def normalize_url(url):
    """پاک‌سازی آدرس لوگو: پیش‌فرض ایتا → None، مسیر نسبی → کامل با دامنه."""
    if not url:
        return None
    url = str(url).strip()
    if is_default_avatar(url):
        return None
    if url.startswith("/"):
        url = "https://eitaa.com" + url
    if not url.startswith("http"):
        return None
    return url


def extract_avatar_url(html):
    """استخراج لوگوی کانال از HTML صفحهٔ وب ایتا: اول og:image (اگر اختصاصی
    باشد)، بعد تصویر پروفایل در ساختار وب ایتا."""
    m = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', html, re.I)
    if not m:
        m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']', html, re.I)
    if m:
        url = normalize_url(m.group(1))
        if url:
            return url
    m = re.search(
        r'<img[^>]+class=["\'][^"\']*(?:etme_page_photo_image|tgme_page_photo_image)[^"\']*["\'][^>]+src=["\']([^"\']+)["\']',
        html, re.I,
    )
    if not m:
        m = re.search(
            r'<img[^>]+src=["\']([^"\']+)["\'][^>]+class=["\'][^"\']*(?:etme_page_photo_image|tgme_page_photo_image)[^"\']*["\']',
            html, re.I,
        )
    if m:
        return normalize_url(m.group(1))
    return None


def main():
    # مسیر حیاتی اول: تأیید خودکار ثبت‌ها. اتصال گیت‌هاب به سرور ایران نوسان دارد؛
    # اگر بخش کانال‌ها هرگز نباید مانع بررسی ثبت‌ها شود (درس ران‌های ناموفق).
    try:
        process_submissions()
    except Exception as e:
        print(f"⚠ خطا در بررسی ثبت‌های در انتظار (نبض ادامه می‌دهد): {e}", flush=True)

    try:
        channels = get_channels()
        print(f"تعداد کانال‌ها برای بررسی نبض: {len(channels)}", flush=True)
        updated = 0

        for ch in channels:
            name = ch.get("name")
            username = extract_username(ch.get("link", ""))

            # گروه ایتا: گروه‌ها فقط لینک جوین دارند و شناسهٔ عددی اختصاصی
            # (مثل 44434462) کلید صفحهٔ شناسه و لینک‌های پست‌شان است — درس کاربر.
            # اولویت: شناسهٔ عددی از دیتابیس (یا og:url صفحهٔ پیوستن) → صفحهٔ شناسه
            # برای زمان پست و لوگوی واقعی؛ صفحهٔ پیوستن برای اعضا و لوگو/بیوی جایگزین.
            jhash = extract_joinchat_hash(ch.get("link", ""))
            gid = (str(ch.get("eitaa_gid") or "").strip() or None)
            if jhash or gid:
                label = f"gid/{gid}" if gid else f"joinchat/{jhash[:8]}…"
                print(f"🔍 بررسی نبض گروه: {name} ({label})", flush=True)
                try:
                    payload = {}
                    # ۱) صفحهٔ شناسهٔ عددی (اگر gid داریم): زمان پست و لوگوی واقعی
                    if gid:
                        gj2 = None
                        try:
                            gj2 = fetch_page_html(gid)
                        except Exception as e:
                            print(f"   ⚠ خطا در خواندن صفحهٔ شناسهٔ گروه: {e}", flush=True)
                        if gj2:
                            last_post = extract_last_post_time(gj2)
                            if last_post:
                                payload["last_post_at"] = last_post
                                print(f"   ✓ آخرین پست: {last_post}", flush=True)
                            else:
                                print("   · زمان پست در صفحهٔ شناسه نبود", flush=True)
                            og_av = og_meta(gj2, "og:image")
                            if og_av and not is_default_avatar(og_av):
                                payload["avatar_url"] = normalize_url(og_av)
                                print("   ✓ لوگو: از og:image صفحهٔ شناسه ثبت شد", flush=True)
                            else:
                                print("   · لوگو: در صفحهٔ شناسه نبود", flush=True)
                            og_desc = og_meta(gj2, "og:description")
                            if og_desc:
                                print(f"   · og:description صفحهٔ شناسه: {og_desc[:60]}…", flush=True)
                        else:
                            print("   ✗ صفحهٔ شناسه خوانده نشد", flush=True)
                    # ۲) صفحهٔ پیوستن: اعضا (منبع پایا) و لوگو/بیوی جایگزین
                    if jhash:
                        gj = fetch_page_html(f"joinchat/{jhash}")
                        members = members_from_html(gj) if gj else None
                        if members:
                            payload["member_count"] = members
                            # روند اعضا برای چیپ نبض گروه‌ها
                            if ch.get("member_count") is not None and int(ch["member_count"]) != int(members):
                                payload["member_count_prev"] = int(ch["member_count"])
                            print(f"   ✓ اعضا: {members}", flush=True)
                        if not payload.get("avatar_url"):
                            avatar = avatar_from_html(gj) if gj else None
                            # لوگوی پیش‌فرض ایتا (e_logo.png) لوگوی گروه نیست — درس کاربر
                            if avatar and is_default_avatar(avatar):
                                avatar = None
                            if avatar:
                                payload["avatar_url"] = avatar
                                print("   ✓ لوگو: از صفحهٔ پیوستن ثبت شد", flush=True)
                        if not payload.get("description"):
                            bio = description_from_html(gj) if gj else None
                            if bio:
                                payload["description"] = bio
                                print("   ✓ بیو: از صفحهٔ پیوستن ثبت شد", flush=True)
                        # اگر gid از دیتابیس نیامده باشد، شاید og:url صفحهٔ پیوستن بدهد
                        if not gid:
                            gid = extract_gid_probe(gj)
                            if gid:
                                print(f"   · شناسهٔ عددی از og:url صفحهٔ پیوستن: {gid}", flush=True)
                    if payload:
                        patch_channel(ch["id"], payload)
                        updated += 1
                        print("   ✅ به‌روزرسانی شد", flush=True)
                    else:
                        print("   ℹ هیچ دادهٔ تازه‌ای پیدا نشد؛ بدون تغییر.", flush=True)
                except Exception as e:
                    print(f"   ⚠ خطا در نبض گروه: {e}", flush=True)
                continue

            if not username:
                print(f"⏭ کانال «{name}» نام کاربری معتبر ایتا ندارد؛ رد شد.", flush=True)
                continue

            print(f"🔍 بررسی نبض کانال: {name} (@{username})", flush=True)

            # ۱) HTML صفحهٔ وب کانال: زمان آخرین پست، لوگو و fallback نام/بیو
            page_html = ""
            try:
                page_html = fetch_page_html(username)
            except Exception as e:
                print(f"   ⚠ خطا در دریافت HTML وب برای {username}: {e}", flush=True)

            # ۲) زمان آخرین پست از تگ time صفحهٔ وب
            latest_time = None
            if page_html:
                try:
                    latest_time = extract_last_post_time(page_html)
                except Exception as e:
                    print(f"   ⚠ خطا در استخراج زمان آخرین پست برای {username}: {e}", flush=True)
            last_post_at = latest_time.isoformat() if latest_time else None

            # ۳) مشخصات کامل از get_info: اعضا، نام، بیوگرافی
            member_count = to_int(ch.get("member_count")) or 0
            info = None
            info_name = None
            info_desc = None
            for attempt in (1, 2):
                try:
                    info = Eitaa.get_info(username)
                    if isinstance(info, dict):
                        print(
                            f"   [دیباگ get_info] name={info.get('name')!r} | "
                            f"users={info.get('users')!r} | is_verified={info.get('is_verified')!r}",
                            flush=True,
                        )
                        users = to_int(info.get("users"))
                        if users is not None:
                            member_count = users
                        info_name = clean_name(info.get("name") or "") or None
                        raw_desc = " ".join((info.get("description") or "").split())
                        info_desc = raw_desc or None
                        if info_desc == GENERIC_DESC:
                            info_desc = None
                        break
                    else:
                        print(f"   ℹ get_info @{username} خروجی غیرمنتظره: {str(info)[:200]}", flush=True)
                except Exception as e:
                    print(f"   ⚠ خطا در get_info برای @{username} (تلاش {attempt}): {e}", flush=True)
                if attempt == 1:
                    time.sleep(3)

            # fallback اعضا از HTML
            if member_count == 0 and page_html:
                fb_members = members_from_html(page_html)
                if fb_members is not None:
                    member_count = fb_members
                    print(f"   ℹ اعضا از HTML صفحهٔ وب: {fb_members}", flush=True)

            # fallback نام/بیو از HTML اگر get_info خالی بود
            if page_html and (info_name is None or info_desc is None):
                try:
                    fb_name, fb_desc = extract_channel_meta(page_html)
                    if info_name is None and fb_name:
                        info_name = clean_name(fb_name)
                    if info_desc is None and fb_desc and fb_desc != GENERIC_DESC:
                        info_desc = fb_desc
                except Exception as e:
                    print(f"   ⚠ خطا در استخراج نام/بیوگرافی از HTML برای {username}: {e}", flush=True)

            # ۴) لوگو: اول image_url از get_info، بعد HTML صفحهٔ وب
            avatar_url = None
            if isinstance(info, dict):
                avatar_url = normalize_url(info.get("image_url"))
            if not avatar_url and page_html:
                try:
                    avatar_url = extract_avatar_url(page_html)
                except Exception as e:
                    print(f"   ⚠ خطا در استخراج لوگو برای {username}: {e}", flush=True)

            payload = {
                "member_count": member_count,
                "last_post_at": last_post_at,
            }
            # روند اعضا (برای چیپ نبض گروه‌ها): اگر شمار اعضا تغییر کرد، مقدار قبلی ثبت شود
            if (
                member_count is not None
                and ch.get("member_count") is not None
                and int(ch["member_count"]) != int(member_count)
            ):
                payload["member_count_prev"] = int(ch["member_count"])
            if info_name:
                payload["name"] = info_name
            if info_desc:
                payload["description"] = info_desc
            # eitaa_verified دیگر از نبض نوشته نمی‌شود: این ستون تیکِ «تأیید مالکیت
            # مینی ویترین» است و فقط با تأیید ثبت (کد مالکیت) یا مدیر ست می‌شود؛
            # نوشتن تیکِ صفحهٔ ایتا اینجا تیک مالکیت را پاک می‌کرد.
            if avatar_url:
                payload["avatar_url"] = avatar_url

            try:
                patch_channel(ch["id"], payload)
                updated += 1
                print(
                    f"   ✅ به‌روزرسانی شد | اعضا: {member_count} | "
                    f"لوگو: {'ثبت شد' if avatar_url else 'خوانده نشد؛ avatar_char می‌ماند'} | "
                    f"آخرین پست: {last_post_at}",
                    flush=True,
                )
            except Exception as e:
                print(f"   ❌ خطا در ثبت در آریانت برای {username}: {e}", flush=True)

            # مکث بین کانال‌ها برای فشار نیامدن به ایتا (الگوی پروژهٔ اصلی)
            time.sleep(2.5)

        print(f"پایان نبض: {updated} کانال به‌روزرسانی شد.", flush=True)
    except Exception as e:
        print(f"⚠ خطا در به‌روزرسانی کانال‌ها (نبض ادامه می‌دهد): {e}", flush=True)


if __name__ == "__main__":
    main()

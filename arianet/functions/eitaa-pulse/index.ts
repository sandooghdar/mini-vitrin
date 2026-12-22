// تابع نبض زنده ایتا — ویترین مینی (الگوی تابع eitaa-pulse ویترینم)
// سرورهای آریانت داخل ایران هستند، پس صفحهٔ eitaa.com بازدید و عضو واقعی را نشان می‌دهد
// و همین تابع views_avg و member_count واقعی را مستقیم در جدول channels می‌نویسد.
//
// ── راهنمای استقرار در پنل آریانت (پروژهٔ مینی) ──
// ۱) در تنظیمات Functions، کلید «در دسترس گذاشتن Service Key» را روشن کنید؛
//    با این کار متغیر ARIANET_BAAS_SERVICE_ROLE_KEY خودکار به تابع تزریق می‌شود.
// ۲) در بخش Secrets یک Secret با نام REST_BASE_URL بسازید و مقدارش را بگذارید:
//    https://yxmtq3caijh0fao8kfiu.baas.arianet.app/rest/v1
//    (نام نباید با ARIANET_ شروع شود؛ این نام رزرو شده است.)
// ۳) اگر فایل از راه ریپو مستقر نشد، همین کد را در «Function جدید» با نام eitaa-pulse بچسبانید.
// ۴) زمان‌بندی: گردش‌کار «فراخوانی نبض زنده در آریانت» در گیت‌هاب هر ۶ ساعت آن را صدا می‌زند.
//
// سهمیهٔ رایگان آریانت: ۵۰۰ اجرا در ماه (هر ۶ ساعت = ۱۲۰ اجرا در ماه)، ۶۰ ثانیه و ۱۲۸MB در هر اجرا.
// فراخوانی ?username=... (پرس‌وجوی عمومی کانال) هم یکی از ۵۰۰ اجرا را مصرف می‌کند.

const UA = "Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫،";
const EN_DIGITS = "01234567890123456789..";

function toInt(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Math.round(value);
  let s = String(value);
  s = [...s].map((ch) => {
    const i = FA_DIGITS.indexOf(ch);
    return i === -1 ? ch : EN_DIGITS[i];
  }).join("").trim();
  const m = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(هزار|میلیون|[KkMm])?/);
  if (!m) return null;
  let num = parseFloat(m[1]);
  const suffix = m[2] || "";
  if (suffix === "هزار" || suffix === "K" || suffix === "k") num *= 1000;
  else if (suffix === "میلیون" || suffix === "M" || suffix === "m") num *= 1000000;
  return Math.round(num);
}

function extractUsername(link) {
  if (!link) return "";
  const m = String(link).match(/eitaa\.com\/([^/?#]+)/);
  if (!m) return "";
  const username = m[1].replace(/^@/, "");
  if (["", "joinchat", "s"].includes(username.toLowerCase())) return "";
  return username;
}

function extractViews(html) {
  const raw = [];
  let m;
  let re = /class="[^"]*(?:etme|tgme)_widget_message_views[^"]*"[^>]*>([^<]*)</g;
  while ((m = re.exec(html)) !== null) raw.push(m[1]);
  if (raw.length === 0) {
    re = /([۰-۹0-9]+(?:[.,٫][۰-۹0-9]+)?\s*(?:هزار|میلیون|[KkMm])?)\s*(?:مشاهده|بازدید)/g;
    while ((m = re.exec(html)) !== null) raw.push(m[1]);
  }
  if (raw.length === 0) {
    re = /data-views="([^"]+)"/g;
    while ((m = re.exec(html)) !== null) raw.push(m[1]);
  }
  const nums = raw.map(toInt).filter((v) => v !== null);
  console.log(`خام: ${JSON.stringify(raw.slice(0, 10))} → اعداد: ${JSON.stringify(nums.slice(0, 10))}`);
  return nums;
}

function debugSnippet(html) {
  let i = html.indexOf("widget_message_views");
  if (i === -1) i = html.indexOf("مشاهده");
  if (i === -1) i = 0;
  return html.slice(Math.max(0, i - 150), i + 350).replace(/\s+/g, " ");
}

async function fetchWithTimeout(url, options = {}, ms = 20000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(ms) });
}

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
};

function metaContent(html, prop) {
  let m = html.match(
    new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i"),
  );
  if (m) return m[1];
  m = html.match(
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i"),
  );
  return m ? m[1] : "";
}

function extractMemberCount(html) {
  const raw = [];
  let m;
  const re = /([۰-۹0-9][۰-۹0-9.,٫\s]*(?:هزار|میلیون|[KkMm])?)\s*(?:عضو|members?|subscribers?)/gi;
  while ((m = re.exec(html)) !== null) raw.push(m[1]);
  const nums = raw.map(toInt).filter((v) => v !== null && v > 0);
  return nums.length ? Math.max(...nums) : null;
}

// ── حالت پرس‌وجو (?username=...) → فقط اطلاعات عمومی، بدون نوشتن در دیتابیس ──
async function lookupChannel(username) {
  try {
    const res = await fetchWithTimeout(`https://eitaa.com/${username}`, {
      headers: { "User-Agent": UA, "Accept-Language": "fa,en;q=0.9" },
    });
    if (!res.ok) {
      return new Response(JSON.stringify({
        ok: false,
        error: `کانال در ایتا پیدا نشد (HTTP ${res.status})`,
      }), { status: 404, headers: CORS_HEADERS });
    }
    const html = await res.text();
    const name = metaContent(html, "og:title") || (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1]?.trim() || "";
    const description = metaContent(html, "og:description");
    const avatar = metaContent(html, "og:image");
    const memberCount = extractMemberCount(html);
    return new Response(JSON.stringify({
      ok: true,
      username,
      name: name || null,
      description: description || null,
      avatar_url: avatar || null,
      member_count: memberCount,
      note: memberCount === null ? "تعداد عضو در صفحهٔ عمومی پیدا نشد؛ نبض زنده بعداً پرش می‌کند" : undefined,
    }), { headers: CORS_HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e) }), {
      status: 502, headers: CORS_HEADERS,
    });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  const lookupUser = (new URL(req.url).searchParams.get("username") || "")
    .replace(/^@/, "").trim();
  if (lookupUser) return lookupChannel(lookupUser);

  const REST = (Deno.env.get("REST_BASE_URL") || "").replace(/\/+$/, "");
  const KEY = Deno.env.get("ARIANET_BAAS_SERVICE_ROLE_KEY") || "";
  if (!REST || !KEY) {
    return new Response(JSON.stringify({
      ok: false,
      error: "متغیرهای محیطی تنظیم نشده‌اند (REST_BASE_URL یا Service Key)",
    }), { status: 500, headers: { "Content-Type": "application/json" } });
  }

  const headers = {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  };

  let channels;
  try {
    const chRes = await fetchWithTimeout(`${REST}/channels?select=id,name,link`, { headers });
    if (!chRes.ok) throw new Error(`خطای خواندن کانال‌ها: HTTP ${chRes.status}`);
    channels = await chRes.json();
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }

  let updated = 0;
  const details = [];

  for (const ch of channels) {
    const username = extractUsername(ch.link);
    if (!username) {
      details.push({ id: ch.id, name: ch.name, skipped: "نام کاربری معتبر ایتا ندارد" });
      continue;
    }

    try {
      const res = await fetchWithTimeout(`https://eitaa.com/${username}`, {
        headers: { "User-Agent": UA, "Accept-Language": "fa,en;q=0.9" },
      });
      if (!res.ok) {
        details.push({ id: ch.id, username, error: `HTTP ${res.status}` });
        continue;
      }
      const html = await res.text();
      const views = extractViews(html).filter((v) => v > 1);
      const members = extractMemberCount(html);

      if (views.length === 0 && members === null) {
        console.log(`[${username}] بازدید و عضو خوانده نشد؛ تکه HTML: ${debugSnippet(html)}`);
        details.push({ id: ch.id, username, note: "بازدید و عضو خوانده نشد" });
        continue;
      }

      const body = {};
      if (views.length > 0) body.views_avg = Math.round(views.reduce((a, b) => a + b, 0) / views.length);
      if (members !== null) body.member_count = members;

      const patch = await fetchWithTimeout(`${REST}/channels?id=eq.${ch.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(body),
      }, 15000);
      if (patch.ok) {
        updated++;
        details.push({ id: ch.id, username, ...body, samples: views.slice(0, 5) });
        console.log(`[${username}] ✅ ${JSON.stringify(body)}`);
      } else {
        details.push({ id: ch.id, username, error: `PATCH ${patch.status}` });
      }
    } catch (e) {
      details.push({ id: ch.id, username, error: String(e) });
    }

    // مکث کوتاه بین کانال‌ها تا در سقف ۶۰ ثانیه‌ای اجرا جا نشویم
    await new Promise((r) => setTimeout(r, 800));
  }

  return new Response(JSON.stringify({ ok: true, updated, details }, null, 2), {
    headers: { "Content-Type": "application/json" },
  });
});

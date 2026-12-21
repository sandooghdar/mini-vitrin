// ============================================================
//  تابع احراز هویت ویترین مینی — اجرا روی آریانت (iran-1)
//  اکشن‌ها: eitaa_initdata_login | me | need_create | logout
//  ورود با initData برنامک ایتا: بدون شماره و بدون پیامک.
//  الگو از تابع auth-otp پروژهٔ اصلی (vitrin) گرفته شده، سبک‌شده برای مینی.
//
//  Secretهای لازم (Functions → Secrets):
//    EITAA_APP_TOKEN               توکن برنامک ایتا
//    REST_BASE_URL                 https://yxmtq3caijh0fao8kfiu.baas.arianet.app/rest/v1
//    ARIANET_BAAS_SERVICE_ROLE_KEY خودکار تزریق می‌شود (سرویس‌کی در تنظیمات تابع)
// ============================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
function fail(code: string, message: string, status = 400): Response {
  return json({ ok: false, code, message }, status);
}

// ── REST helpers (همان الگوی پروژهٔ اصلی) ──
// نکتهٔ مهم: Prefer: return=representation لازم است وگرنه PostgREST به درج
// پاسخ خالی می‌دهد و JSON.parse می‌شکند (خطای «Unexpected end of JSON input»).
function restHeaders(KEY: string): Record<string, string> {
  return {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}
async function restSelect(REST: string, KEY: string, table: string, query: string): Promise<unknown[]> {
  const res = await fetch(`${REST}/${table}?${query}`, { headers: restHeaders(KEY) });
  if (!res.ok) throw new Error(`rest select ${table}: ${res.status} ${await res.text()}`);
  return res.json();
}
async function restInsert(REST: string, KEY: string, table: string, row: unknown, prefer = "return=representation"): Promise<Record<string, unknown>> {
  const res = await fetch(`${REST}/${table}`, {
    method: "POST",
    headers: { ...restHeaders(KEY), Prefer: prefer },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`rest insert ${table}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  if (!text.trim()) return {}; // درج انجام شد ولی برگشتی خالی بود
  const arr = JSON.parse(text);
  return Array.isArray(arr) ? arr[0] : arr;
}
async function restDelete(REST: string, KEY: string, table: string, query: string): Promise<void> {
  const res = await fetch(`${REST}/${table}?${query}`, { method: "DELETE", headers: { ...restHeaders(KEY), Prefer: "return=minimal" } });
  if (!res.ok) throw new Error(`rest delete ${table}: ${res.status} ${await res.text()}`);
}

// ── نشست معتبر؟ ──
async function sessionUser(REST: string, KEY: string, token: unknown): Promise<Record<string, unknown> | null> {
  if (typeof token !== "string" || token.length < 32) return null;
  const now = new Date().toISOString();
  const rows = await restSelect(
    REST, KEY, "sessions",
    `select=expires_at,user_id&token=eq.${token}&expires_at=gte.${encodeURIComponent(now)}&limit=1`,
  );
  if (!rows.length) return null;
  const users = await restSelect(REST, KEY, "app_users", `id=eq.${(rows[0] as Record<string, unknown>).user_id}&limit=1`);
  return users.length ? users[0] as Record<string, unknown> : null;
}

// ── اعتبارسنجی initData برنامک ایتا (الگوی رسمی کیت ایتا) ──
//   secret = HMAC-SHA256(key="WebAppData", msg=توکن برنامه) بایت خام
//   hash   = HMAC-SHA256(key=secret, msg=data_check_string)
async function hmacBytes(key: Uint8Array, msg: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return new Uint8Array(sig);
}
function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const INITDATA_MAX_AGE_MS = 60 * 60 * 1000;
const INITDATA_CLOCK_SKEW_MS = 60 * 1000;

async function verifyEitaaInitData(initData: string): Promise<{ ok: boolean; user?: Record<string, unknown>; reason?: string }> {
  const APP_TOKEN = Deno.env.get("EITAA_APP_TOKEN") || "";
  if (!APP_TOKEN) return { ok: false, reason: "no_token" };
  if (typeof initData !== "string" || initData.length < 10) return { ok: false, reason: "bad_format" };

  const parts = initData.split("&").filter(Boolean);
  const hashPair = parts.find((p) => p.startsWith("hash="));
  if (!hashPair) return { ok: false, reason: "bad_format" };
  const receivedHash = decodeURIComponent(hashPair.slice(5)).toLowerCase();
  const bodyPairs = parts.filter((p) => !p.startsWith("hash="));
  bodyPairs.sort((a, b) => {
    const ka = a.slice(0, a.indexOf("=")), kb = b.slice(0, b.indexOf("="));
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const dataCheckString = bodyPairs.join("\n");

  const secretOfficial = await hmacBytes(new TextEncoder().encode("WebAppData"), APP_TOKEN);
  const computedOfficial = hex(await hmacBytes(secretOfficial, dataCheckString));
  if (computedOfficial !== receivedHash) {
    const computedDirect = hex(await hmacBytes(new TextEncoder().encode(APP_TOKEN), dataCheckString));
    if (computedDirect !== receivedHash) {
      console.error("initData امضا تأیید نشد (bad_hash)");
      return { ok: false, reason: "bad_hash" };
    }
    console.warn("initData با واریانت توکن‌مستقیم تأیید شد");
  }

  const fields: Record<string, string> = {};
  for (const p of bodyPairs) {
    const i = p.indexOf("=");
    if (i > 0) fields[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
  }
  if (fields.auth_date) {
    const ts = Number(fields.auth_date) * 1000;
    if (!Number.isFinite(ts) || Date.now() - ts > INITDATA_MAX_AGE_MS + INITDATA_CLOCK_SKEW_MS) {
      return { ok: false, reason: "stale" };
    }
  }
  if (!fields.user) return { ok: false, reason: "no_user" };
  try {
    const user = JSON.parse(fields.user) as Record<string, unknown>;
    const idOk = typeof user.id === "number" || (typeof user.id === "string" && /^\d+$/.test(user.id));
    if (!idOk) return { ok: false, reason: "bad_user_id" };
    return { ok: true, user };
  } catch {
    return { ok: false, reason: "no_user" };
  }
}

function newToken(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("bad_method", "فقط POST", 405);

  const REST = (Deno.env.get("REST_BASE_URL") || "").replace(/\/+$/, "");
  const KEY = Deno.env.get("ARIANET_BAAS_SERVICE_ROLE_KEY") || "";
  if (!REST) return fail("no_config", "REST_BASE_URL تنظیم نشده است", 500);
  if (!KEY) {
    // پیام روشن: این خطا یعنی کلید سرویس در تنظیمات تابع فعال نیست
    return fail("no_service_key", "کلید سرویس در تنظیمات تابع فعال نیست (پنل ← Functions ← تابع ← Settings)", 500);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("bad_json", "بدنهٔ JSON نامعتبر"); }
  const action = body.action;
  console.log("mini auth action:", action);

  try {
    // ── ورود با ایتا ──
    if (action === "eitaa_initdata_login") {
      const v = await verifyEitaaInitData(String(body.init_data || ""));
      if (!v.ok || !v.user) {
        const reasons: Record<string, string> = {
          no_token: "توکن برنامه تنظیم نشده است",
          bad_format: "initData نامعتبر است",
          bad_hash: "امضای initData تأیید نشد",
          stale: "initData قدیمی است؛ برنامک را ببند و دوباره باز کن",
          no_user: "کاربر در initData نیست",
          bad_user_id: "شناسهٔ کاربر نامعتبر است",
        };
        return fail("initdata_" + (v.reason || "unknown"), reasons[v.reason || ""] || "ورود با ایتا ناموفق بود", 401);
      }
      const eitaaId = Number(v.user!.id);
      const name = String(v.user!.first_name || v.user!.username || "کاربر ایتا").slice(0, 60);

      let user: Record<string, unknown>;
      const found = await restSelect(REST, KEY, "app_users", `eitaa_user_id=eq.${eitaaId}&limit=1`);
      if (found.length) {
        user = found[0] as Record<string, unknown>;
        if (user.display_name !== name) {
          await fetch(`${REST}/app_users?id=eq.${user.id}`, {
            method: "PATCH", headers: { ...restHeaders(KEY), Prefer: "return=minimal" },
            body: JSON.stringify({ display_name: name }),
          });
          user.display_name = name;
        }
      } else {
        // upsert روی eitaa_user_id یکتا: ورودهای همزمانِ پشت‌سرهم خطای یکتایی نمی‌دهند
        user = await restInsert(
          REST, KEY, "app_users",
          { eitaa_user_id: eitaaId, display_name: name },
          "return=representation,resolution=merge-duplicates",
        );
      }
      if (!user || !user.id) {
        // اگر برگشتی خالی بود، ردیف را می‌خوانیم
        const again = await restSelect(REST, KEY, "app_users", `eitaa_user_id=eq.${eitaaId}&limit=1`);
        if (!again.length) throw new Error("کاربر پس از درج پیدا نشد");
        user = again[0] as Record<string, unknown>;
      }

      const token = newToken();
      const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      await restInsert(REST, KEY, "sessions", { token, user_id: user.id, expires_at: expires });
      return json({ ok: true, token, user: { id: user.id, display_name: user.display_name, eitaa_user_id: eitaaId } });
    }

    // ── من کی‌ام؟ ──
    if (action === "me") {
      const u = await sessionUser(REST, KEY, body.token);
      if (!u) return fail("bad_session", "نشست معتبر نیست", 401);
      return json({ ok: true, user: { id: u.id, display_name: u.display_name, eitaa_user_id: u.eitaa_user_id } });
    }

    // ── ثبت نیاز (نیازمند ورود) ──
    if (action === "need_create") {
      const u = await sessionUser(REST, KEY, body.token);
      if (!u) return fail("bad_session", "برای ثبت نیاز باید وارد شوی", 401);
      const title = String(body.title || "").trim();
      if (title.length < 3) return fail("bad_title", "عنوان نیاز را کامل بنویس");
      const row = await restInsert(REST, KEY, "needs", {
        title: title.slice(0, 120),
        description: String(body.description || "").trim().slice(0, 500) || null,
        category: String(body.category || "local"),
        location: String(body.location || "").trim().slice(0, 60) || null,
        creator_user_id: u.id,
        status: "open",
      });
      return json({ ok: true, need: row });
    }

    // ── خروج ──
    if (action === "logout") {
      if (typeof body.token === "string") {
        await restDelete(REST, KEY, "sessions", `token=eq.${body.token}`);
      }
      return json({ ok: true });
    }

    return fail("bad_action", `اکشن ناشناخته: ${String(action)}`, 400);
  } catch (e) {
    console.error("mini auth error:", e);
    // پیام واقعی خطا برای تشخیص سریع (جزئیات فنی در لاگ تابع هم می‌رود)
    const detail = e instanceof Error ? e.message.slice(0, 120) : "نامشخص";
    return json({ ok: false, code: "server_error", message: `خطای داخلی تابع: ${detail}` }, 500);
  }
});

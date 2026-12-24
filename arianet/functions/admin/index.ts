// ============================================================
//  تابع ادمین ویترین مینی — اجرا روی آریانت (iran-1)
//  بررسی ثبت‌های کانال (تأیید/رد/بسته)، مدیریت کانال‌ها و نیازها.
//
//  امنیت (قواعد دست‌نزدنی، الگوی پروژهٔ اصلی):
//  • چک X-Admin-Password اولین خط منطق است؛ هیچ اکشنی بدون آن جواب نمی‌گیرد.
//  • لیست اکشن‌ها بسته است؛ هیچ اکشن SQL عمومی وجود ندارد.
//  • verify_jwt روشن می‌ماند (هدر Authorization با Anon Key لازم است).
//  • Service Key هرگز به مرورگر نمی‌رود.
//
//  Secretها: ADMIN_PASSWORD، REST_BASE_URL، ARIANET_BAAS_SERVICE_ROLE_KEY
// ============================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-password",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ACTIONS = [
  "stats",
  "load",                    // همهٔ فهرست‌ها در یک فراخوانی (کاهش مصرف invocation)
  "listSubmissions",
  "setSubmissionStatus",   // {id, status: approved|rejected|closed, note?}
  "listChannels",
  "setChannelStatus",      // {id, status: approved|hidden}
  "deleteChannel",         // {id}
  "listNeeds",
  "setNeedStatus",         // {id, status: open|closed}
  "deleteNeed",            // {id}
  "setBusinessStatus",     // {id, status: approved|hidden}
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
function fail(code: string, message: string, status = 400): Response {
  return json({ ok: false, code, message }, status);
}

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
async function restInsert(REST: string, KEY: string, table: string, row: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${REST}/${table}`, { method: "POST", headers: restHeaders(KEY), body: JSON.stringify(row) });
  if (!res.ok) throw new Error(`rest insert ${table}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  if (!text.trim()) return {}; // درج انجام شد ولی برگشتی خالی بود
  const arr = JSON.parse(text);
  return Array.isArray(arr) ? arr[0] : arr;
}
async function restPatch(REST: string, KEY: string, table: string, query: string, patch: unknown): Promise<void> {
  const res = await fetch(`${REST}/${table}?${query}`, {
    method: "PATCH", headers: { ...restHeaders(KEY), Prefer: "return=minimal" }, body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`rest patch ${table}: ${res.status} ${await res.text()}`);
}
async function restDelete(REST: string, KEY: string, table: string, query: string): Promise<void> {
  const res = await fetch(`${REST}/${table}?${query}`, { method: "DELETE", headers: { ...restHeaders(KEY), Prefer: "return=minimal" } });
  if (!res.ok) throw new Error(`rest delete ${table}: ${res.status} ${await res.text()}`);
}

// تأیید/رد ثبت: تأیید = کپی به channels (+ businesses اگر کسب‌وکار باشد) + وضعیت approved
async function approveSubmission(REST: string, KEY: string, id: number, note: string | null): Promise<void> {
  const rows = await restSelect(REST, KEY, "channel_submissions", `id=eq.${id}&limit=1`);
  if (!rows.length) throw new Error("ثبت پیدا نشد");
  const s = rows[0] as Record<string, unknown>;
  const dup = await restSelect(REST, KEY, "channels", `link=eq.${encodeURIComponent(String(s.link))}&limit=1`);
  if (!dup.length) {
    await restInsert(REST, KEY, "channels", {
      name: s.name, kind: s.kind, category: s.category, link: s.link,
      description: s.description, avatar_char: String(s.name || "ک").slice(0, 1),
      status: "approved",
    });
  }
  // کسب‌وکار: علاوه بر کانال، در جدول businesses هم ثبت می‌شود تا در تب کسب‌وکار دیده شود
  if (s.kind === "business") {
    const bizDup = await restSelect(REST, KEY, "businesses", `link=eq.${encodeURIComponent(String(s.link))}&limit=1`);
    if (!bizDup.length) {
      await restInsert(REST, KEY, "businesses", {
        name: s.name, text: s.description || "", icon: "store", link: s.link,
        category: s.category || null, status: "approved",
      });
    }
  }
  await restPatch(REST, KEY, "channel_submissions", `id=eq.${id}`, {
    status: "approved", review_note: note, reviewed_at: new Date().toISOString(),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("bad_method", "فقط POST", 405);

  const REST = (Deno.env.get("REST_BASE_URL") || "").replace(/\/+$/, "");
  const KEY = Deno.env.get("ARIANET_BAAS_SERVICE_ROLE_KEY") || "";
  if (!REST || !KEY) return fail("no_config", "REST_BASE_URL یا Service Key تنظیم نشده است", 500);

  // سد اول: رمز ادمین — قبل از هر چیز دیگر
  const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") || "";
  const given = req.headers.get("x-admin-password") || "";
  if (!ADMIN_PASSWORD || !given || given !== ADMIN_PASSWORD) {
    return fail("unauthorized", "رمز ادمین درست نیست", 401);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("bad_json", "بدنهٔ JSON نامعتبر"); }
  const action = body.action;
  console.log("mini admin action:", action);
  if (!ACTIONS.includes(String(action))) return fail("bad_action", `اکشن ناشناخته: ${String(action)}`);

  try {
    if (action === "stats") {
      const [subs, chans, needs] = await Promise.all([
        restSelect(REST, KEY, "channel_submissions", "select=status&limit=1000"),
        restSelect(REST, KEY, "channels", "select=count&limit=1"),
        restSelect(REST, KEY, "needs", "select=count&status=eq.open&limit=1"),
      ]);
      const pending = subs.filter((s) => (s as Record<string, unknown>).status === "pending").length;
      return json({ ok: true, stats: { pendingSubmissions: pending, totalSubmissions: subs.length, channels: chans.length, openNeeds: needs.length } });
    }

    if (action === "load") {
      // یک فراخوانی به‌جای چند فراخوانی: پنل همهٔ فهرست‌ها را یک‌جا می‌گیرد
      const [subs, chans, needs, bizs] = await Promise.all([
        restSelect(REST, KEY, "channel_submissions", "select=*&order=created_at.desc&limit=100"),
        restSelect(REST, KEY, "channels", "select=*&order=id.desc&limit=200"),
        restSelect(REST, KEY, "needs", "select=*&order=id.desc&limit=200"),
        restSelect(REST, KEY, "businesses", "select=*&order=id.asc&limit=200"),
      ]);
      const pending = subs.filter((s) => (s as Record<string, unknown>).status === "pending").length;
      const openNeeds = needs.filter((n) => (n as Record<string, unknown>).status === "open").length;
      return json({
        ok: true,
        submissions: subs,
        channels: chans,
        needs,
        businesses: bizs,
        stats: { pendingSubmissions: pending, totalSubmissions: subs.length, channels: chans.length, openNeeds },
      });
    }

    if (action === "listSubmissions") {
      const rows = await restSelect(REST, KEY, "channel_submissions", "select=*&order=created_at.desc&limit=100");
      return json({ ok: true, rows });
    }

    if (action === "setSubmissionStatus") {
      const id = Number(body.id);
      const status = String(body.status);
      if (!Number.isFinite(id)) return fail("bad_id", "شناسه نامعتبر");
      if (!["approved", "rejected", "closed"].includes(status)) return fail("bad_status", "وضعیت نامعتبر");
      const note = String(body.note || "").trim().slice(0, 200) || null;
      if (status === "approved") await approveSubmission(REST, KEY, id, note);
      else await restPatch(REST, KEY, "channel_submissions", `id=eq.${id}`, {
        status, review_note: note, reviewed_at: new Date().toISOString(),
      });
      return json({ ok: true });
    }

    if (action === "listChannels") {
      const rows = await restSelect(REST, KEY, "channels", "select=*&order=id.desc&limit=200");
      return json({ ok: true, rows });
    }

    if (action === "setChannelStatus") {
      const id = Number(body.id);
      const status = String(body.status);
      if (!Number.isFinite(id) || !["approved", "hidden"].includes(status)) return fail("bad_args", "آرگومان نامعتبر");
      await restPatch(REST, KEY, "channels", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    if (action === "deleteChannel") {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return fail("bad_id", "شناسه نامعتبر");
      await restDelete(REST, KEY, "channels", `id=eq.${id}`);
      return json({ ok: true });
    }

    if (action === "listNeeds") {
      const rows = await restSelect(REST, KEY, "needs", "select=*&order=created_at.desc&limit=200");
      return json({ ok: true, rows });
    }

    if (action === "setNeedStatus") {
      const id = Number(body.id);
      const status = String(body.status);
      if (!Number.isFinite(id) || !["open", "closed"].includes(status)) return fail("bad_args", "آرگومان نامعتبر");
      await restPatch(REST, KEY, "needs", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    if (action === "setBusinessStatus") {
      const id = Number(body.id);
      const status = String(body.status);
      if (!Number.isFinite(id) || !["approved", "hidden"].includes(status)) return fail("bad_args", "آرگومان نامعتبر");
      await restPatch(REST, KEY, "businesses", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    if (action === "deleteNeed") {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return fail("bad_id", "شناسه نامعتبر");
      await restDelete(REST, KEY, "needs", `id=eq.${id}`);
      return json({ ok: true });
    }

    return fail("bad_action", "اکشن ناشناخته");
  } catch (e) {
    console.error("mini admin error:", e);
    return fail("server_error", "خطای داخلی تابع", 500);
  }
});

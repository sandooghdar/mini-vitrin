// ============================================================
//  تابع ادمین ویترین مینی — اجرا روی آریانت (iran-1) — نسخهٔ ۰.۲۹
//  الگوی ویترینم: رمز از هدر x-admin-password، envهای REST_BASE_URL
//  و ARIANET_BAAS_SERVICE_ROLE_KEY، REST مستقیم (بدون کتابخانهٔ بیرونی).
//  یک فراخوانی load = چهار select (submissions/channels/needs/businesses)
//  تبلیغات: addAd / setAdStatus — فقط یک تبلیغ فعال (جایگاه تبلیغ).
// ============================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-admin-password",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ACTIONS = [
  "rpcLogin",             // ورود پنل وب: توکن نشست ۷ روزه (بعدش همهٔ عملیات RPC = صفر اینوکیشن)
  "load",                 // همهٔ فهرست‌ها در یک فراخوانی
  "setSubmissionStatus",  // تأیید/رد/بستن ثبت کانال/گروه/کسب‌وکار
  "bulkSubmissionStatus", // تأیید/رد/بستن گروهی چند ثبت با یک فراخوانی (صرفه‌جویی اینوکیشن)
  "setChannelStatus",     // پنهان/نمایش کانال
  "setBusinessStatus",    // فعال/پنهان کسب‌وکار
  "setNeedStatus",        // باز/بستن/رد نیاز
  "deleteChannel",
  "deleteNeed",
  "postNotification",     // اعلان سراسری
  "addSlide",
  "setSlideActive",
  "addAd",                // سفارش تبلیغ تازه
  "setAdStatus",          // فعال‌سازی/پایان تبلیغ (جایگاه تبلیغ)
  "addExploreAd",         // جایگاه ویژهٔ اکسپلور: تبلیغ تازه (نوبت)
  "setExploreAdStatus",   // جایگاه ویژهٔ اکسپلور: فعال‌سازی/پایان دستی
  "addVerifyAd",          // تبلیغ در کد تأیید مالکیت: ثبت تازه (فعال می‌شود)
  "setVerifyAdStatus",    // تبلیغ در کد تأیید مالکیت: فعال/پایان
  "syncBusinessRows",     // ساخت ردیف businesses برای ثبت‌های تأییدشدهٔ جاافتاده
  "editRow",              // ویرایش نام/متن یک ردیف از هر جدول
  "deleteRow",            // حذف ردیف از هر جدول (همهٔ تب‌ها)
  "bulkDelete",           // حذف گروهی چند ردیف با یک فراخوانی (صرفه‌جویی اینوکیشن)
  "featuredOverview",     // منتخب‌ها: پنج کانال برتر + قفل‌ها + نوبت‌ها
  "lockFeatured",         // منتخب‌ها: قفل دستی/زمان‌دار یک جایگاه
  "unlockFeatured",       // منتخب‌ها: آزادسازی یک جایگاه
  "queueFeatured",        // منتخب‌ها: ثبت نوبت برای یک جایگاه
  "queueCancelFeatured",  // منتخب‌ها: لغو یک نوبت
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "فقط POST" }, 405);

  const REST = (Deno.env.get("REST_BASE_URL") || "").replace(/\/+$/, "");
  const KEY = Deno.env.get("ARIANET_BAAS_SERVICE_ROLE_KEY") || "";
  const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") || Deno.env.get("ADMIN_TOKEN") || "";

  if (!REST || !KEY) {
    return json({ ok: false, error: "REST_BASE_URL یا Service Key تنظیم نشده است" }, 500);
  }

  // ── شمارندهٔ مصرف (نسخهٔ ۰.۴۶): هر فراخوانی شمرده می‌شود، حتی رمز اشتباه —
  // دقیقاً مثل شمارش آریانت؛ تا عدد پنل با پنل آریانت یکی بماند.
  // یک فراخوانی RPC (رایگان): امروز را +۱ می‌کند و ردیف‌های این ماه را برمی‌گرداند.
  let usage: Array<{ day: string; n: number }> = [];
  let usageErr = false;
  try {
    const r = await fetch(`${REST}/rpc/usage_snapshot`, {
      method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_fn: "admin" }),
    });
    if (r.ok) {
      const rows = await r.json();
      // RPC ستون‌ها را d/cnt برمی‌گرداند؛ پنل day/n می‌خواند
      usage = (Array.isArray(rows) ? rows : []).map((x) => ({ day: x.d ?? x.day, n: Number(x.cnt ?? x.n) }));
    } else usageErr = true;
  } catch { usageErr = true; /* شمارنده نباید کار ادمین را بشکند */ }

  // ── اولین خط منطق: چک رمز ادمین (هدر پنل یا token بدنه) ──
  if (!ADMIN_PASSWORD) {
    return json({ ok: false, error: "Secret ADMIN_PASSWORD در آریانت تنظیم نشده است" }, 500);
  }
  const pwd = req.headers.get("x-admin-password") || "";
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* بدون بدنه */ }
  const bodyToken = String(body.token || "");
  if (pwd !== ADMIN_PASSWORD && bodyToken !== ADMIN_PASSWORD) {
    return json({ ok: false, error: "رمز ادمین نادرست است" }, 401);
  }

  const action = String(body.action || "");
  if (!ACTIONS.includes(action)) {
    return json({ ok: false, error: `اکشن ناشناخته: ${action}` }, 400);
  }

  // ── کمک‌تابع‌های REST (داخل تابع؛ هیچ‌کدام invocation حساب نمی‌شوند) ──
  const baseHeaders = {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
  };

  async function restSelect(table: string, query: string): Promise<unknown[]> {
    const res = await fetch(`${REST}/${table}?${query}`, { headers: baseHeaders });
    if (!res.ok) throw new Error(`خواندن ${table}: HTTP ${res.status}`);
    return res.json();
  }

  async function restInsert(table: string, payload: unknown): Promise<void> {
    const res = await fetch(`${REST}/${table}`, {
      method: "POST",
      headers: { ...baseHeaders, Prefer: "return=minimal" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`درج ${table}: HTTP ${res.status}`);
  }

  async function restPatch(table: string, query: string, payload: unknown): Promise<void> {
    const res = await fetch(`${REST}/${table}?${query}`, {
      method: "PATCH",
      headers: { ...baseHeaders, Prefer: "return=minimal" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`ویرایش ${table}: HTTP ${res.status}`);
  }

  async function restDelete(table: string, query: string): Promise<void> {
    const res = await fetch(`${REST}/${table}?${query}`, {
      method: "DELETE",
      headers: baseHeaders,
    });
    if (!res.ok) throw new Error(`حذف ${table}: HTTP ${res.status}`);
  }

  // درج با برگرداندن ردیف ساخته‌شده (برای به‌روزرسانی دقیق کش پنل بدون فراخوانی اضافه)
  async function restInsertReturning(table: string, payload: unknown): Promise<Record<string, unknown> | null> {
    const res = await fetch(`${REST}/${table}`, {
      method: "POST",
      headers: { ...baseHeaders, Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`درج ${table}: HTTP ${res.status}`);
    const rows = (await res.json()) as Record<string, unknown>[];
    return rows[0] || null;
  }

  async function restPatchReturning(table: string, query: string, payload: unknown): Promise<Record<string, unknown>[]> {
    const res = await fetch(`${REST}/${table}?${query}`, {
      method: "PATCH",
      headers: { ...baseHeaders, Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`ویرایش ${table}: HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>[];
  }

  // فراخوانی یک تابع RPC (مثلاً featured_channels که خودش می‌نویسد)
  async function restRpc(name: string, payload: unknown): Promise<unknown> {
    const res = await fetch(`${REST}/rpc/${name}`, {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`rpc ${name}: HTTP ${res.status}`);
    const t = await res.text();
    return t ? JSON.parse(t) : null;
  }

  // درج/به‌روزرسانی (upsert) روی جدولی با کلید یکتا — برای قفل جایگاه منتخب
  async function restUpsert(table: string, payload: unknown): Promise<void> {
    const res = await fetch(`${REST}/${table}`, {
      method: "POST",
      headers: { ...baseHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`upsert ${table}: HTTP ${res.status}`);
  }

  // تأیید یک ثبت → ساخت ردیف نهایی (کانال یا کسب‌وکار) با چک تکرار لینک.
  // ردیف ساخته‌شده را برمی‌گرداند تا پنل کشش را دقیق به‌روز کند.
  async function createRowForSubmission(
    sub: Record<string, unknown>,
  ): Promise<{ table: string; row: Record<string, unknown> } | null> {
    const link = String(sub.link || "");
    if (sub.kind === "business") {
      // کسب‌وکار فقط در جدول businesses می‌رود (نه channels)
      const bdup = await restSelect("businesses", `select=*&link=eq.${encodeURIComponent(link)}&limit=1`);
      if (bdup.length > 0) return null;
      const row = await restInsertReturning("businesses", {
        name: sub.name,
        text: sub.description || "",
        icon: "store",
        link,
        category: sub.category || null,
        city: sub.city || null,
        contact: sub.contact || null,
        photo: sub.photo || null,
        status: "approved",
      });
      return row ? { table: "businesses", row } : null;
    }
    // کانال/گروه → جدول channels (بدون تکرار لینک)
    const dup = await restSelect("channels", `select=*&link=eq.${encodeURIComponent(link)}&limit=1`);
    if (dup.length > 0) return null;
    const row = await restInsertReturning("channels", {
      name: sub.name,
      kind: sub.kind || "channel",
      category: sub.category || "local",
      link,
      description: sub.description,
      avatar_char: String(sub.name || "ک").slice(0, 1),
      status: "approved",
    });
    return row ? { table: "channels", row } : null;
  }

  try {
    // ── ورود پنل وب: توکن نشست ۷ روزه برای کاربر سینتتیک پنل (eitaa_user_id = -1) ──
    // کاربر سینتتیک در admin_users ثبت می‌شود تا همهٔ توابع RPC ادمین (admin_is_admin)
    // توکنش را بپذیرند. بعد از این، پنل فقط RPC صدا می‌زند: صفر اینوکیشن.
    if (action === "rpcLogin") {
      const pw = req.headers.get("x-admin-password") || "";
      if (!ADMIN_PASSWORD || pw !== ADMIN_PASSWORD) {
        return json({ ok: false, error: "رمز ادمین درست نیست" }, 401);
      }
      await restUpsert("app_users", { eitaa_user_id: -1, display_name: "پنل وب ادمین" });
      await restUpsert("admin_users", { eitaa_user_id: -1 });
      const users = await restSelect("app_users", "select=id&eitaa_user_id=eq.-1&limit=1");
      const userId = (users[0] as { id?: number })?.id;
      if (!userId) return json({ ok: false, error: "ساخت کاربر پنل ناموفق بود" }, 500);
      const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
      await restInsert("sessions", {
        token,
        user_id: userId,
        expires_at: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
      });
      return json({ ok: true, token });
    }

    // ── همهٔ فهرست‌ها در یک فراخوانی (کم‌مصرف) ──
    if (action === "load") {
      // یک RPC به‌جای ۵ فراخوانی REST جدا (کاهش مصرف سهمیه)؛ اگر RPC هنوز
      // ساخته نشده باشد، به مسیر قدیمی ۵تایی برمی‌گردیم تا پنل نشکند.
      try {
        const rows = await restSelect("rpc/admin_load", "");
        const d = (rows[0] as { admin_load?: Record<string, unknown[]> })?.admin_load
          || (rows[0] as Record<string, unknown[]>);
        return json({
          submissions: d.submissions || [],
          channels: d.channels || [],
          needs: d.needs || [],
          businesses: d.businesses || [],
          ads: d.ads || [],
          explore_ads: d.explore_ads || [],
          verify_ads: d.verify_ads || [],
          usage,
          usageErr,
        });
      } catch {
        const q = "select=*&order=id.desc&limit=100";
        const [submissions, channels, needs, businesses, ads, exploreAds, verifyAds] = await Promise.all([
          restSelect("channel_submissions", q),
          restSelect("channels", q),
          restSelect("needs", q),
          restSelect("businesses", q),
          restSelect("ads", "select=*&order=id.desc&limit=50"),
          restSelect("explore_ads", "select=*&order=id.desc&limit=60"),
          restSelect("verify_ads", "select=*&order=id.desc&limit=20"),
        ]);
        return json({ submissions, channels, needs, businesses, ads, explore_ads: exploreAds, verify_ads: verifyAds });
      }
    }

    // ── تغییر وضعیت ثبت (تأیید/رد/بستن) — ردیف به‌روزشده و ردیف ساخته‌شده را برمی‌گرداند ──
    if (action === "setSubmissionStatus") {
      const { id, status, note } = body as { id: number; status: string; note?: string };
      if (!id || !["approved", "rejected", "closed"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const subs = await restSelect("channel_submissions", `select=*&id=eq.${id}&limit=1`);
      const sub = subs[0] as Record<string, unknown> | undefined;
      const reviewedAt = new Date().toISOString();
      await restPatch("channel_submissions", `id=eq.${id}`, {
        status,
        review_note: note ?? null,
        reviewed_at: reviewedAt,
      });
      // تأیید ثبت → ساخت ردیف نهایی. این گام‌ها «بعد از» ذخیرهٔ وضعیت‌اند:
      // هر خطایی این‌جا تأیید را ناموفق نشان نمی‌دهد (وضعیت قبلاً ذخیره شده).
      let created: { table: string; row: Record<string, unknown> } | null = null;
      if (status === "approved" && sub) {
        try {
          created = await createRowForSubmission(sub);
        } catch (e) {
          console.error("post-approve step failed:", String((e as Error)?.message || e));
        }
      }
      return json({
        ok: true,
        submission: { ...(sub || { id }), status, review_note: note ?? null, reviewed_at: reviewedAt },
        created,
      });
    }

    // ── تأیید/رد/بستن گروهی: چند ثبت با یک فراخوانی (۱۰ تأیید = ۱ اینوکیشن) ──
    if (action === "bulkSubmissionStatus") {
      const { ids, status } = body as { ids: number[]; status: string };
      const list = Array.isArray(ids)
        ? ids.map(Number).filter((n) => Number.isFinite(n) && n > 0)
        : [];
      if (list.length === 0 || !["approved", "rejected", "closed"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const inq = `(${list.join(",")})`;
      const subs = await restSelect("channel_submissions", `select=*&id=in.${inq}&limit=100`);
      const reviewedAt = new Date().toISOString();
      await restPatch("channel_submissions", `id=in.${inq}`, {
        status,
        review_note: null,
        reviewed_at: reviewedAt,
      });
      const created: { table: string; row: Record<string, unknown> }[] = [];
      if (status === "approved") {
        for (const sub of subs as Record<string, unknown>[]) {
          try {
            const c = await createRowForSubmission(sub);
            if (c) created.push(c);
          } catch (e) {
            console.error("bulk approve step failed:", String((e as Error)?.message || e));
          }
        }
      }
      return json({
        ok: true,
        submissions: (subs as Record<string, unknown>[]).map((s) => ({
          ...s, status, review_note: null, reviewed_at: reviewedAt,
        })),
        created,
      });
    }

    // ── پنهان/نمایش کانال ──
    if (action === "setChannelStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["approved", "hidden"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const rows = await restPatchReturning("channels", `id=eq.${id}`, { status });
      return json({ ok: true, row: rows[0] || { id, status } });
    }

    // ── فعال/پنهان کسب‌وکار ──
    if (action === "setBusinessStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["approved", "hidden"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const rows = await restPatchReturning("businesses", `id=eq.${id}`, { status });
      return json({ ok: true, row: rows[0] || { id, status } });
    }

    // ── تغییر وضعیت نیاز ──
    if (action === "setNeedStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["open", "closed", "rejected"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const rows = await restPatchReturning("needs", `id=eq.${id}`, { status });
      return json({ ok: true, row: rows[0] || { id, status } });
    }

    // ── حذف کانال / نیاز ──
    if (action === "deleteChannel") {
      await restDelete("channels", `id=eq.${(body as { id: number }).id}`);
      return json({ ok: true });
    }
    if (action === "deleteNeed") {
      await restDelete("needs", `id=eq.${(body as { id: number }).id}`);
      return json({ ok: true });
    }

    // ── اعلان سراسری ──
    if (action === "postNotification") {
      const { title, text } = body as { title: string; text?: string };
      if (!title) return json({ ok: false, error: "عنوان لازم است" }, 400);
      await restInsert("notifications", { title, text: text || null, kind: "global" });
      return json({ ok: true });
    }

    // ── اسلاید تازه ──
    if (action === "addSlide") {
      const { title, text, link, color, icon } = body as Record<string, string>;
      if (!title) return json({ ok: false, error: "عنوان لازم است" }, 400);
      await restInsert("slides", {
        title, text: text || null, link: link || null,
        color: color || "blue", icon: icon || "megaphone", active: true,
      });
      return json({ ok: true });
    }
    if (action === "setSlideActive") {
      const { id, active } = body as { id: number; active: boolean };
      await restPatch("slides", `id=eq.${id}`, { active: !!active });
      return json({ ok: true });
    }

    // ── ترمیم: ردیف businesses برای ثبت‌های کسب‌وکاریِ تأییدشدهٔ جاافتاده ──
    if (action === "syncBusinessRows") {
      const subs = await restSelect(
        "channel_submissions",
        "select=*&kind=eq.business&status=eq.approved&order=id.desc&limit=100",
      );
      let created = 0;
      for (const s of subs as Record<string, unknown>[]) {
        const link = String(s.link || "");
        if (!link) continue;
        const dup = await restSelect("businesses", `select=id&link=eq.${encodeURIComponent(link)}&limit=1`);
        if (dup.length === 0) {
          await restInsert("businesses", {
            name: s.name,
            text: s.description || "",
            icon: "store",
            link,
            category: s.category || null,
            city: s.city || null,
            contact: s.contact || null,
            photo: s.photo || null,
            status: "approved",
          });
          created++;
        }
      }
      return json({ ok: true, created });
    }

    // ── ویرایش یک ردیف (نام/متن) — جدول‌های مجاز بسته‌اند؛ ردیف به‌روزشده برمی‌گردد ──
    if (action === "editRow") {
      const { table, id, fields } = body as { table: string; id: number; fields: Record<string, unknown> };
      const cols: Record<string, string[]> = {
        channels: ["name", "description"],
        needs: ["title", "description"],
        businesses: ["name", "text", "city", "contact", "photo"],
        channel_submissions: ["name", "description"],
        ads: ["title", "contact", "text"],
        explore_ads: ["title", "link", "banner_url", "avatar_url", "target_views", "end_at", "slot"],
        verify_ads: ["text", "link"],
      };
      if (!cols[table] || !id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      const patch: Record<string, unknown> = {};
      for (const k of cols[table]) if (fields && k in fields) patch[k] = fields[k];
      if (Object.keys(patch).length === 0) return json({ ok: false, error: "چیزی برای ویرایش نیست" }, 400);
      const rows = await restPatchReturning(table, `id=eq.${id}`, patch);
      return json({ ok: true, row: rows[0] || { id, ...patch } });
    }

    // ── حذف یک ردیف — جدول‌های مجاز بسته‌اند ──
    if (action === "deleteRow") {
      const { table, id } = body as { table: string; id: number };
      const allowed = ["channels", "needs", "businesses", "channel_submissions", "ads", "explore_ads", "verify_ads"];
      if (!allowed.includes(table) || !id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      await restDelete(table, `id=eq.${id}`);
      return json({ ok: true, id });
    }

    // ── حذف گروهی: چند ردیف با یک فراخوانی ──
    if (action === "bulkDelete") {
      const { table, ids } = body as { table: string; ids: number[] };
      const allowed = ["channels", "needs", "businesses", "channel_submissions", "ads", "explore_ads"];
      const list = Array.isArray(ids)
        ? ids.map(Number).filter((n) => Number.isFinite(n) && n > 0)
        : [];
      if (!allowed.includes(table) || list.length === 0) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      await restDelete(table, `id=in.(${list.join(",")})`);
      return json({ ok: true, ids: list });
    }

    // ── تبلیغات: سفارش تازه (ردیف ساخته‌شده برمی‌گردد) ──
    if (action === "addAd") {
      const { title, contact, text, price, days } = body as Record<string, unknown>;
      if (!title) return json({ ok: false, error: "نام آگهی‌دهنده لازم است" }, 400);
      const row = await restInsertReturning("ads", {
        title: String(title),
        contact: contact ? String(contact) : null,
        text: text ? String(text) : null,
        price: price ? Number(price) : null,
        days: days ? Number(days) : null,
        status: "pending",
      });
      return json({ ok: true, row });
    }

    // ── تبلیغات: تغییر وضعیت (فقط یک تبلیغ فعال) ──
    if (action === "setAdStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["pending", "active", "done"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      let prev: Record<string, unknown>[] = [];
      if (status === "active") {
        // جایگاه تبلیغ تکی است: تبلیغ فعال قبلی تمام‌شده می‌شود
        prev = await restPatchReturning("ads", "status=eq.active", {
          status: "done", ended_at: new Date().toISOString(),
        });
      }
      const rows = await restPatchReturning("ads", `id=eq.${id}`, { status });
      return json({ ok: true, row: rows[0] || { id, status }, prev });
    }

    // ── جایگاه ویژهٔ اکسپلور: ثبت تبلیغ تازه (نوبت) ──
    // اگر لینک با یک کانال ثبت‌شده مطابق باشد، نام و لوگو خودکار از همان‌جا پر می‌شود.
    if (action === "addExploreAd") {
      const { slot, title, link, avatar_url, banner_url, target_views, end_at } =
        body as Record<string, unknown>;
      const s = Number(slot);
      if (![1, 2, 3].includes(s)) return json({ ok: false, error: "جایگاه باید ۱ تا ۳ باشد" }, 400);
      const linkRaw = String(link || "").trim();
      // نرمال‌سازی: «eitaa.com/name» هم قبول است و به https:// تبدیل می‌شود
      const linkStr = /^https?:\/\//i.test(linkRaw) ? linkRaw : (linkRaw ? `https://${linkRaw}` : "");
      if (!/^https?:\/\//i.test(linkStr)) return json({ ok: false, error: "لینک ایتا لازم است (مثل eitaa.com/name)" }, 400);
      let t = String(title || "").trim();
      let av = avatar_url ? String(avatar_url) : null;
      const slug = linkStr.replace(/\/+$/, "").split("/").pop() || "";
      if (slug) {
        try {
          const ch = (await restSelect("channels", `select=name,avatar_url&link=ilike.%25/${slug}&limit=1`)) as Array<Record<string, unknown>>;
          const c = ch[0];
          if (c) {
            if (!t) t = String(c.name || "");
            if (!av && c.avatar_url) av = String(c.avatar_url);
          }
        } catch { /* کانال نبود؛ عنوان دستی لازم است */ }
      }
      if (!t) return json({ ok: false, error: "عنوان لازم است (یا لینک یک کانال ثبت‌شده بدهید تا خودکار پر شود)" }, 400);
      const row = await restInsertReturning("explore_ads", {
        slot: s,
        title: t,
        link: linkStr,
        avatar_url: av,
        banner_url: banner_url ? String(banner_url) : null,
        target_views: target_views ? Number(target_views) : null,
        end_at: end_at ? String(end_at) : null,
        status: "queued",
      });
      return json({ ok: true, row });
    }

    // ── جایگاه ویژهٔ اکسپلور: تغییر وضعیت دستی (فعال‌سازی/پایان/بازگشت به نوبت) ──
    if (action === "setExploreAdStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["queued", "active", "done"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      // گارد جایگاه: در هر جایگاه فقط یک تبلیغ فعال. اگر جایگاه اشغال باشد،
      // تبلیغ به‌جای فعال‌سازی به نوبت می‌رود و پیام روشن برمی‌گردد.
      if (status === "active") {
        const self = (await restSelect("explore_ads", `select=slot&limit=1&id=eq.${id}`))[0] as
          | { slot?: number }
          | undefined;
        if (!self?.slot) return json({ ok: false, error: "تبلیغ پیدا نشد" }, 404);
        const occ = (await restSelect(
          "explore_ads",
          `select=id,title&slot=eq.${self.slot}&status=eq.active&id=neq.${id}&limit=1`,
        )) as Array<Record<string, unknown>>;
        if (occ.length > 0) {
          const q = await restPatchReturning("explore_ads", `id=eq.${id}`, { status: "queued" });
          return json({
            ok: true,
            queued: true,
            message: `جایگاه ${self.slot} در حال حاضر اشغال است («${occ[0]?.title || ""}» فعال است)؛ این تبلیغ به نوبت رفت و پس از پایان تبلیغ فعلی همان جایگاه خودکار فعال می‌شود.`,
            row: q[0] || { id, status: "queued" },
          });
        }
      }
      const patch: Record<string, unknown> = { status };
      // فعال‌سازی: شمارندهٔ بازدید صفر و گزارش دورهٔ قبل پاک می‌شود تا چرخش
      // خودکار تبلیغ را بلافاصله «پایان‌یافته» نکند (بازدیدِ مانده از سقف قبلی)
      if (status === "active") {
        patch.started_at = new Date().toISOString();
        patch.views = 0;
        patch.report = null;
      }
      if (status === "done") {
        patch.report = {
          reason: "manual",
          ended_at: new Date().toISOString(),
        };
      }
      const rows = await restPatchReturning("explore_ads", `id=eq.${id}`, patch);
      return json({ ok: true, row: rows[0] || { id, status } });
    }

    // ── تبلیغ در کد تأیید مالکیت: ثبت تازه (قبلیِ فعال پایان می‌یابد) ──
    if (action === "addVerifyAd") {
      const { text, link } = body as Record<string, unknown>;
      const t = String(text || "").trim();
      if (t.length < 2 || t.length > 80) return json({ ok: false, error: "متن تبلیغ باید بین ۲ تا ۸۰ نویسه باشد" }, 400);
      let l = String(link || "").trim();
      if (l && !/^(https?:\/\/|@[A-Za-z0-9_]+$|[A-Za-z0-9_]+$)/.test(l)) {
        return json({ ok: false, error: "لینک باید آدرس https یا آیدی ایتا باشد (مثل @Arzoonee)" }, 400);
      }
      if (l && /^[A-Za-z0-9_]+$/.test(l)) l = "@" + l;
      await restPatchReturning("verify_ads", "status=eq.active", {
        status: "done", ended_at: new Date().toISOString(),
      });
      const row = await restInsertReturning("verify_ads", {
        text: t, link: l || null, status: "active",
      });
      return json({ ok: true, row });
    }

    // ── تبلیغ در کد تأیید مالکیت: فعال/پایان ──
    if (action === "setVerifyAdStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["active", "done"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      if (status === "active") {
        await restPatchReturning("verify_ads", "status=eq.active&id=neq." + id, {
          status: "done", ended_at: new Date().toISOString(),
        });
      }
      const rows = await restPatchReturning("verify_ads", `id=eq.${id}`, {
        status, ended_at: status === "done" ? new Date().toISOString() : null,
      });
      return json({ ok: true, row: rows[0] || { id, status } });
    }

    if (action === "featuredOverview") {
      const picks = await restRpc("featured_channels", {});
      const locks = await restSelect("featured_locks", "select=*&order=slot.asc");
      const queue = await restSelect("featured_queue", "select=*&order=start_at.asc");
      return json({ ok: true, picks, locks, queue });
    }

    if (action === "lockFeatured") {
      const { slot, channel_id, unlock_at } = body as { slot: number; channel_id: number; unlock_at?: string | null };
      if (!slot || slot < 1 || slot > 5 || !channel_id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      await restUpsert("featured_locks", {
        slot,
        channel_id,
        lock_type: unlock_at ? "timed" : "manual",
        unlock_at: unlock_at || null,
      });
      return json({ ok: true });
    }

    if (action === "unlockFeatured") {
      const { slot } = body as { slot: number };
      if (!slot || slot < 1 || slot > 5) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      await restDelete("featured_locks", `slot=eq.${slot}`);
      return json({ ok: true });
    }

    if (action === "queueFeatured") {
      const { slot, channel_id, start_at, end_at, mode } = body as {
        slot: number; channel_id: number; start_at: string; end_at: string; mode?: string;
      };
      if (!slot || slot < 1 || slot > 5 || !channel_id || !start_at || !end_at) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      if (new Date(end_at) <= new Date(start_at)) return json({ ok: false, error: "پایان باید بعد از شروع باشد" }, 400);
      const row = await restInsertReturning("featured_queue", {
        slot, channel_id, start_at, end_at, mode: mode === "replace" ? "replace" : "temp",
      });
      return json({ ok: true, row });
    }

    if (action === "queueCancelFeatured") {
      const { id } = body as { id: number };
      if (!id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      await restPatchReturning("featured_queue", `id=eq.${id}&status=in.(waiting,active)`, { status: "cancelled" });
      return json({ ok: true });
    }

    return json({ ok: false, error: "به نقطهٔ غیرقابل‌دسترس رسید" }, 500);
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message || e) }, 500);
  }
});

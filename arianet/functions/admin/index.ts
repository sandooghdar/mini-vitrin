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
  "load",                 // همهٔ فهرست‌ها در یک فراخوانی
  "setSubmissionStatus",  // تأیید/رد/بستن ثبت کانال/گروه/کسب‌وکار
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
  "syncBusinessRows",     // ساخت ردیف businesses برای ثبت‌های تأییدشدهٔ جاافتاده
  "editRow",              // ویرایش نام/متن یک ردیف از هر جدول
  "deleteRow",            // حذف ردیف از هر جدول (همهٔ تب‌ها)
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

  try {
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
        });
      } catch {
        const q = "select=*&order=id.desc&limit=100";
        const [submissions, channels, needs, businesses, ads] = await Promise.all([
          restSelect("channel_submissions", q),
          restSelect("channels", q),
          restSelect("needs", q),
          restSelect("businesses", q),
          restSelect("ads", "select=*&order=id.desc&limit=50"),
        ]);
        return json({ submissions, channels, needs, businesses, ads });
      }
    }

    // ── تغییر وضعیت ثبت (تأیید/رد/بستن) ──
    if (action === "setSubmissionStatus") {
      const { id, status, note } = body as { id: number; status: string; note?: string };
      if (!id || !["approved", "rejected", "closed"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      const subs = await restSelect("channel_submissions", `select=*&id=eq.${id}&limit=1`);
      const sub = subs[0] as Record<string, unknown> | undefined;
      await restPatch("channel_submissions", `id=eq.${id}`, {
        status,
        review_note: note ?? null,
        reviewed_at: new Date().toISOString(),
      });
      // تأیید ثبت → ساخت ردیف نهایی. این گام‌ها «بعد از» ذخیرهٔ وضعیت‌اند:
      // هر خطایی این‌جا تأیید را ناموفق نشان نمی‌دهد (وضعیت قبلاً ذخیره شده).
      if (status === "approved" && sub) {
        try {
          const link = String(sub.link || "");
          if (sub.kind === "business") {
            // کسب‌وکار فقط در جدول businesses می‌رود (نه channels)
            const bdup = await restSelect("businesses", `select=id&link=eq.${encodeURIComponent(link)}&limit=1`);
            if (bdup.length === 0) {
              await restInsert("businesses", {
                name: sub.name,
                text: sub.description || "",
                icon: "store",
                link: sub.link,
                category: sub.category || null,
                status: "approved",
              });
            }
          } else {
            // کانال/گروه → جدول channels (بدون تکرار لینک)
            const dup = await restSelect("channels", `select=id&link=eq.${encodeURIComponent(link)}&limit=1`);
            if (dup.length === 0) {
              await restInsert("channels", {
                name: sub.name,
                kind: sub.kind || "channel",
                category: sub.category || "local",
                link: sub.link,
                description: sub.description,
                avatar_char: String(sub.name || "ک").slice(0, 1),
                status: "approved",
              });
            }
          }
        } catch (e) {
          console.error("post-approve step failed:", String((e as Error)?.message || e));
        }
      }
      return json({ ok: true });
    }

    // ── پنهان/نمایش کانال ──
    if (action === "setChannelStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["approved", "hidden"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      await restPatch("channels", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    // ── فعال/پنهان کسب‌وکار ──
    if (action === "setBusinessStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["approved", "hidden"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      await restPatch("businesses", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    // ── تغییر وضعیت نیاز ──
    if (action === "setNeedStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["open", "closed", "rejected"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      await restPatch("needs", `id=eq.${id}`, { status });
      return json({ ok: true });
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
            status: "approved",
          });
          created++;
        }
      }
      return json({ ok: true, created });
    }

    // ── ویرایش یک ردیف (نام/متن) — جدول‌های مجاز بسته‌اند ──
    if (action === "editRow") {
      const { table, id, fields } = body as { table: string; id: number; fields: Record<string, unknown> };
      const cols: Record<string, string[]> = {
        channels: ["name", "description"],
        needs: ["title", "description"],
        businesses: ["name", "text"],
        channel_submissions: ["name", "description"],
        ads: ["title", "contact", "text"],
      };
      if (!cols[table] || !id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      const patch: Record<string, unknown> = {};
      for (const k of cols[table]) if (fields && k in fields) patch[k] = fields[k];
      if (Object.keys(patch).length === 0) return json({ ok: false, error: "چیزی برای ویرایش نیست" }, 400);
      await restPatch(table, `id=eq.${id}`, patch);
      return json({ ok: true });
    }

    // ── حذف یک ردیف — جدول‌های مجاز بسته‌اند ──
    if (action === "deleteRow") {
      const { table, id } = body as { table: string; id: number };
      const allowed = ["channels", "needs", "businesses", "channel_submissions", "ads"];
      if (!allowed.includes(table) || !id) return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      await restDelete(table, `id=eq.${id}`);
      return json({ ok: true });
    }

    // ── تبلیغات: سفارش تازه ──
    if (action === "addAd") {
      const { title, contact, text, price, days } = body as Record<string, unknown>;
      if (!title) return json({ ok: false, error: "نام آگهی‌دهنده لازم است" }, 400);
      await restInsert("ads", {
        title: String(title),
        contact: contact ? String(contact) : null,
        text: text ? String(text) : null,
        price: price ? Number(price) : null,
        days: days ? Number(days) : null,
        status: "pending",
      });
      return json({ ok: true });
    }

    // ── تبلیغات: تغییر وضعیت (فقط یک تبلیغ فعال) ──
    if (action === "setAdStatus") {
      const { id, status } = body as { id: number; status: string };
      if (!id || !["pending", "active", "done"].includes(status)) {
        return json({ ok: false, error: "پارامتر نامعتبر" }, 400);
      }
      if (status === "active") {
        // جایگاه تبلیغ تکی است: تبلیغ فعال قبلی تمام‌شده می‌شود
        await restPatch("ads", "status=eq.active", { status: "done", ended_at: new Date().toISOString() });
      }
      await restPatch("ads", `id=eq.${id}`, { status });
      return json({ ok: true });
    }

    return json({ ok: false, error: "به نقطهٔ غیرقابل‌دسترس رسید" }, 500);
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message || e) }, 500);
  }
});

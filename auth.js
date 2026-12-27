// ویترین مینی — لایهٔ احراز هویت (ورود با ایتا، بدون شماره و بدون پیامک)
(function () {
  'use strict';
  const CFG = window.MINI_CONFIG;
  const LS_KEY = 'vmini_session';

  function current() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      return (s && s.token && s.user && s.user.id) ? s : null;
    } catch (e) { return null; }
  }

  function setSession(s) {
    if (s) localStorage.setItem(LS_KEY, JSON.stringify(s));
    else localStorage.removeItem(LS_KEY);
  }

  async function call(action, payload) {
    const res = await fetch(CFG.AUTH_FUNCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + CFG.ANON_KEY },
      body: JSON.stringify(Object.assign({ action }, payload || {})),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.message || ('خطا ' + res.status)); err.code = data.code; throw err; }
    return data;
  }

  // initData از پل برنامک ایتا: window.Eitaa.WebApp.initData
  function eitaaInitData() {
    try { return (window.Eitaa && window.Eitaa.WebApp && window.Eitaa.WebApp.initData) || ''; } catch (e) { return ''; }
  }
  function inEitaa() { return !!eitaaInitData(); }

  // هویت فعلی ایتا از initData (بررسی اکانت فعال؛ تأیید امضا سمت تابع است)
  function eitaaUser() {
    try {
      const d = eitaaInitData();
      if (!d) return null;
      const u = new URLSearchParams(d).get('user');
      return u ? JSON.parse(u) : null;
    } catch (e) { return null; }
  }

  // هم‌گام‌سازی نشست با اکانت فعال ایتا: کاربر ممکن است داخل برنامک بین چند
  // اکانت جابه‌جا شود؛ نشست ذخیره‌شدهی اکانت قبلی نباید در پروفایل بماند.
  async function syncEitaaSession() {
    const eu = eitaaUser();
    if (!eu || !eu.id) return current();
    const s = current();
    const sid = s ? String(s.user.eitaa_user_id || s.user.id) : null;
    if (sid === String(eu.id)) return s;
    setSession(null); // اکانت عوض شده: نشست قدیمی باطل می‌شود
    try { await loginWithInitData(eitaaInitData()); } catch (e) { /* ورود خودکار ناموفق */ }
    return current();
  }

  async function loginWithInitData(initData) {
    const r = await call('eitaa_initdata_login', { init_data: String(initData || '') });
    setSession({ token: r.token, user: r.user });
    requestWriteAccess();
    return r.user;
  }

  // تیک اجازهٔ ارسال پیام: پاپ‌آپ بومی ایتا (JsSDK)؛ فقط داخل برنامک کار می‌کند
  // و فقط یک بار پرسیده می‌شود؛ بعد از رضایت کاربر دیگر تکرار نمی‌شود
  function requestWriteAccess() {
    try {
      const W = window.Eitaa && window.Eitaa.WebApp;
      if (!W || typeof W.requestWriteAccess !== 'function') return;
      let granted = null;
      try { granted = localStorage.getItem('vmini_msg_access'); } catch (e) {}
      if (granted === '1') return;
      W.requestWriteAccess(function (ok) {
        try { if (ok) localStorage.setItem('vmini_msg_access', '1'); } catch (e) {}
      });
    } catch (e) {}
  }

  async function me() {
    const s = current();
    if (!s) return null;
    try {
      // RPC امن و رایگان (صفر اینوکیشن)؛ تابع فقط اگر RPC نبود
      const u = await fetch(`${CFG.API_URL}/rpc/session_me`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ p_token: s.token }),
      });
      if (u.ok) return await u.json();
      const r = await call('me', { token: s.token });
      return r.user;
    } catch (e) {
      if (e.code === 'bad_session') setSession(null);
      return null;
    }
  }

  async function logout() {
    const s = current();
    if (s) {
      // اول RPC رایگان؛ اگر نشد تابع (سازگاری)
      try {
        const r = await fetch(`${CFG.API_URL}/rpc/session_logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_token: s.token }),
        });
        if (!r.ok) throw new Error('rpc');
      } catch (e) { try { await call('logout', { token: s.token }); } catch (e2) {} }
    }
    setSession(null);
  }

  window.VMiniAuth = { current, loginWithInitData, me, logout, call, eitaaInitData, eitaaUser, inEitaa, syncEitaaSession, requestWriteAccess };
})();

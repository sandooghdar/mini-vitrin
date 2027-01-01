// مینی ویترین — منطق مشترک (نسخهٔ ۰.۲ — متصل به بک‌اند اختصاصی آریانت)
// اصول: سبک، فارسی، راست‌چین، موبایل‌محور؛ خواندن‌های عمومی فقط REST مستقیم
// (رایگان) و هیچ فراخوانی خودکارِ تکراری — مصرف سهمیهٔ Function صفر است.
(function () {
  'use strict';
  const CFG = window.MINI_CONFIG;

  // ── ابزارهای کوچک ──
  const $ = (sel) => document.querySelector(sel);
  const faDigits = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ── آیکون‌های مینیمال فلت (خطی، هم‌رنگ متن) ──
  const ICONS = {
    shopping:      '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/></svg>',
    service:       '<svg viewBox="0 0 24 24"><path d="M14.5 6.5a4 4 0 0 0-5.6 4.9L3.5 16.8a2 2 0 1 0 2.8 2.8l5.4-5.4a4 4 0 0 0 4.9-5.6l-2.8 2.8-2.5-2.5 3.2-2.4Z"/></svg>',
    education:     '<svg viewBox="0 0 24 24"><path d="M4 19.5V5a2 2 0 0 1 2-2h13.5v15H6a2 2 0 0 0-2 2Zm0 0a2 2 0 0 0 2 2h13.5"/><path d="M9 7.5h6"/></svg>',
    entertainment: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 9 18-3M9.5 5l3 4M15.5 5l3 4"/></svg>',
    news:          '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H5.5A1.5 1.5 0 0 1 4 17.5V5Z"/><path d="M17 9h3v8.5a1.5 1.5 0 0 1-3 0"/><path d="M7 8.5h7M7 11.5h7M7 14.5h4.5"/></svg>',
    local:         '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.4-6.5-10a6.5 6.5 0 0 1 13 0c0 4.6-6.5 10-6.5 10Z"/><circle cx="12" cy="10.5" r="2.3"/></svg>',
    store:         '<svg viewBox="0 0 24 24"><path d="M4 9.5 5.5 4h13L20 9.5M4 9.5v9.5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9.5M4 9.5h16M9.5 20v-5h5v5"/></svg>',
    pin:           '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.4-6.5-10a6.5 6.5 0 0 1 13 0c0 4.6-6.5 10-6.5 10Z"/><circle cx="12" cy="10.5" r="2.3"/></svg>',
    clock:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    eye:           '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    heart:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5C7 16.5 3 13.3 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 4-4 7.2-9 11.2Z"/></svg>',
    bookmark:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v17l-6-4.5L6 21V4Z"/></svg>',
    star:          '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.3l6.5-.9z"/></svg>',
    chat:          '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    check:         '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.5"/></svg>',
    user:          '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/></svg>',
    heart:         '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    share:         '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="5.5" r="2.4"/><circle cx="17.5" cy="18.5" r="2.4"/><path d="m8.2 10.8 7.1-4.2M8.2 13.2l7.1 4.2"/></svg>',
    bookmark:      '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4-6.5 4V4.5a1 1 0 0 1 1-1Z"/></svg>',
    star:          '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6z"/></svg>',
    trash:         '<svg viewBox="0 0 24 24"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>',
  };
  const icon = (name) => ICONS[name] || ICONS.store;

  function when(iso) {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'همین حالا';
    if (m < 60) return faDigits(m) + ' دقیقه پیش';
    const h = Math.floor(m / 60);
    if (h < 24) return faDigits(h) + ' ساعت پیش';
    return faDigits(Math.floor(h / 24)) + ' روز پیش';
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ── REST مستقیم (خواندن عمومی — رایگان، بدون Function) ──
  const HEADERS = { apikey: CFG.ANON_KEY, Authorization: 'Bearer ' + CFG.ANON_KEY };
  async function rest(query) {
    const res = await fetch(`${CFG.API_URL}/${query}`, { headers: HEADERS });
    if (!res.ok) throw new Error('REST ' + res.status);
    return res.json();
  }
  // POST به REST (برای RPCها — صفر invocation تابع)
  async function restPost(path, body) {
    const res = await fetch(`${CFG.API_URL}/${path}`, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw new Error('REST ' + res.status);
    return res.json();
  }

  // ── وضعیت مدیر (کش در هر نشست) — همهٔ دسترسی‌های مدیر برنامک از این می‌پرسند ──
  let vminiAdmin = null;
  async function adminState() {
    if (vminiAdmin !== null) return vminiAdmin;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    if (!s) return (vminiAdmin = false);
    try { vminiAdmin = !!(await restPost('rpc/am_i_admin', { p_token: s.token })); } catch (e) { vminiAdmin = false; }
    return vminiAdmin;
  }
  // حذف با دومپ تأیید: تپ اول «مطمئنی؟»، تپ دوم فراخوانی RPC امن
  async function adminTwoTapDelete(btn, rpc, idArg, okMsg) {
    if (!btn.dataset.label) btn.dataset.label = (btn.querySelector('span') || {}).textContent || '';
    if (btn.dataset.confirm !== '1') {
      btn.dataset.confirm = '1';
      btn.classList.add('arm');
      const lbl = btn.querySelector('span');
      if (lbl) lbl.textContent = 'مطمئنی؟';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirm === '1') {
          btn.dataset.confirm = '';
          btn.classList.remove('arm');
          if (lbl) lbl.textContent = btn.dataset.label;
        }
      }, 4000);
      return;
    }
    btn.disabled = true;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    if (!s) { toast('اول وارد شو'); btn.disabled = false; return; }
    try {
      const ok = await restPost(rpc, { ...idArg, p_token: s.token });
      if (ok) { toast(okMsg || 'حذف شد'); return true; }
      toast('دسترسی نداری');
    } catch (e) { toast('عملیات ناموفق بود'); }
    btn.disabled = false;
    return false;
  }

  // ── بازدیدکننده و رأی — عیناً الگوی ویترینم (data.js) ──
  // شناسهٔ رأی‌دهنده: کاربر واردشده → شناسهٔ حسابش (پایدار)؛ وگرنه شناسهٔ مرورگر.
  function browserId() {
    let v = null;
    try { v = localStorage.getItem('wv_uid'); } catch (e) {}
    if (!v) {
      v = 'u_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      try { localStorage.setItem('wv_uid', v); } catch (e) {}
    }
    return v;
  }
  function visitorId() {
    try {
      const s = window.VMiniAuth.current();
      if (s && s.user && s.user.id) return 'a' + s.user.id;
    } catch (e) {}
    return browserId();
  }
  const MY_VOTES_KEY = 'mv_votes';
  function loadMyVotes() {
    try { return JSON.parse(localStorage.getItem(MY_VOTES_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveMyVotes(list) {
    try { localStorage.setItem(MY_VOTES_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hasVoted(id) {
    return loadMyVotes().some((v) => String(v.channel_id) === String(id));
  }
  function remainingVotes() {
    return Math.max(0, 3 - loadMyVotes().filter((v) => v.date === todayKey()).length);
  }
  // تنها مسیر ثبت رأی: تابع اتمیک cast_vote در دیتابیس (سقف ۳ در روز +
  // یک رأی برای هر کانال در کل زمان + قفل تراکنشی). آرگومان‌ها رشته می‌روند
  // (درس ویترینم: عدد JSON با bigint تطبیق نمی‌کرد و 42883 می‌داد).
  async function castVote(channelId) {
    if (hasVoted(channelId)) return { ok: false, reason: 'already' };
    if (remainingVotes() <= 0) return { ok: false, reason: 'no-votes' };
    const visitor = visitorId();
    try {
      const res = await fetch(`${CFG.API_URL}/rpc/cast_vote`, {
        method: 'POST',
        headers: { ...HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_channel_id: String(channelId), p_visitor: visitor }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(text || ('HTTP ' + res.status));
      let data = null;
      try { data = JSON.parse(text); } catch (e) {}
      const newCount = Array.isArray(data)
        ? Number((data[0] && (data[0].cast_vote != null ? data[0].cast_vote : (data[0].votes != null ? data[0].votes : data[0]))) || 0)
        : Number(data);
      const mine = loadMyVotes();
      mine.push({ channel_id: Number(channelId), date: todayKey() });
      saveMyVotes(mine);
      if (state.channels) {
        const ch = state.channels.find((c) => String(c.id) === String(channelId));
        if (ch) ch.votes = Number.isFinite(newCount) ? newCount : (Number(ch.votes) || 0) + 1;
      }
      return { ok: true };
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (msg.includes('vtr_daily_limit')) return { ok: false, reason: 'no-votes' };
      if (msg.includes('vtr_already')) return { ok: false, reason: 'already' };
      console.warn('cast_vote خطا داد:', msg);
      return { ok: false, reason: 'error', msg: msg.slice(0, 160) };
    }
  }
  // بازکردن لینک ایتا: در برنامک (WebView) پنجرهٔ انتخاب اپ/مرورگر می‌آید؛
  // در مرورگر همان‌تب باز می‌شود که دکمهٔ برگشت مستقیم برمی‌گرداند (رفع قفل‌شدن).
  function openExternal(link) {
    const W = window.Eitaa && window.Eitaa.WebApp;
    if (W && typeof W.openEitaaLink === 'function') {
      try { W.openEitaaLink(link); return; } catch (err) { /* پایین */ }
    }
    if (/;\s*wv\)/.test(navigator.userAgent || '')) window.open(link, '_blank', 'noopener');
    else location.href = link;
  }
  // ثبت کلیک یکتا (الگوی go.html ویترینم) — بی‌صدا، با keepalive
  function recordClick(channelId) {
    try {
      fetch(`${CFG.API_URL}/clicks`, {
        method: 'POST',
        keepalive: true,
        headers: { ...HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify([{ channel_id: Number(channelId), visitor: visitorId() }]),
      });
    } catch (e) { /* بی‌صدا */ }
  }
  function updateVotePill() {
    const el = $('#votePill');
    if (!el) return;
    const left = remainingVotes();
    el.innerHTML = icon('heart') + ' رأی امروز: ' + faDigits(left);
    el.classList.toggle('empty', left <= 0);
  }

  // ── مسیریاب ساده با hash (دکمهٔ برگشت ایتا کار می‌کند) ──
  const VIEWS = ['home', 'cats', 'register', 'needs', 'account', 'channel', 'need', 'biz', 'explore', 'terms'];
  function currentView() {
    const v = (location.hash || '#home').slice(1).split('/')[0];
    return VIEWS.includes(v) ? v : 'home';
  }
  function currentChannelId() {
    const parts = (location.hash || '').slice(1).split('/');
    return parts[0] === 'channel' && parts[1] ? parts[1] : null;
  }
  function currentNeedId() {
    const parts = (location.hash || '').slice(1).split('/');
    return parts[0] === 'need' && parts[1] ? parts[1] : null;
  }
  function currentBizId() {
    const parts = (location.hash || '').slice(1).split('/');
    return parts[0] === 'biz' && parts[1] ? parts[1] : null;
  }
  function navigate(v) {
    // همیشه هش را می‌گذاریم؛ اگر هش همان بود رندر مستقیم. نسخهٔ قبل وقتی
    // از داخل همان نما کلیک می‌شد (مثلاً کارت کسب‌وکار در تب کسب‌وکار) هش
    // عوض نمی‌شد و نمای بازشده هرگز باز نمی‌گشت — باگ گزارش کاربر ۰.۳۱.
    if (location.hash === '#' + v) { render(); return; }
    location.hash = v;
  }
  window.addEventListener('hashchange', render);

  function setActiveNav(v) {
    document.querySelectorAll('.nav-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.view === v);
    });
  }

  // ── ذخیرهٔ کارت (بوکمارک) و اشتراک‌گذاری — خواستهٔ کاربر نسخهٔ ۰.۳۰ ──
  // دکمه‌ها فقط داخل نمای بازشدهٔ کارت دیده می‌شوند (نه روی کارت داشبورد)؛
  // ذخیره‌شده‌ها در پروفایل (تب «من» → «ذخیره‌شده‌های من») فهرست می‌شوند.
  const state = { channels: null, needs: null, slides: null, businesses: null, cat: null, q: '', clicks: null, needCat: null, needQ: '', answerCounts: null, adText: null, bookmarks: null };

  async function loadBookmarks(force) {
    if (state.bookmarks && !force) return state.bookmarks;
    try {
      state.bookmarks = await rest(
        `bookmarks?select=id,entity_type,entity_id,entity_title,created_at&visitor=eq.${encodeURIComponent(visitorId())}&order=id.desc&limit=100`
      );
    } catch (e) { state.bookmarks = state.bookmarks || []; }
    return state.bookmarks;
  }
  function isBookmarked(type, id) {
    return (state.bookmarks || []).some((b) => b.entity_type === type && String(b.entity_id) === String(id));
  }
  // برگشت true = الان ذخیره شد، false = برداشته شد (۴۰۹ یعنی قبلاً ذخیره بوده)
  async function toggleBookmark(type, id, title) {
    const v = visitorId();
    if (isBookmarked(type, id)) {
      const res = await fetch(
        `${CFG.API_URL}/bookmarks?visitor=eq.${encodeURIComponent(v)}&entity_type=eq.${type}&entity_id=eq.${encodeURIComponent(id)}`,
        { method: 'DELETE', headers: { ...HEADERS, 'x-visitor': v } }
      );
      if (!res.ok && res.status !== 404) throw new Error('HTTP ' + res.status);
      state.bookmarks = (state.bookmarks || []).filter((b) => !(b.entity_type === type && String(b.entity_id) === String(id)));
      return false;
    }
    const res = await fetch(`${CFG.API_URL}/bookmarks`, {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify([{ visitor: v, entity_type: type, entity_id: Number(id), entity_title: title || null }]),
    });
    if (!res.ok && res.status !== 201 && res.status !== 409) throw new Error('HTTP ' + res.status);
    state.bookmarks = state.bookmarks || [];
    if (!isBookmarked(type, id)) {
      state.bookmarks.unshift({ visitor: v, entity_type: type, entity_id: Number(id), entity_title: title || null, created_at: new Date().toISOString() });
    }
    return true;
  }
  // دکمهٔ ذخیره داخل نمای بازشدهٔ کارت (پاسپورت کانال، جزئیات نیاز، جزئیات کسب‌وکار)
  function bookmarkBtn(type, id, title) {
    const saved = isBookmarked(type, id);
    return `<button class="act-btn bm-btn ${saved ? 'saved' : ''}" data-type="${type}" data-id="${id}" data-title="${esc(title || '')}" title="${saved ? 'حذف از ذخیره‌شده‌ها' : 'ذخیره'}">${icon('bookmark')}<span>${saved ? 'ذخیره شد' : 'ذخیره'}</span></button>`;
  }
  // دکمهٔ اشتراک‌گذاری: لینک عمومی کارت را می‌فرستد (یا کپی می‌کند)
  async function shareCard(hashPath, name) {
    const url = location.origin + location.pathname + '#' + hashPath;
    const text = `${name} در مینی ویترین`;
    if (navigator.share) {
      try { await navigator.share({ title: 'مینی ویترین', text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    // برنامک (WebView) شیت اشتراک بومی ندارد؛ شیت داخل صفحه با گزینه‌ها
    openShareSheet(text, url);
  }
  function openShareSheet(text, url) {
    const old = document.querySelector('.share-sheet');
    if (old) old.remove();
    const sheet = document.createElement('div');
    sheet.className = 'share-sheet';
    sheet.innerHTML = `
      <div class="share-sheet__back"></div>
      <div class="share-sheet__panel">
        <div class="share-sheet__title">اشتراک‌گذاری</div>
        <button class="share-sheet__opt" data-s="copy">${icon('share')} کپی لینک</button>
        <a class="share-sheet__opt" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}">ارسال در تلگرام</a>
        <a class="share-sheet__opt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text + ' — ' + url)}">ارسال در واتس‌اپ</a>
        <button class="share-sheet__opt share-sheet__close" data-s="close">بستن</button>
      </div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-s]');
      if (!act) return;
      if (act.dataset.s === 'copy') {
        try { await navigator.clipboard.writeText(text + ' — ' + url); toast('لینک کپی شد'); } catch (err) { toast('کپی ممکن نشد'); }
      }
      sheet.remove();
    });
  }
  function shareBtn(hashPath, name) {
    return `<button class="act-btn share-btn" data-path="${esc(hashPath)}" data-name="${esc(name || '')}" title="اشتراک‌گذاری">${icon('share')}<span>اشتراک‌گذاری</span></button>`;
  }

  // ── REST مستقیم (خواندن عمومی — رایگان، بدون Function) ──
  // کلیک یکتا (الگوی ویترینم): از تابع channel_click_stats در دیتابیس
  async function loadClickStats() {
    if (state.clicks) return state.clicks;
    try {
      const rows = await rest('rpc/channel_click_stats');
      state.clicks = {};
      (rows || []).forEach((r) => { state.clicks[String(r.channel_id)] = Number(r.unique_clicks) || 0; });
    } catch (e) { state.clicks = {}; }
    return state.clicks;
  }

  // نشان پاسخ‌دهی: پاسخ‌های ۱۴ روز گذشتهٔ هر کانال (RPC رایگان، یک بار در نشست)
  async function loadRespStats() {
    if (state.respStats) return state.respStats;
    try {
      const rows = await rest('rpc/channel_response_stats');
      const map = {};
      (rows || []).forEach((r) => { map[String(r.channel_id)] = Number(r.answers_14d) || 0; });
      state.respStats = map;
    } catch (e) { state.respStats = {}; }
    return state.respStats;
  }

  // شمار کلیک یکتای یک کانال (از state.clicks که loadClickStats پر می‌کند)
  function clickCount(id) {
    return (state.clicks || {})[String(id)] || 0;
  }

  async function loadChannels() {
    if (state.channels) return state.channels;
    state.channels = await rest(
      'channels?select=id,name,kind,category,link,description,avatar_char,avatar_url,eitaa_verified,member_count,member_count_prev,votes,views_avg,last_post_at,created_at' +
      '&status=eq.approved&order=votes.desc&limit=60'
    );
    loadClickStats();
    computeScores(state.channels);
    return state.channels;
  }

  // امتیاز ویترینم ۰ تا ۱۰۰ — عین فرمول channel.html ویترینم:
  // ۴۰ رأی (نسبی) + ۳۰ کلیک یکتا (نسبی) + ۲۰ تازگی آخرین پست + ۱۰ تأیید
  function computeScores(channels) {
    const maxVotes = Math.max(1, ...channels.map((c) => Number(c.votes || 0)));
    const maxClicks = Math.max(1, ...channels.map((c) => clickCount(c.id)));
    const now = Date.now();
    for (const c of channels) {
      const votesPart = 40 * (Number(c.votes || 0) / maxVotes);
      const clicksPart = 30 * (clickCount(c.id) / maxClicks);
      let freshPart = 0;
      if (c.last_post_at) {
        const days = (now - new Date(c.last_post_at).getTime()) / 86400000;
        freshPart = Math.max(0, Math.min(20, 20 * (1 - days / 30)));
      }
      const verifiedPart = c.status === 'approved' ? 10 : 0;
      c.score = Math.round(votesPart + clicksPart + freshPart + verifiedPart);
    }
    return channels;
  }
  async function loadNeeds() {
    if (state.needs) return state.needs;
    state.needs = await rest(
      'needs?select=id,title,description,category,location,created_at,creator_user_id' +
      '&status=eq.open&order=created_at.desc&limit=30'
    );
    await loadAnswerCounts();
    return state.needs;
  }
  // شمارندهٔ پاسخ هر نیاز (مثل ویترینم: «N پاسخ» روی کارت)
  async function loadAnswerCounts() {
    try {
      const rows = await rest('need_answers?select=need_id&limit=1000');
      const m = {};
      (rows || []).forEach((r) => { m[r.need_id] = (m[r.need_id] || 0) + 1; });
      state.answerCounts = m;
    } catch (e) { state.answerCounts = state.answerCounts || {}; }
  }
  // اسلایدها و کسب‌وکارها از دیتابیس؛ در خطا یا خالی‌بودن، پشتیبان ثابت config.js
  async function loadSlides() {
    if (state.slides) return state.slides;
    try {
      const rows = await rest('slides?select=title,text,color,kind&active=eq.true&order=sort.asc&limit=10');
      if (rows.length) { state.slides = rows; return state.slides; }
    } catch (e) { /* پشتیبان */ }
    state.slides = CFG.SLIDES;
    return state.slides;
  }
  async function loadBusinesses() {
    if (state.businesses) return state.businesses;
    try {
      const rows = await rest('businesses?select=id,name,text,icon,link,category,city,contact,photo,created_at&status=eq.approved&order=id.desc&limit=50');
      if (rows.length) { state.businesses = rows; return state.businesses; }
    } catch (e) { /* پشتیبان */ }
    state.businesses = CFG.BUSINESSES;
    return state.businesses;
  }

  // ── رندر بخش‌ها ──
  function renderSlides() {
    $('#slides').innerHTML = (state.slides || CFG.SLIDES).map((s) => `
      <div class="slide" style="background:${esc(s.color || '#0F766E')}">
        <div class="slide-title">${esc(s.title)}</div>
        <div class="slide-text">${esc(s.text)}</div>
      </div>`).join('');
  }

  // وضعیت نبض زنده مثل ویترینم: پرمخاطب / فعال / راکد / نبض نامشخص
  // گروه‌ها هم عین کانال‌ها چیپ نبض می‌گیرند (خواستهٔ کاربر) — دادهٔ پست
  // از نبض می‌آید؛ اگر هنوز لینک عمومی گروه ثبت نشده باشد «نبض نامشخص» است
  function getPulse(c) {
    // پست گروه‌های بدون نام کاربری در وب ایتا عمومی نیست؛ نبض گروه = روند اعضا
    if (c.kind === 'group' && !c.last_post_at) {
      const prev = c.member_count_prev;
      const now = Number(c.member_count) || 0;
      if (!prev || !now) return { text: 'نبض نامشخص', cls: 'pulse-unknown' };
      if (now > Number(prev)) return { text: 'فعال', cls: 'pulse-active' };
      if (now === Number(prev)) return { text: 'ثابت', cls: 'pulse-unknown' };
      return { text: 'کاهش اعضا', cls: 'pulse-stagnant' };
    }
    const hasData = c.last_post_at || Number(c.views_avg || 0) > 0;
    if (!hasData) {
      return { text: 'نبض نامشخص', cls: 'pulse-unknown' };
    }
    const last = c.last_post_at ? new Date(c.last_post_at) : null;
    const days = last ? (Date.now() - last.getTime()) / 86400000 : 999;
    if (days > 7) return { text: 'راکد', cls: 'pulse-stagnant' };
    const m = Number(c.member_count || 0);
    const v = Number(c.views_avg || 0);
    if (v > 0 && ((m > 0 && v >= m * 0.3) || v >= 500)) return { text: 'پرمخاطب', cls: 'pulse-hot' };
    return { text: 'فعال', cls: 'pulse-active' };
  }

  // «آخرین فعالیت: ۳ ساعت پیش» به فارسی
  function lastActivityLabel(iso) {
    if (!iso) return '';
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return '';
    const min = Math.max(1, Math.round((Date.now() - t) / 60000));
    let s;
    if (min < 60) s = faDigits(min) + ' دقیقه پیش';
    else if (min < 1440) s = faDigits(Math.round(min / 60)) + ' ساعت پیش';
    else if (min < 43200) s = faDigits(Math.round(min / 1440)) + ' روز پیش';
    else s = faDigits(Math.round(min / 43200)) + ' ماه پیش';
    return 'آخرین فعالیت: ' + s;
  }

  function channelCard(c) {
    const cat = CFG.CATEGORIES[c.category] || { label: 'سایر', color: '#6B7280', icon: 'store' };
    const kindLabel = { channel: 'کانال', group: 'گروه', business: 'کسب‌وکار', product: 'محصول' }[c.kind] || '';
    const members = Number(c.member_count || 0);
    const votes = Number(c.votes || 0);
    // «مشاهده» = کلیک یکتا (الگوی ویترینم: شمارندهٔ کلیک روی دکمهٔ مشاهده)
    const views = clickCount(c.id);
    const pulse = getPulse(c);
    const pulseBadge = `<span class="pulse-badge ${pulse.cls}">${pulse.text}</span>`;
    const resp = (state.respStats || {})[String(c.id)] || 0;
    const respBadge = resp >= 3
      ? `<span class="resp-badge" title="${faDigits(resp)} پاسخ به نیازها در دو هفتهٔ گذشته">${icon('check')} پاسخ‌دهی فعال</span>`
      : '';
    const vtick = c.eitaa_verified
      ? `<span class="vtick" title="تأییدشده توسط ایتا">${icon('check')}</span>` : '';
    // لوگوی واقعی اگر نبض ثبت کرده باشد؛ وگرنه حرف اول (مثل ویترینم)
    const avatar = (c.avatar_url || '').trim()
      ? `<img src="${esc(c.avatar_url)}" alt="${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.parentNode.textContent='${esc(c.avatar_char || (c.name || 'ک').slice(0, 1))}'">`
      : esc(c.avatar_char || (c.name || 'ک').slice(0, 1));
    const activity = lastActivityLabel(c.last_post_at);
    const voted = hasVoted(c.id);
    return `
      <div class="ch-card" data-cat="${esc(c.category || '')}" data-id="${c.id}">
        <div class="ch-avatar" style="background:${cat.color}">${avatar}</div>
        <div class="ch-body">
          <div class="ch-name-row">
            <span class="ch-name">${esc(c.name)}</span>${vtick}${pulseBadge}${respBadge}
            ${kindLabel ? `<span class="muted ch-kind">· ${kindLabel}</span>` : ''}
          </div>
          ${(c.description || '').trim() ? `<div class="ch-desc">${esc(c.description.trim().slice(0, 110))}</div>` : ''}
          <div class="ch-meta">
            <span class="chip" style="background:${cat.color}1a;color:${cat.color}">${icon(cat.icon)} ${cat.label}</span>
            ${members ? `<span class="muted">${faDigits(members)} عضو</span>` : ''}
            ${activity ? `<span class="muted ch-activity">${activity}</span>` : ''}
          </div>
          <div class="ch-foot">
            <span class="btn--vote ${voted ? 'voted' : ''}" data-id="${c.id}" data-count="${votes}" title="رأی با قلب">${icon('heart')} <span class="count">${faDigits(votes)}</span></span>
            <span class="ch-view" data-id="${c.id}" data-link="${esc(c.link)}" title="ورود به کانال در ایتا">مشاهده کانال${views ? ' ' + faDigits(views) : ''}</span>
          </div>
        </div>
      </div>`;
  }

  // کانال منتخب خانه: بیشترین رأی (الگوی «کانال منتخب هفته» ویترینم)
  // کارت بزرگ «کانال منتخب» (بازطراحی ۰.۳۲) — کلاس ch-card را هم دارد تا
  // کلیک یکتا و ناوبری همان مسیر همیشگی را برود.
  // شمار عضو به سبک طرح مرجع: ۱۷.۴K
  function fmtMembers(n) {
    if (n >= 1000) return faDigits(String(Math.round(n / 100) / 10)) + 'K';
    return faDigits(n);
  }

  // تصویر جایگزین پنل عکس کانال (تا رسیدن تصاویر اختصاصی): منظر شهر هم‌خانوادهٔ سربرگ
  function featScene() {
    return `<svg viewBox="0 0 300 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="rgba(255,255,255,.20)">
        <rect x="20" y="120" width="34" height="120"/><rect x="62" y="88" width="26" height="152"/>
        <rect x="96" y="130" width="40" height="110"/><rect x="144" y="66" width="30" height="174"/>
        <rect x="182" y="110" width="36" height="130"/><rect x="226" y="140" width="28" height="100"/>
        <rect x="262" y="100" width="24" height="140"/>
      </g>
      <g fill="rgba(4,62,55,.32)">
        <rect x="0" y="182" width="300" height="58"/>
        <rect x="40" y="152" width="20" height="30"/><rect x="120" y="162" width="26" height="20"/>
        <rect x="210" y="152" width="22" height="30"/>
      </g>
      <circle cx="250" cy="44" r="20" fill="rgba(255,255,255,.25)"/>
      <circle cx="60" cy="38" r="14" fill="rgba(255,255,255,.16)"/>
    </svg>`;
  }

  function featuredCard(c) {
    const cat = CFG.CATEGORIES[c.category] || { label: 'سایر', color: '#6B7280' };
    const members = Number(c.member_count || 0);
    const handle = (c.link || '').trim().replace(/^https?:\/\/[^/]+\//, '').replace(/^@/, '');
    const avatar = (c.avatar_url || '').trim()
      ? `<img src="${esc(c.avatar_url)}" alt="${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.parentNode.textContent='${esc(c.avatar_char || (c.name || 'ک').slice(0, 1))}'">`
      : esc(c.avatar_char || (c.name || 'ک').slice(0, 1));
    const vtick = c.eitaa_verified
      ? `<span class="vtick" title="تأییدشده توسط ایتا">${icon('check')}</span>` : '';
    return `
      <div class="feat-card ch-card" data-cat="${esc(c.category || '')}" data-id="${c.id}">
        <div class="feat-info" style="--fc:${cat.color};--fcring:${cat.color}22">
          <div class="feat-top">
            <div class="feat-logo">${avatar}</div>
            <div class="feat-top__txt">
              <div class="ch-name-row"><span class="feat-name">${esc(c.name)}</span>${vtick}</div>
              ${handle ? `<div class="feat-handle" dir="ltr">@${esc(handle)}</div>` : ''}
              ${(c.description || '').trim() ? `<div class="feat-desc">${esc(c.description.trim().slice(0, 120))}</div>` : ''}
            </div>
          </div>
        </div>
        <div class="feat-photo" style="background:linear-gradient(165deg,${cat.color},${cat.color}99)">
          ${featScene()}
          <div class="feat-photo__shade"></div>
          <div class="feat-photo__chips">
            <span class="feat-chip feat-chip--cat" style="background:${cat.color};border-color:rgba(255,255,255,.9);color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.6)">${icon('pin')} ${esc(cat.label)}</span>
            ${members ? `<span class="feat-chip" style="color:${cat.color}">${fmtMembers(members)} عضو</span>` : ''}
            <span class="feat-cta" style="background:${cat.color}">مشاهده کانال ←</span>
          </div>
        </div>
      </div>`;
  }

  // نقطه‌های وضعیت هر اسلایدر: شمارهٔ اسلاید از قدرمطلق فاصلهٔ پیمایش (RTL منفی است)
  function bindDots(track, dots) {
    if (!track || !dots || !dots.length) return;
    track.addEventListener('scroll', () => {
      const w = (track.children[0] ? track.children[0].getBoundingClientRect().width : 0) || track.clientWidth;
      if (!w) return;
      const i = Math.min(Math.max(Math.round(Math.abs(track.scrollLeft) / w), 0), dots.length - 1);
      dots.forEach((d, j) => d.classList.toggle('on', j === i));
    }, { passive: true });
  }

  // چرخش خودکار اسلایدر: هر ms میلی‌ثانیه یک اسلاید؛ لمس، چرخش را ۴ ثانیه مکث می‌کند
  function autoSlide(track, n, ms) {
    if (!track || n < 2) return;
    let paused = false;
    track.addEventListener('touchstart', () => { paused = true; }, { passive: true });
    track.addEventListener('touchend', () => { setTimeout(() => { paused = false; }, 4000); }, { passive: true });
    setInterval(() => {
      if (paused || track.offsetParent === null) return;
      const w = (track.children[0] ? track.children[0].getBoundingClientRect().width : 0) || track.clientWidth;
      if (!w) return;
      const cur = Math.round(Math.abs(track.scrollLeft) / w);
      track.scrollTo({ left: -((cur + 1) % n) * w, behavior: 'smooth' }); // RTL: اسلاید بعدی سمت چپ
    }, ms);
  }

  function renderFeatured() {
    const box = $('#featuredBox');
    if (!box) return;
    if (!state.channels) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      loadChannels().then(() => { if (currentView() === 'home') renderFeatured(); })
        .catch(() => { box.innerHTML = ''; });
      return;
    }
    // برترین‌های این هفته: RPC امتیاز ترکیبی در دیتابیس (رایگان)؛
    // رأی ۳۰٪ + رشد عضو ۳۰٪ + بازدید ۲۵٪ + تازگی ۱۵٪ با کاهش امتیاز هفتهٔ قبل
    const paint = (top) => {
      if (!top.length) { box.innerHTML = '<div class="empty">هنوز کانالی تأیید نشده است</div>'; return; }
      box.innerHTML = `<div class="feat-track">${top.map(featuredCard).join('')}</div>
        <div class="feat-dots">${top.map((_, i) => `<span class="${i === 0 ? 'on' : ''}"></span>`).join('')}</div>`;
      const track = box.querySelector('.feat-track');
      const dots = box.querySelectorAll('.feat-dots span');
      bindDots(track, dots);
      autoSlide(track, top.length, 4000);
    };
    rest('rpc/featured_channels').then((rows) => {
      if (Array.isArray(rows) && rows.length) { paint(rows); return; }
      throw new Error('empty');
    }).catch(() => {
      // جایگزین: پنج کانال برتر بر پایهٔ رأی
      const top = [...(state.channels || [])]
        .filter((c) => c.kind !== 'group')
        .sort((a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0))
        .slice(0, 5);
      paint(top);
    });
  }

  // بازار نیاز در خانه: یک بنر تمام‌عرض در هر اسلاید + نقطه‌های ناوبری (طرح مرجع)
  function renderNeedPreview() {
    const prev = $('#needPreview');
    if (!prev) return;
    const paint = () => {
      const all = state.needs || [];
      const today = new Date().toISOString().slice(0, 10);
      const todayCount = all.filter((n) => (n.created_at || '').slice(0, 10) === today).length;
      const latest = all[0];
      // اسلاید نخست: «امروز در بازار نیاز» به‌جای بنر ثابت؛ بعدش کارت نیازها
      const slides = [`<div class="need-slide"><div class="today-card">
          <div class="today-card__title">امروز در بازار نیاز</div>
          <div class="today-card__sub">${todayCount ? faDigits(todayCount) + ' نیاز تازه امروز ثبت شده' : 'امروز هنوز نیازی ثبت نشده'}${latest ? ` — آخرین: ${esc((latest.title || '').slice(0, 40))}` : ''}</div>
          <a class="today-card__link" href="#needs">رفتن به بازار نیاز ←</a>
        </div></div>`]
        .concat(all.slice(0, 3).map((n) => `<div class="need-slide">${needCard(n)}</div>`));
      prev.innerHTML = `<div class="feat-track need-track">${slides.join('')}</div>
        <div class="feat-dots">${slides.map((_, i) => `<span class="${i === 0 ? 'on' : ''}"></span>`).join('')}</div>`;
      const track = prev.querySelector('.feat-track');
      const dots = prev.querySelectorAll('.feat-dots span');
      if (track && dots.length > 1) {
        track.addEventListener('scroll', () => {
          const i = Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
          dots.forEach((d, j) => d.classList.toggle('on', j === Math.min(Math.max(i, 0), dots.length - 1)));
        }, { passive: true });
      }
    };
    if (state.needs) paint();
    else loadNeeds().then(() => { if (currentView() === 'home') paint(); })
      .catch(() => { prev.innerHTML = ''; });
  }

  function filteredChannels() {
    let list = state.channels || [];
    if (state.cat) list = list.filter((c) => c.category === state.cat);
    if (state.q) {
      const q = state.q.trim();
      list = list.filter((c) => (c.name || '').includes(q) || (c.description || '').includes(q));
    }
    return list;
  }

  // چیپ نوع در تب کانال‌ها (چهارتبی: کانال/گروه/کسب‌وکار)
  function renderTypeChips() {
    const box = $('#typeChips');
    if (!box) return;
    const t = state.ctype || 'channel';
    const opts = [['channel', 'کانال‌ها'], ['group', 'گروه‌ها'], ['business', 'کسب‌وکارها']];
    box.innerHTML = opts.map(([k, label]) =>
      `<button class="cat-chip ${t === k ? 'active' : ''}" data-ctype="${k}">${label}</button>`
    ).join('');
  }

  // ── جستجوی سراسری: همهٔ بخش‌ها (کانال، گروه، محصول، کسب‌وکار، نیاز) ──
  // سمت کلاینت روی داده‌های بارگذاری‌شده (صفر فراخوانی)؛ تطبیق نام/عنوان،
  // توضیح/متن، لینک و آیدی (@id) و شهر/راه ارتباطی؛ رتبه: تطبیق نام بالاتر
  // از تطبیق متن، و در هر رتبه تازه‌ترین؛ نمایش گروه‌بندی‌شده با شمار.
  function normQ(s) { return (s || '').toLowerCase().trim(); }
  function globalSearch(qRaw) {
    const q = normQ(qRaw).replace(/^@+/, '');
    if (!q) return null;
    const hit = (s) => s != null && normQ(s).includes(q);
    const linkHit = (link) => {
      const l = normQ(link);
      if (!l) return false;
      return l.includes(q) || l.split('/').pop().replace(/^@+/, '').includes(q);
    };
    // مرتب‌سازی: تطبیق نام/عنوان (رتبه ۰) بالاتر از بقیه (رتبه ۱)، بعد تازه‌ترین
    const byRank = (nameHit) => (a, b) => {
      const ra = nameHit(a) ? 0 : 1, rb = nameHit(b) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    };
    const chans = state.channels || [];
    const chanNameHit = (c) => hit(c.name);
    const groups = [];
    const addGroup = (label, items, render) => {
      if (items.length) groups.push({ label, items, render, n: items.length });
    };
    addGroup('کانال‌ها', chans.filter((c) => c.kind !== 'group' && c.kind !== 'product'
      && (chanNameHit(c) || hit(c.description) || linkHit(c.link))).sort(byRank(chanNameHit)), channelCard);
    addGroup('گروه‌ها', chans.filter((c) => c.kind === 'group'
      && (chanNameHit(c) || hit(c.description) || linkHit(c.link))).sort(byRank(chanNameHit)), channelCard);
    addGroup('محصولات', chans.filter((c) => c.kind === 'product'
      && (chanNameHit(c) || hit(c.description) || linkHit(c.link))).sort(byRank(chanNameHit)), channelCard);
    const bizNameHit = (b) => hit(b.name);
    addGroup('کسب‌وکارها', (state.businesses || []).filter((b) =>
      bizNameHit(b) || hit(b.text) || linkHit(b.link) || hit(b.city) || hit(b.contact)
    ).sort(byRank(bizNameHit)), bizCard);
    const needNameHit = (n) => hit(n.title);
    addGroup('نیازها', (state.needs || []).filter((n) =>
      needNameHit(n) || hit(n.description) || hit(n.location)
    ).sort(byRank(needNameHit)), needCard);
    return groups;
  }

  function renderSearchResults(box) {
    const groups = globalSearch(state.q) || [];
    const total = groups.reduce((s, g) => s + g.n, 0);
    if (!total) {
      box.innerHTML = `<div class="empty">نتیجه‌ای برای «${esc(state.q)}» پیدا نشد</div>`;
      return;
    }
    box.innerHTML = `<div class="search-sum">${faDigits(total)} نتیجه برای «${esc(state.q)}»</div>`
      + groups.map((g) => `
        <div class="search-sec">
          <div class="search-sec__head">${g.label} <b>${faDigits(g.n)}</b></div>
          ${g.items.map(g.render).join('')}
        </div>`).join('');
  }

  function renderCats() {
    const box = $('#catList');
    if (!state.channels) { box.innerHTML = '<div class="loading">در حال بارگذاری…</div>'; return; }
    // جستجوی سراسری: وقتی چیزی در جست‌وجو هست، همهٔ بخش‌ها گروه‌بندی‌شده رندر می‌شوند
    if (state.q && state.q.trim()) { renderSearchResults(box); return; }
    const t = state.ctype || 'channel';
    // کسب‌وکارها با کارت خودشان (تصویر + دسته راست + محل چپ)
    if (t === 'business') {
      const list = state.businesses || [];
      box.innerHTML = list.length
        ? list.map(bizCard).join('')
        : '<div class="empty">هنوز کسب‌وکاری ثبت نشده است</div>';
      return;
    }
    const list = filteredChannels().filter((c) => t === 'group' ? c.kind === 'group' : c.kind !== 'group');
    box.innerHTML = list.length
      ? list.map(channelCard).join('')
      : `<div class="empty">${t === 'group' ? 'هنوز گروهی ثبت نشده است' : 'چیزی پیدا نشد'}</div>`;
  }

  // تب گروه‌ها: فقط گروه‌ها، با همین کارت و چیپ نبض (فعال/راکد/…)
  function renderGroups() {
    const box = $('#groupList');
    if (!box) return;
    if (!state.channels) { box.innerHTML = '<div class="loading">در حال بارگذاری…</div>'; return; }
    const list = filteredChannels().filter((c) => c.kind === 'group');
    box.innerHTML = list.length
      ? list.map(channelCard).join('')
      : '<div class="empty">هنوز گروهی ثبت نشده است</div>';
  }

  // کاشی‌های دسته‌بندی خانه (نمونهٔ مرجع کاربر): قاب سفید + پلاک پاستلی + آیکون گرادیانی ۶۴×۶۴
  const TILE_GRAD = {
    shopping: ['#FFF1E4', '#FFE3CC'],
    service: ['#EAF4FE', '#D7E9FC'],
    education: ['#EBFAF0', '#D9F4E3'],
    entertainment: ['#F3EEFD', '#E5DBFA'],
    news: ['#FDECEC', '#F9D7D7'],
    local: ['#F3EBE4', '#E7D9CC'],
  };
  const TILE_ICONS = {
    shopping: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-shopping" x1="14" y1="12" x2="50" y2="54" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FB923C"/><stop offset="100%" stop-color="#EA580C"/></linearGradient></defs><path d="M24 20V16C24 11.6 27.6 8 32 8C36.4 8 40 11.6 40 16V20" stroke="#EA580C" stroke-width="4.5" stroke-linecap="round"/><path d="M14 22C14 19.8 15.8 18 18 18H46C48.2 18 50 19.8 50 22L47.5 47C47.2 49.8 44.8 52 42 52H22C19.2 52 16.8 49.8 16.5 47L14 22Z" fill="url(#tg-shopping)"/></svg>`,
    service: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-service" x1="10" y1="16" x2="54" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs><path d="M24 18V14C24 11.8 25.8 10 28 10H36C38.2 10 40 11.8 40 14V18" stroke="#0284C7" stroke-width="4" stroke-linecap="round"/><rect x="10" y="18" width="44" height="32" rx="7" fill="url(#tg-service)"/><path d="M10 30H54" stroke="#BAE6FD" stroke-width="2.5"/><rect x="28" y="27" width="8" height="6" rx="2" fill="#E0F2FE"/></svg>`,
    education: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-education" x1="12" y1="12" x2="52" y2="54" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#34D399"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs><path d="M32 17C27 13 20 12 13 13v35c7-1 14 0 19 4 5-4 12-5 19-4V13c-7-1-14 0-19 4Z" fill="url(#tg-education)"/><path d="M32 17v35" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".75"/></svg>`,
    entertainment: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-entertainment" x1="12" y1="20" x2="52" y2="48" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#A78BFA"/><stop offset="100%" stop-color="#6D28D9"/></linearGradient></defs><rect x="10" y="21" width="44" height="25" rx="12.5" fill="url(#tg-entertainment)"/><path d="M22 29v9M17.5 33.5h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="42" cy="30.5" r="2.5" fill="#fff"/><circle cx="47.5" cy="36.5" r="2.5" fill="#fff"/></svg>`,
    news: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-news" x1="12" y1="14" x2="52" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#E11D48"/></linearGradient></defs><path d="M14 27L44 14V46L14 33V27Z" fill="url(#tg-news)"/><rect x="10" y="26" width="8" height="8" rx="3" fill="#BE123C"/><path d="M19 34L22 48C22.4 49.5 23.8 50 25 50H28L25 35L19 34Z" fill="#E11D48"/><path d="M50 20L55 17M51 30H57M50 40L55 43" stroke="#FB7185" stroke-width="3" stroke-linecap="round"/></svg>`,
    local: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="tg-local" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#A1887F"/><stop offset="100%" stop-color="#5D4037"/></linearGradient></defs><path d="M32 9c-9.4 0-17 7.6-17 17 0 12.5 17 29 17 29s17-16.5 17-29c0-9.4-7.6-17-17-17Z" fill="url(#tg-local)"/><circle cx="32" cy="26" r="6.5" fill="#fff" opacity=".92"/></svg>`,
  };

  function renderCatChips() {
    const html =
      `<button class="cat-chip ${!state.cat ? 'active' : ''}" data-cat="">همه</button>` +
      Object.entries(CFG.CATEGORIES).map(([k, c]) =>
        `<button class="cat-chip ${state.cat === k ? 'active' : ''}" data-cat="${k}"
           style="${chipColorStyle(k, state.cat === k)}">${icon(c.icon)} ${c.label}</button>`
      ).join('');
    document.querySelectorAll('.cat-chips:not(#needChips):not(#typeChips)').forEach((el) => {
      if (el.classList.contains('chips-home')) {
        // کاشی‌های خانه عین نمونهٔ مرجع: همه هم‌اندازه، بدون دکمهٔ «همه»
        el.innerHTML = Object.entries(CFG.CATEGORIES).map(([k, c]) =>
          `<button class="cat-chip cat-tile" data-cat="${k}" style="--t1:${TILE_GRAD[k][0]};--t2:${TILE_GRAD[k][1]}"><span class="cat-tile__inner">${TILE_ICONS[k] || icon(c.icon)}<span class="cat-tile__label">${c.label}</span></span></button>`
        ).join('');
      } else {
        el.innerHTML = html;
      }
    }); // ردیف نیازها جدا است
  }

  function renderBusinesses() {
    const list = state.businesses || CFG.BUSINESSES;
    // خواستهٔ کاربر ۰.۳۰: داشبورد از هر بخش فقط ۳ کارتِ تازه‌ترین
    // (الگوریتم نمایش در آینده بر اساس سیاست سایت عوض می‌شود)
    // خواستهٔ کاربر ۰.۳۹: کاروسل تمام‌عرض یک‌کارت با اسلاید نرم + نقطه‌ها + چرخش خودکار
    const top = list.slice(0, 3);
    $('#bizList').innerHTML = `<div class="biz-slider">${top.map(bizCard).join('')}</div>
      <div class="feat-dots">${top.map((_, i) => `<span class="${i === 0 ? 'on' : ''}"></span>`).join('')}</div>`;
    const track = $('#bizList').querySelector('.biz-slider');
    bindDots(track, $('#bizList').querySelectorAll('.feat-dots span'));
    autoSlide(track, top.length, 5000);
  }

  // ویترین هفته در خانه: کسب‌وکار هفته با داستانش (چرخش هفتگی bizOfWeek)
  function renderWeek() {
    const box = $('#weekBox');
    if (!box) return;
    const paint = () => {
      const list = state.businesses || [];
      if (!list.length) { box.innerHTML = '<div class="empty">هنوز کسب‌وکاری ثبت نشده است</div>'; return; }
      const withText = list.filter((b) => (b.text || '').trim());
      const b = bizOfWeek(withText.length ? withText : list);
      box.innerHTML = `
        <div class="week-card">
          <div class="week-card__head">
            <span class="week-card__badge">کسب‌وکار هفته</span>
            <span class="week-card__name">${esc(b.name)}</span>
          </div>
          ${(b.text || '').trim() ? `<div class="week-card__text">${esc(b.text.trim().slice(0, 220))}</div>` : ''}
          ${b.link ? `<a class="today-card__link" href="${esc(b.link)}" target="_blank" rel="noopener">مشاهده در ایتا ←</a>` : ''}
        </div>`;
    };
    if (state.businesses) paint();
    else loadBusinesses().then(() => { if (currentView() === 'home') paint(); })
      .catch(() => { box.innerHTML = ''; });
  }

  // کارت تصویری کسب‌وکار (گام نمونهٔ مرجع): تصویر بالا، نام و دسته پایین.
  // تصویر = صحنهٔ SVG پیش‌فرضِ متناسب با دسته (بدون storage و بدون آپلود)؛
  // کارت‌های REST شناسه دارند و کلیک رویشان نمای بازشدهٔ کارت را می‌گشاید
  // کارت تصویری کسب‌وکار (گام نمونهٔ مرجع): تصویر تمام‌قاب بالا، نام و دسته پایین.
  // تصویر = تصویرسازی SVG تمام‌قاب؛ موضوع از نام کسب‌وکار تشخیص داده می‌شود
  // (نانوایی→نان، شیرینی‌فروشی→شیرینی، پوشاک→لباس، تعمیرگاه→ابزار، …) و بی‌نام
  // منطبق، از دستهٔ کارت. صفر درخواست شبکه، بدون storage و بدون آپلود.
  const BIZ_SCENES = {
    // نان و نان‌های تازه روی میز (گرم کهربایی)
    bakery: { g: ['#F6AD3C', '#F97316'], body: '<circle cx="56" cy="36" r="80" fill="#fff" opacity=".08"/><circle cx="352" cy="214" r="90" fill="#fff" opacity=".08"/><rect y="198" width="400" height="42" fill="#fff" opacity=".16"/><ellipse cx="148" cy="168" rx="80" ry="40" fill="#FFF3E0"/><path d="M84 152 q64 -30 128 0" stroke="#E8A25C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M98 172 q50 -22 100 0" stroke="#E8A25C" stroke-width="5" fill="none" stroke-linecap="round"/><g transform="rotate(-22 300 130)"><rect x="238" y="118" width="132" height="26" rx="13" fill="#F3D9A4"/><path d="M254 124 l10 14 M280 122 l10 14 M306 122 l10 14 M332 124 l10 14" stroke="#D9A05B" stroke-width="4" stroke-linecap="round"/></g><ellipse cx="332" cy="186" rx="42" ry="24" fill="#FFE7BE"/><path d="M300 178 q32 -16 64 0" stroke="#D9A05B" stroke-width="4" fill="none" stroke-linecap="round"/><g stroke="#FFF3E0" stroke-width="4" stroke-linecap="round" opacity=".9" fill="none"><path d="M62 192 v-44"/><path d="M62 156 l-11 -13 M62 156 l11 -13 M62 174 l-11 -13 M62 174 l11 -13"/></g>' },
    // شیرینی و دونات (صورتی گرم)
    sweets: { g: ['#FB7185', '#F97316'], body: '<circle cx="352" cy="40" r="80" fill="#fff" opacity=".08"/><rect y="196" width="400" height="44" fill="#fff" opacity=".14"/><g fill="#fff" opacity=".95"><path d="M96 150 l10 46 h44 l10 -46 z"/><path d="M92 150 q-6 -34 36 -34 q42 0 36 34 q-18 10 -36 4 q-18 6 -36 -4 z"/></g><circle cx="128" cy="108" r="8" fill="url(#g)"/><circle cx="270" cy="160" r="46" fill="#fff" opacity=".95"/><circle cx="270" cy="160" r="18" fill="url(#g)"/><g stroke="#FB7185" stroke-width="3" stroke-linecap="round"><path d="M248 138 l8 4 M286 136 l8 -4 M252 182 l8 -4 M288 184 l8 4"/></g><circle cx="330" cy="120" r="28" fill="#fff" opacity=".8"/><circle cx="330" cy="120" r="11" fill="url(#g)"/>' },
    // ریل لباس با سه تی‌شرت آویزان (رز)
    clothing: { g: ['#F43F5E', '#FB923C'], body: '<circle cx="350" cy="40" r="80" fill="#fff" opacity=".08"/><rect x="36" y="58" width="328" height="8" rx="4" fill="#fff" opacity=".9"/><g fill="#fff"><path d="M60 96 q12 -26 38 -26 q26 0 38 26 l-15 11 -7 -8 v62 h-32 v-62 l-7 8 z" opacity=".95"/><path d="M162 96 q12 -26 38 -26 q26 0 38 26 l-15 11 -7 -8 v62 h-32 v-62 l-7 8 z" opacity=".75"/><path d="M264 96 q12 -26 38 -26 q26 0 38 26 l-15 11 -7 -8 v62 h-32 v-62 l-7 8 z" opacity=".95"/></g><g stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".95"><path d="M86 70 q12 -14 24 0"/><path d="M188 70 q12 -14 24 0"/><path d="M290 70 q12 -14 24 0"/></g><rect y="196" width="400" height="44" fill="#fff" opacity=".12"/>' },
    // آچار و پیچ‌گوشتی متقاطع (آبی)
    tools: { g: ['#3B82F6', '#06B6D4'], body: '<circle cx="60" cy="200" r="90" fill="#fff" opacity=".08"/><g transform="rotate(-38 200 122)" fill="#fff" opacity=".95"><rect x="186" y="34" width="28" height="176" rx="14"/><circle cx="200" cy="52" r="30"/><circle cx="200" cy="52" r="13" fill="url(#g)"/><rect x="170" y="34" width="60" height="20" rx="10"/></g><g transform="rotate(38 200 122)" fill="#fff" opacity=".92"><rect x="190" y="66" width="20" height="140" rx="10"/><rect x="180" y="36" width="40" height="34" rx="10"/><rect x="192" y="20" width="16" height="20" rx="6"/></g><circle cx="86" cy="70" r="20" fill="#fff" opacity=".85"/><circle cx="86" cy="70" r="8" fill="url(#g)"/><rect x="300" y="180" width="52" height="14" rx="7" fill="#fff" opacity=".85"/>' },
    // قفسهٔ فروشگاه با جعبه‌ها و بطری‌ها (نارنجی)
    goods: { g: ['#F97316', '#FBBF24'], body: '<circle cx="60" cy="44" r="80" fill="#fff" opacity=".08"/><rect x="28" y="92" width="344" height="10" rx="5" fill="#fff" opacity=".9"/><rect x="28" y="178" width="344" height="10" rx="5" fill="#fff" opacity=".9"/><g fill="#fff"><rect x="52" y="52" width="44" height="40" rx="5" opacity=".95"/><rect x="104" y="44" width="36" height="48" rx="5" opacity=".7"/><rect x="148" y="56" width="48" height="36" rx="5" opacity=".95"/><rect x="204" y="46" width="34" height="46" rx="17" opacity=".8"/><rect x="246" y="54" width="46" height="38" rx="5" opacity=".95"/><rect x="300" y="48" width="40" height="44" rx="5" opacity=".7"/><rect x="56" y="134" width="40" height="44" rx="20" opacity=".8"/><rect x="104" y="140" width="52" height="38" rx="5" opacity=".95"/><rect x="164" y="132" width="36" height="46" rx="5" opacity=".7"/><rect x="208" y="142" width="48" height="36" rx="18" opacity=".9"/><rect x="264" y="136" width="40" height="42" rx="5" opacity=".8"/><rect x="312" y="142" width="44" height="36" rx="5" opacity=".95"/></g>' },
    // کتاب‌های چیده‌شده + کتاب باز (سبز-آبی)
    books: { g: ['#10B981', '#0EA5E9'], body: '<circle cx="352" cy="200" r="90" fill="#fff" opacity=".08"/><rect x="96" y="150" width="208" height="22" rx="6" fill="#fff" opacity=".95"/><rect x="112" y="126" width="176" height="22" rx="6" fill="#fff" opacity=".75"/><rect x="104" y="102" width="192" height="22" rx="6" fill="#fff" opacity=".9"/><path d="M200 96 q-44 -22 -88 -4 v-46 q44 -18 88 4 z" fill="#fff" opacity=".97"/><path d="M200 96 q44 -22 88 -4 v-46 q-44 -18 -88 4 z" fill="#fff" opacity=".8"/><g transform="rotate(24 320 70)"><rect x="290" y="64" width="70" height="12" rx="4" fill="#fff" opacity=".9"/><path d="M360 64 l14 6 -14 6 z" fill="#fff" opacity=".9"/></g>' },
    // بادکنک و ستاره (بنفش-صورتی)
    fun: { g: ['#8B5CF6', '#EC4899'], body: '<circle cx="70" cy="50" r="60" fill="#fff" opacity=".08"/><g fill="#fff"><ellipse cx="140" cy="96" rx="44" ry="52" opacity=".95"/><ellipse cx="230" cy="76" rx="38" ry="46" opacity=".75"/><ellipse cx="300" cy="110" rx="34" ry="42" opacity=".9"/></g><g stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M140 148 q-10 30 6 56"/><path d="M230 122 q12 34 -4 62"/><path d="M300 152 q-8 26 4 48"/></g><path d="M136 90 l6 12 13 1 -10 9 3 13 -12 -7 -12 7 3 -13 -10 -9 13 -1 z" fill="url(#g)"/><circle cx="238" cy="70" r="5" fill="url(#g)"/><circle cx="60" cy="160" r="6" fill="#fff" opacity=".7"/><circle cx="352" cy="60" r="5" fill="#fff" opacity=".7"/>' },
    // روزنامهٔ تاشده با تیتر (خاکستری-سرمه‌ای)
    news: { g: ['#64748B', '#334155'], body: '<rect x="120" y="70" width="180" height="120" rx="8" fill="#fff" opacity=".55" transform="rotate(6 210 130)"/><rect x="96" y="64" width="200" height="128" rx="8" fill="#fff" opacity=".97"/><rect x="112" y="80" width="80" height="56" rx="5" fill="url(#g)"/><rect x="200" y="82" width="80" height="10" rx="5" fill="url(#g)" opacity=".8"/><rect x="200" y="100" width="80" height="10" rx="5" fill="url(#g)" opacity=".55"/><rect x="200" y="118" width="62" height="10" rx="5" fill="url(#g)" opacity=".4"/><rect x="112" y="146" width="168" height="9" rx="4" fill="url(#g)" opacity=".45"/><rect x="112" y="162" width="140" height="9" rx="4" fill="url(#g)" opacity=".3"/>' },
    // مغازه با سایه‌بان کنگره‌دار (فیروزه‌ای)
    store: { g: ['#0F766E', '#0C9B83'], body: '<circle cx="352" cy="44" r="70" fill="#fff" opacity=".08"/><rect x="88" y="112" width="224" height="88" rx="8" fill="#fff" opacity=".96"/><rect x="72" y="66" width="256" height="34" rx="8" fill="#fff" opacity=".92"/><g fill="#fff" opacity=".92"><circle cx="94" cy="100" r="15"/><circle cx="124" cy="100" r="15"/><circle cx="154" cy="100" r="15"/><circle cx="184" cy="100" r="15"/><circle cx="214" cy="100" r="15"/><circle cx="244" cy="100" r="15"/><circle cx="274" cy="100" r="15"/><circle cx="304" cy="100" r="15"/></g><rect x="196" y="140" width="44" height="60" rx="5" fill="url(#g)"/><rect x="108" y="140" width="70" height="46" rx="6" fill="url(#g)" opacity=".75"/><path d="M108 163 h70 M143 140 v46" stroke="#fff" stroke-width="3" opacity=".6"/><rect x="256" y="140" width="40" height="30" rx="5" fill="url(#g)" opacity=".6"/><rect y="196" width="400" height="44" fill="#fff" opacity=".12"/>' },
  };
  // تشخیص موضوع از نام/توضیح کسب‌وکار؛ بی‌نتیجه، صحنهٔ دسته
  const BIZ_KEYWORDS = [
    [/(شیرینی|کیک|قنادی|شکلات|دونات)/, 'sweets'],
    [/(نان|نانوایی|سوپرمارکت|مواد غذایی|خواربار)/, 'bakery'],
    [/(پوشاک|لباس|بوتیک|مزون|خیاطی)/, 'clothing'],
    [/(تعمیر|مکانیک|ابزار|برق|صنف)/, 'tools'],
    [/(کتاب|آموزش|آموزشگاه|دفتر)/, 'books'],
    [/(فروشگاه|محصول|کالا)/, 'goods'],
  ];
  const BIZ_CAT_SCENE = { shopping: 'goods', service: 'tools', education: 'books', entertainment: 'fun', news: 'news', local: 'store' };
  function bizSceneKey(b) {
    const n = `${b.name || ''} ${b.text || ''}`;
    for (const [re, k] of BIZ_KEYWORDS) if (re.test(n)) return k;
    return BIZ_CAT_SCENE[b.category] || 'store';
  }
  function bizImage(b) {
    const s = BIZ_SCENES[bizSceneKey(b)] || BIZ_SCENES.store;
    // تنوع بصری: کارت‌های با شناسهٔ فرد، صحنه آینه می‌شود تا دو کارت هم‌موضوع یکسان دیده نشوند
    const body = b.id && Number(b.id) % 2 === 1 ? `<g transform="translate(400,0) scale(-1,1)">${s.body}</g>` : s.body;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${s.g[0]}"/><stop offset="1" stop-color="${s.g[1]}"/></linearGradient></defs><rect width="400" height="240" fill="url(#g)"/>${body}</svg>`;
    const fallback = `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}`;
    // عکس واقعی کسب‌وکار: اول عکس آپلودشدهٔ صاحب کسب‌وکار، بعد assets/biz/<id>.jpg، بعد تصویرسازی خودکار
    if (b.photo) {
      return `<img src="${esc(b.photo)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'">`;
    }
    if (b.id) {
      return `<img src="assets/biz/${b.id}.jpg" alt="" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'">`;
    }
    return `<img src="${fallback}" alt="" loading="lazy">`;
  }
  function bizCard(b) {
    const cat = CFG.CATEGORIES[b.category];
    const color = cat ? cat.color : '#6B7280';
    const label = cat ? cat.label : 'کسب‌وکار';
    return `
      <div class="biz-card" ${b.id ? `data-id="${b.id}"` : ''} style="--bc:${color}">
        <div class="biz-card__img">${bizImage(b)}</div>
        <div class="biz-card__body">
          <div class="biz-card__name">${esc(b.name)}</div>
          <div class="biz-card__row">
            <span class="biz-card__cat" style="color:${color}">${icon(cat ? cat.icon : 'store')} ${label}</span>
            ${(b.city || b.location || '').trim() ? `<span class="biz-card__loc">${icon('pin')} ${esc((b.city || b.location || '').trim())}</span>` : ''}
          </div>
        </div>
      </div>`;
  }

  function needCard(n) {
    const cat = CFG.CATEGORIES[n.category] || { label: 'سایر', color: '#6B7280' };
    const cnt = (state.answerCounts || {})[n.id] || 0;
    const answersBadge = cnt > 0
      ? `<span class="need-card__answers has">${icon('chat')} ${faDigits(cnt)} پاسخ</span>`
      : '<span class="need-card__answers none">پاسخ نیومده</span>';
    return `
      <article class="need-card" data-cat="${esc(n.category || 'news')}" style="--cat-color:${cat.color}">
        <div class="need-card__head"><h3 class="need-card__title">${esc(n.title)}</h3></div>
        <div class="need-card__body">
          ${(n.description || '').trim() ? `<p class="need-card__desc">${esc(n.description.trim())}</p>` : ''}
          <div class="need-card__meta">
            ${n.location ? `<span>${icon('pin')} ${esc(n.location)}</span>` : ''}
            <span>${icon('clock')} ${when(n.created_at)}</span>
          </div>
          <div class="need-card__foot">
            ${answersBadge}
            <span class="need-card__cat" style="color:${cat.color};background:${cat.color}1A">${esc(cat.label)}</span>
            <a class="need-card__go" href="#need/${n.id}">مشاهده نیاز ←</a>
          </div>
        </div>
      </article>`;
  }

  // ── جزئیات نیاز (الگوی need.html ویترینم): نیاز کامل + پاسخ‌هایش ──
  async function renderNeedDetail(id) {
    const box = $('#needDetailBox');
    if (!id) { box.innerHTML = '<div class="empty">نیاز پیدا نشد</div>'; return; }
    let n = (state.needs || []).find((x) => String(x.id) === String(id));
    if (!n) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      try {
        n = (await rest(`needs?select=id,title,description,category,location,created_at,creator_user_id&id=eq.${encodeURIComponent(id)}&limit=1`))[0];
      } catch (e) { /* در خطا، پایین پیام می‌آید */ }
      if (!n) { box.innerHTML = '<div class="empty">نیاز پیدا نشد</div>'; return; }
    }
    const cat = CFG.CATEGORIES[n.category] || { label: 'سایر', color: '#6B7280' };
    await loadBookmarks();
    box.innerHTML = `
      <article class="need-card" data-cat="${esc(n.category || 'news')}" style="--cat-color:${cat.color}">
        <div class="need-card__head"><h3 class="need-card__title">${esc(n.title)}</h3></div>
        <div class="need-card__body">
          <div class="need-card__badge-row">
            <span class="need-card__cat" style="color:${cat.color};background:${cat.color}1A">${esc(cat.label)}</span>
          </div>
          ${(n.description || '').trim() ? `<p class="need-card__desc" style="-webkit-line-clamp:unset">${esc(n.description.trim())}</p>` : ''}
          <div class="need-card__meta">
            ${n.location ? `<span>${icon('pin')} ${esc(n.location)}</span>` : ''}
            <span>${icon('clock')} ${when(n.created_at)}</span>
          </div>
          <div class="detail-actions">
            ${shareBtn('need/' + n.id, n.title)}
            ${bookmarkBtn('need', n.id, n.title)}
          </div>
        </div>
      </article>
      <div class="need-answers">
        <h3>پاسخ کانال‌ها</h3>
        <div id="answersBox"><div class="loading">در حال بارگذاری…</div></div>
      </div>
      <div id="answerFormBox"></div>`;
    // حذف نیاز توسط مدیر (دومپ تأیید؛ RPC امن، صفر اینوکیشن)
    if (await adminState()) {
      const delRow = document.createElement('div');
      delRow.className = 'admin-del-row';
      delRow.innerHTML = `<button class="admin-act no admin-del-btn" id="adminDelNeedBtn" type="button">${icon('trash')}<span>حذف این نیاز (مدیر)</span></button>`;
      box.appendChild(delRow);
      const delBtn = $('#adminDelNeedBtn');
      delBtn.addEventListener('click', async () => {
        const ok = await adminTwoTapDelete(delBtn, 'rpc/admin_delete_need', { p_need_id: Number(id) }, 'نیاز حذف شد');
        if (ok) {
          state.needs = (state.needs || []).filter((x) => String(x.id) !== String(id));
          location.hash = '#needs';
        }
      });
    }
    // کانال‌ها برای نمایش پاسخ‌ها و دراپ‌داون فرم (REST رایگان)
    let chMap = {};
    try {
      const chans = await loadChannels();
      (chans || []).forEach((c) => { chMap[c.id] = c; });
    } catch (e) {}
    let rows = [];
    try {
      rows = await rest(
        `need_answers?select=id,message,visitor,channel_id,created_at&need_id=eq.${encodeURIComponent(id)}&order=id.asc&limit=100`
      );
      $('#answersBox').innerHTML = (rows || []).length
        ? rows.map((a) => renderAnswerItem(a, chMap[a.channel_id])).join('')
        : '<div class="empty">هنوز کانالی به این نیاز پاسخ نداده. اولین نفر باش!</div>';
    } catch (e) {
      $('#answersBox').innerHTML = '<div class="empty">دریافت پاسخ‌ها ناموفق بود</div>';
    }
    // فرم پاسخ (الگوی ویترینم: انتخاب کانال از فهرست کشویی؛ REST رایگان)
    // قواعد کاربر: سازندهٔ نیاز فرم پاسخ نمی‌بیند؛ هر کاربر فقط یک بار می‌تواند پاسخ بدهد
    const s = window.VMiniAuth.current();
    const formBox = $('#answerFormBox');
    if (!s) {
      formBox.innerHTML = `
        <div class="answer-form" style="text-align:center">
          <h3>پاسخ به نیاز</h3>
          <p style="font-size:12px;color:var(--muted);margin:0 0 10px">برای ثبت پاسخ، وارد حساب کاربری شوید.</p>
          <a class="btn btn-primary" href="#account">ورود / حساب کاربری</a>
        </div>`;
      return;
    }
    const isCreator = n.creator_user_id != null && String(n.creator_user_id) === String(s.user.id);
    if (isCreator) {
      formBox.innerHTML = `
        <div class="answer-form" style="text-align:center">
          <p style="font-size:13px;color:var(--muted);margin:0">این نیاز را خودت ثبت کرده‌ای؛ منتظر پاسخ کانال‌ها باش.</p>
        </div>`;
      return;
    }
    const alreadyAnswered = (rows || []).some((a) => a.visitor === visitorId());
    if (alreadyAnswered) {
      formBox.innerHTML = `
        <div class="answer-form" style="text-align:center">
          <h3>پاسخ به نیاز</h3>
          <p style="font-size:13px;color:var(--muted);margin:0">شما قبلاً به این نیاز پاسخ داده‌اید؛ هر کاربر فقط یک بار می‌تواند پاسخ بدهد.</p>
        </div>`;
      return;
    }
    const opts = (state.channels || [])
      .map((c) => `<option value="${c.id}">${esc(c.name)}</option>`)
      .join('');
    formBox.innerHTML = `
      <div class="answer-form">
        <h3>پاسخ به نیاز</h3>
        <label class="answer-form__label" for="answerChannel">کانال من</label>
        <select id="answerChannel"><option value="">در حال بارگذاری…</option></select>
        <label class="answer-form__label" for="answerMsg">متن پاسخ (اختیاری)</label>
        <textarea id="answerMsg" maxlength="300" placeholder="اگر توضیحی داری اینجا بنویس…"></textarea>
        <button class="btn btn-primary" id="answerSend">ثبت پاسخ</button>
      </div>`;
    $('#answerChannel').innerHTML = opts
      ? `<option value="">کانال را انتخاب کن…</option>${opts}`
      : '<option value="">کانالی برای انتخاب نیست</option>';
    $('#answerSend').addEventListener('click', async () => {
      const chId = $('#answerChannel').value;
      const msg = $('#answerMsg').value.trim();
      if (!chId) { alert('کانال را انتخاب کن.'); return; }
      const btn = $('#answerSend');
      btn.disabled = true;
      btn.textContent = 'در حال ثبت…';
      try {
        await fetch(`${CFG.API_URL}/need_answers`, {
          method: 'POST',
          headers: { ...HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify([{ need_id: Number(id), message: msg || null, visitor: visitorId(), channel_id: Number(chId) }]),
        });
        btn.textContent = 'ثبت شد ✓';
        await renderNeedDetail(id);
        loadAnswerCounts().then(renderNeeds).catch(() => {});
      } catch (e) {
        alert('ثبت پاسخ ناموفق بود؛ دوباره تلاش کنید.');
        btn.disabled = false;
        btn.textContent = 'ثبت پاسخ';
      }
    });
  }

  // کارت پاسخ عین ویترینم: آواتار و نام کانال + متن + «مشاهده کانال ←»
  function renderAnswerItem(a, ch) {
    if (!ch) return '<div class="answer-item"><p class="answer-item__msg">کانال مرتبط با این پاسخ در دسترس نیست.</p></div>';
    const avatar = ch.avatar_url
      ? `<div class="answer-item__avatar"><img src="${esc(ch.avatar_url)}" alt=""></div>`
      : `<div class="answer-item__avatar answer-item__avatar--char">${esc((ch.avatar_char || ch.name || '؟').trim().charAt(0))}</div>`;
    return `
      <div class="answer-item">
        <div class="answer-item__head">
          ${avatar}
          <span class="answer-item__name">${esc(ch.name)}</span>
          <span class="answer-item__time">${when(a.created_at)}</span>
        </div>
        ${a.message ? `<div class="answer-item__msg">${esc(a.message)}</div>` : ''}
        <a class="answer-item__go" href="#channel/${ch.id}">مشاهده کانال ←</a>
      </div>`;
  }

  async function renderNeeds() {
    const box = $('#needList');
    if (!state.needs) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      try { await loadNeeds(); } catch (e) { box.innerHTML = '<div class="empty">دریافت نیازها ناموفق بود</div>'; return; }
    }
    const q = (state.needQ || '').trim();
    const list = (state.needs || []).filter((n) =>
      (!state.needCat || n.category === state.needCat) &&
      (!q || (n.title || '').includes(q) || (n.description || '').includes(q))
    );
    box.innerHTML = list.length
      ? list.map(needCard).join('')
      : (state.needs.length ? '<div class="empty">نیازی با این فیلتر پیدا نشد</div>' : '<div class="empty">هنوز نیازی ثبت نشده است</div>');
  }

  // چیپ‌های دستهٔ بازار نیاز (عین چیپ‌های ویترینم، فیلتر مستقل از صفحهٔ ویترین)
  function renderNeedChips() {
    const el = $('#needChips');
    if (!el) return;
    el.innerHTML =
      `<button class="cat-chip ${!state.needCat ? 'active' : ''}" data-needcat="">همه</button>` +
      Object.entries(CFG.CATEGORIES).map(([k, c]) =>
        `<button class="cat-chip ${state.needCat === k ? 'active' : ''}" data-needcat="${k}"
           style="${chipColorStyle(k, state.needCat === k)}">${icon(c.icon)} ${c.label}</button>`
      ).join('');
  }

  // ── رندر کلی بر اساس نمای فعلی ──
  // ── پاسپورت کانال (عین الگوی channel.html ویترینم) ──
  function faDate(iso) {
    try {
      return new Date(iso).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return ''; }
  }
  // لیگ — عین channel.html ویترینم: بر پایهٔ عضو واقعی، با fallback رأی
  function getLeague(c) {
    const members = Number(c.member_count || 0);
    const votes = Number(c.votes || 0);
    const base = members > 0 ? members : votes;
    if (base >= 10000) return { text: 'الماس' };
    if (base >= 1000) return { text: 'سپیدار' };
    if (base >= 100) return { text: 'استوار' };
    return { text: 'نوپا' };
  }
  async function renderPassport() {
    const box = $('#passportBox');
    if (!box) return;
    const id = currentChannelId();
    if (!id) { box.innerHTML = '<div class="empty">کانال یافت نشد</div>'; return; }
    if (!state.channels) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      loadChannels().then(() => { if (currentView() === 'channel') renderPassport(); })
        .catch(() => { box.innerHTML = '<div class="empty">بارگذاری نشد</div>'; });
      return;
    }
    const c = state.channels.find((x) => String(x.id) === String(id));
    if (!c) { box.innerHTML = '<div class="empty">کانال یافت نشد</div>'; return; }
    await loadBookmarks();
    const cat = CFG.CATEGORIES[c.category] || { label: 'سایر', color: '#6B7280', icon: 'store' };
    const kindLabel = { channel: 'کانال', group: 'گروه', business: 'کسب‌وکار', product: 'محصول' }[c.kind] || '';
    const members = Number(c.member_count || 0);
    const votes = Number(c.votes || 0);
    const clicks = clickCount(c.id);
    const pulse = getPulse(c);
    const league = getLeague(c);
    const voted = hasVoted(c.id);
    const avatar = (c.avatar_url || '').trim()
      ? `<img src="${esc(c.avatar_url)}" alt="${esc(c.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.parentNode.textContent='${esc(c.avatar_char || (c.name || 'ک').slice(0, 1))}'">`
      : esc(c.avatar_char || (c.name || 'ک').slice(0, 1));
    // عین ویترینم: فقط برچسب دسته، بدون آیکون (SVG بی‌مقیاس هدر را می‌شکست)
    const catLabel = cat.label;
    box.innerHTML = `
      <div class="passport" data-cat="${esc(c.category || '')}">
        <div class="passport__top">
          <div class="passport__avatar">${avatar}</div>
          <div class="passport__id">
            <div class="passport__name-row">
              <h1 class="passport__name">${esc(c.name)}</h1>
            </div>
            <div class="passport__name-row" style="margin-top:4px">
              <span class="passport__cat">${catLabel}</span>
              ${c.eitaa_verified ? `<span class="badge badge--vitrine" title="تأییدشده توسط مینی ویترین">${icon('check')} تایید مینی ویترین</span>` : ''}
            </div>
          </div>
        </div>
        <div class="passport__body">
          ${(c.description || '').trim() ? `<p class="passport__desc">${esc(c.description.trim())}</p>` : ''}
          <div class="stats">
            <div class="stat"><b>${faDigits(members)}</b><span>عضو واقعی</span></div>
            <div class="stat"><b>${faDigits(votes)}</b><span>رأی</span></div>
            <div class="stat"><b>${faDigits(clicks)}</b><span>کلیک یکتا</span></div>
            <div class="stat"><b>${faDigits(c.score || 0)}</b><span>امتیاز ویترینم</span></div>
            <div class="stat"><b>${league.text}</b><span>لیگ</span></div>
            <div class="stat"><b class="pulse-badge ${pulse.cls}">${pulse.text}</b><span>وضعیت فعالیت</span></div>
            ${c.last_post_at ? `<div class="stat stat--wide"><b>${lastActivityLabel(c.last_post_at).replace('آخرین فعالیت: ', '')}</b><span>آخرین پست</span></div>` : ''}
            ${c.created_at ? `<div class="stat stat--wide"><b>${faDate(c.created_at)}</b><span>عضویت در مینی ویترین</span></div>` : ''}
          </div>
          <div class="passport__actions">
            <span class="btn-vote ${voted ? 'voted' : ''}" data-id="${c.id}" data-count="${votes}" title="رأی با قلب">${icon('heart')} ${faDigits(votes)}</span>
            <button class="btn-go" data-id="${c.id}" data-link="${esc(c.link)}">مشاهده کانال در ایتا</button>
          </div>
          <div class="detail-actions">
            ${shareBtn('channel/' + c.id, c.name)}
            ${bookmarkBtn('channel', c.id, c.name)}
          </div>
          <div class="passport__link">${esc(c.link)}</div>
        </div>
      </div>`;
  }

  // ── اکسپلور پست‌ها: خواندن REST مستقیم از channel_posts (رایگان، صفر اینوکیشن) ──
  let xpCache = null;
  let xpStats = {}; // آمار تعامل هر پست (post_id → {views,taps,likes,saves})
  let xpCat = 'all';
  // وزن نمرهٔ تعامل: بازدید اسکرول ۱، تپ «مشاهده در ایتا» ۲، لایک ۴، ذخیره ۶
  const XP_W = { views: 1, taps: 2, likes: 4, saves: 6 };
  const xpScore = (s) => (s ? (s.views || 0) * XP_W.views + (s.taps || 0) * XP_W.taps + (s.likes || 0) * XP_W.likes + (s.saves || 0) * XP_W.saves : 0);
  // لایک/ذخیرهٔ هر دستگاه در localStorage؛ پست‌های دیده‌شده در اسکرول در sessionStorage (هر بازهٔ کاری یک‌بار)
  let xpLiked = new Set(JSON.parse(localStorage.getItem('xpLiked') || '[]'));
  let xpSaved = new Set(JSON.parse(localStorage.getItem('xpSaved') || '[]'));
  // حالت مدیر برای حذف پست تازه‌ها از داخل برنامک (صفر اینوکیشن؛ RPC امن دیتابیس)
  let xpAdmin = false;
  let xpSeen = new Set(JSON.parse(sessionStorage.getItem('xpSeen') || '[]'));
  const xpPersist = () => {
    try {
      localStorage.setItem('xpLiked', JSON.stringify([...xpLiked]));
      localStorage.setItem('xpSaved', JSON.stringify([...xpSaved]));
      sessionStorage.setItem('xpSeen', JSON.stringify([...xpSeen]));
    } catch (e) {}
  };

  function xpTime(iso) {
    try {
      const d = new Date(iso);
      const now = new Date();
      const hm = d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
      if (d.toDateString() === now.toDateString()) return 'امروز ' + hm;
      const y = new Date(now); y.setDate(y.getDate() - 1);
      if (d.toDateString() === y.toDateString()) return 'دیروز ' + hm;
      return d.toLocaleDateString('fa-IR', { month: 'long', day: 'numeric' }) + '، ' + hm;
    } catch (e) { return 'زمان نامشخص'; }
  }

  function xpCard(r, top) {
    const ch = r.channels || {};
    const cat = CFG.CATEGORIES[ch.category] || CFG.CATEGORIES.local;
    const ava = ch.avatar_url
      ? `<img src="${esc(ch.avatar_url)}" alt="" loading="lazy">`
      : esc(ch.avatar_char || (ch.name || '؟').slice(0, 1));
    const text = r.text || '';
    const media = r.media_url ? `<img class="xp-img" src="${esc(r.media_url)}" alt="" loading="lazy">` : '';
    const link = (ch.link && r.eitaa_id && !String(ch.link).includes('joinchat'))
      ? String(ch.link).replace(/\/$/, '') + '/' + r.eitaa_id
      : ch.link;
    const st = xpStats[r.id] || {};
    const views = (st.views || 0) + (st.taps || 0);
    const liked = xpLiked.has(r.id);
    const saved = xpSaved.has(r.id);
    return `<article class="xp-card" data-xpid="${r.id}">
      <div class="xp-head" style="--xc:${cat.color};--xc-bg:${cat.color}1F;--xc-bd:${cat.color}40">
        <span class="xp-ava" style="--ac:${cat.color}">${ava}</span>
        <div style="flex:1;min-width:0">
          <div class="xp-name">${esc(ch.name || '')}${top ? ` <span class="xp-top">${icon('star')} برترین تعامل</span>` : ''}</div>
          <div class="xp-meta">${icon('clock')} ${esc(xpTime(r.posted_at))}${views ? ` <span class="xp-views">${icon('eye')} ${faDigits(fmtMembers(views))} بازدید</span>` : ''}</div>
        </div>
        <span class="biz-card__cat" style="color:${cat.color};background:${cat.color}1A">${icon(cat.icon)} ${cat.label}</span>
      </div>
      ${text ? `<div class="xp-text is-clamped">${esc(text)}</div>` : ''}
      ${media}
      <div class="xp-actions">
        <button class="xp-act ${liked ? 'on like' : 'like'}" data-act="like" data-xpid="${r.id}">${icon('heart')} <span>${faDigits(fmtMembers(st.likes || 0))}</span></button>
        <button class="xp-act ${saved ? 'on save' : 'save'}" data-act="save" data-xpid="${r.id}">${icon('bookmark')} <span>${faDigits(fmtMembers(st.saves || 0))}</span></button>
        ${xpAdmin ? `<button class="xp-act xp-del" data-act="del" data-xpid="${r.id}" title="حذف توسط مدیر">${icon('trash')}<span></span></button>` : ''}
        ${link ? `<a class="xp-go" href="${esc(link)}">مشاهده در ایتا</a>` : ''}
      </div>
    </article>`;
  }

  // رنگ چیپ دسته: فعال = توپرِ رنگ دسته، غیرفعال = ته‌رنگِ همان رنگ (عین رنگ‌بندی ویترینم)
  const chipColorStyle = (key, active) => {
    if (key === 'all') return active ? 'background:var(--primary);color:#fff;border-color:transparent' : '';
    const c = CFG.CATEGORIES[key].color;
    return active ? `background:${c};color:#fff;border-color:transparent` : `color:${c};background:${c}14;border-color:${c}40`;
  };

  function renderXpChips() {
    const used = new Set(xpCache.map((r) => r.channels && r.channels.category));
    const cats = ['all', ...Object.keys(CFG.CATEGORIES).filter((k) => used.has(k))];
    $('#xpChips').innerHTML = cats.map((c) => {
      const lbl = c === 'all' ? 'همه' : CFG.CATEGORIES[c].label;
      return `<button class="cat-chip ${xpCat === c ? 'active' : ''}" data-xpcat="${c}" style="${chipColorStyle(c, xpCat === c)}">${lbl}</button>`;
    }).join('');
  }

  async function renderExplore() {
    const list = $('#xpList');
    if (!xpCache) {
      list.innerHTML = '<div class="xp-empty">در حال بارگذاری…</div>';
      try {
        const res = await rest('channel_posts?select=id,text,media_url,posted_at,eitaa_id,channels!inner(id,name,link,avatar_url,avatar_char,category)&order=posted_at.desc.nullslast,id.desc&limit=60');
        xpCache = Array.isArray(res) ? res : [];
      } catch (e) { xpCache = []; }
      // آمار تعامل مینی‌ویترینی (جدول post_stats) — بازدید ایتا نمایش داده نمی‌شود
      if (xpCache.length) {
        try {
          const vs = await rest(`post_stats?select=post_id,views,taps,likes,saves&post_id=in.(${xpCache.map((r) => r.id).join(',')})`);
          (Array.isArray(vs) ? vs : []).forEach((v) => { xpStats[v.post_id] = v; });
        } catch (e) {}
      }
    }
    renderXpChips();
    // وضعیت مدیر: فقط یک بار در هر نشست پرسیده می‌شود (RPC امن، رایگان)
    xpAdmin = await adminState();
    let rows;
    if (xpCat === 'all') {
      // جایگاه ۱ تا ۵: پنج پستِ برتر از نظر نمرهٔ تعامل (بازدید+تپ+لایک+ذخیره) — هر کانالی شانس دیده‌شدن دارد
      const ranked = xpCache.map((r) => ({ r, s: xpScore(xpStats[r.id]) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 5).map((x) => x.r);
      const topIds = new Set(ranked.map((r) => r.id));
      rows = [...ranked, ...xpCache.filter((r) => !topIds.has(r.id))];
    } else {
      rows = xpCache.filter((r) => r.channels && r.channels.category === xpCat);
    }
    // تبلیغ‌های جایگاه ویژه (۳ جایگاه) — یک فراخوانی RPC رایگان با چرخش خودکار
    try {
      const ads = await restPost('rpc/explore_ads_active');
      renderXpAds(Array.isArray(ads) ? ads : []);
    } catch (e) { renderXpAds([]); }
    list.innerHTML = (rows.length
      ? rows.map((r) => xpCard(r, xpCat === 'all' && rows.indexOf(r) < 5 && xpScore(xpStats[r.id]) > 0)).join('')
      : '<div class="xp-empty">هنوز پستی جمع‌آوری نشده. جمع‌آوری خودکار هر ۶ ساعت انجام می‌شود.</div>');
    watchXpScroll();
  }

  // ── کارت جایگاه ویژهٔ تبلیغ: تا ۳ تبلیغ فعال، با همان الگوی سربرگ پست ──
  function renderXpAds(ads) {
    const box = $('#xpAds');
    if (!box) return;
    if (!ads.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="xp-ads-card">
      <div class="xp-ads-head">${icon('star')} جایگاه ویژه تبلیغ</div>
      ${ads.map((a) => `
        <a class="xp-ad" data-adid="${a.id}" href="${esc(a.link)}">
          ${a.banner_url ? `<img class="xp-ad__banner" src="${esc(a.banner_url)}" alt="بنر تبلیغ">` : ''}
          <div class="xp-ad__row">
            ${a.avatar_url
              ? `<img class="xp-ad__ava" src="${esc(a.avatar_url)}" alt="">`
              : `<span class="xp-ad__ava" style="font-weight:800;font-size:14px">${esc(String(a.title || 'ک').trim().slice(0, 1))}</span>`}
            <div class="xp-ad__info">
              <b>${esc(a.title)}</b>
              <span class="xp-ad__badge">${icon('star')} جایگاه ویژه</span>
              ${a.descr ? `<span class="xp-ad__desc">${esc(a.descr)}</span>` : ''}
              ${a.members ? `<span class="xp-ad__members"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="10" cy="8" r="3.2"/><path d="M19 19v-1.2a3.2 3.2 0 0 0-2.4-3"/><path d="M14.8 5.2a3.2 3.2 0 0 1 0 5.6"/></svg> ${faDigits(fmtMembers(a.members))} عضو</span>` : ''}
            </div>
            <span class="xp-ad__views">${icon('eye')} ${faDigits(fmtMembers(a.views || 0))} بازدید</span>
          </div>
          <span class="xp-ad__cta">ورود به کانال <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="14 6 8 12 14 18"/></svg></span>
        </a>`).join('')}
    </div>`;
    watchXpAds();
  }

  // شمارش بازدید تبلیغ: هر تبلیغ در هر نشست یک‌بار (وقتی نیمهٔ کارت دیده شد)
  const xpAdSeen = new Set(JSON.parse(sessionStorage.getItem('xpAdSeen') || '[]'));
  let xpAdObserver = null;
  function watchXpAds() {
    if (xpAdObserver) xpAdObserver.disconnect();
    const cards = [...document.querySelectorAll('.xp-ad')];
    if (!cards.length) return;
    xpAdObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        xpAdObserver.unobserve(el);
        const id = Number(el.dataset.adid);
        if (!id || xpAdSeen.has(id)) return;
        xpAdSeen.add(id);
        try { sessionStorage.setItem('xpAdSeen', JSON.stringify([...xpAdSeen])); } catch (e) {}
        // RPC اتمیک: +۱ بازدید؛ اگر به سقف رسید، تبلیغ بسته و گزارشش ذخیره می‌شود
        restPost('rpc/explore_ad_view', { p_ad: id })
          .then((rows) => {
            const v = Array.isArray(rows) ? rows[0] : rows;
            const span = el.querySelector('.xp-ad__views');
            if (span && v != null) span.innerHTML = `${icon('eye')} ${faDigits(fmtMembers(Number(v)))} بازدید`;
          })
          .catch(() => {});
      });
    }, { threshold: 0.5 });
    cards.forEach((c) => xpAdObserver.observe(c));
  }

  // شیت راهنمای تازه‌ها: همان متن دو کارت قبلی، تمیز و هایلایت‌شده
  function openXpHelp() {
    const old = document.querySelector('.share-sheet');
    if (old) old.remove();
    const sheet = document.createElement('div');
    sheet.className = 'share-sheet';
    sheet.innerHTML = `
      <div class="share-sheet__back"></div>
      <div class="share-sheet__panel">
        <div class="share-sheet__title">راهنمای تازه‌ها</div>
        <div class="xp-help-body">
          <div class="xp-help-li">${icon('clock')}<p><b>تازه‌ها</b> — آخرین پست‌های کانال‌های عضو مینی ویترین؛ <mark>جمع‌آوری خودکار</mark> پست‌های منتخب کانال‌های عضو.</p></div>
          <div class="xp-help-li">${icon('star')}<p>پست‌های نشان‌دارِ <mark>«برترین تعامل»</mark> بر اساس تعامل واقعی کاربران (<mark>بازدید، لایک، ذخیره</mark>) صدرنشین می‌شوند — <mark>هر کانال با هر تعداد فالوور</mark> شانس دیده‌شدن دارد.</p></div>
          <div class="xp-help-li">${icon('eye')}<p>بازدید پست‌ها با <mark>اسکرول</mark> شمرده می‌شود و تپ روی «مشاهده»، لایک و ذخیره هم در نمرهٔ تعامل می‌آید.</p></div>
        </div>
        <button class="share-sheet__opt share-sheet__close" data-s="close">بستن</button>
      </div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener('click', (e) => {
      if (e.target.closest('[data-s]')) sheet.remove();
    });
  }

  // بازگشت از ایتا: تکانهٔ رندر برای رفع قفل نمایش، برگشت به همان جای اسکرول
  // (رفع پریدن به پایین صفحه در برنامک) و تازه‌سازی کامل نما با شمارنده‌های تازه از دیتابیس.
  let backScrollY = 0;
  window.addEventListener('pagehide', () => { backScrollY = window.scrollY; });
  window.addEventListener('pageshow', (e) => {
    document.body.style.transform = 'translateZ(0)';
    requestAnimationFrame(() => {
      document.body.style.transform = '';
      if (backScrollY) window.scrollTo(0, backScrollY);
    });
    if (e.persisted) {
      state.clicks = null;
      render();
    }
  });

  // بازدیدِ اسکرول: وقتی کارت حدود نصف صفحه دیده شد، در هر بازهٔ کاری یک‌بار شمرده می‌شود
  let xpObserver = null;
  function watchXpScroll() {
    if (xpObserver) xpObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    xpObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const pid = Number(en.target.dataset.xpid);
        xpObserver.unobserve(en.target);
        if (pid && !xpSeen.has(pid)) { xpSeen.add(pid); xpPersist(); bumpXpStat(pid, 'views'); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' }); // حساس‌تر از قبل: به محض نمایان‌شدنِ بیشترِ کارت، بازدید می‌خورد
    document.querySelectorAll('.xp-card').forEach((c) => xpObserver.observe(c));
  }

  // upsert صفر-اینوکیشن با anon روی post_stats؛ delta برای لایک/ذخیره می‌تواند منفی باشد
  async function bumpXpStat(pid, field, delta) {
    if (!pid || !XP_W[field]) return;
    const d = delta === -1 ? -1 : 1;
    const st = xpStats[pid] || {};
    const cur = Math.max(0, (st[field] || 0) + d);
    st[field] = cur;
    xpStats[pid] = st;
    // اول نمایش زنده (همان لحظه، حتی اگر صفحه در حال رفتن به ایتا باشد)، بعد ارسال
    const card = document.querySelector(`.xp-card[data-xpid="${pid}"]`);
    if (card) {
      if (field === 'views' || field === 'taps') {
        const span = card.querySelector('.xp-views');
        const total = (st.views || 0) + (st.taps || 0);
        if (span) span.innerHTML = `${icon('eye')} ${faDigits(fmtMembers(total))} بازدید`;
        else if (total) {
          const meta = card.querySelector('.xp-meta');
          if (meta) meta.insertAdjacentHTML('beforeend', ` <span class="xp-views">${icon('eye')} ${faDigits(fmtMembers(total))} بازدید</span>`);
        }
      } else {
        const btn = card.querySelector(`.xp-act[data-act="${field === 'likes' ? 'like' : 'save'}"] span`);
        if (btn) btn.textContent = faDigits(fmtMembers(cur));
      }
    }
    try {
      await fetch(`${CFG.API_URL}/post_stats?on_conflict=post_id`, {
        method: 'POST',
        // keepalive: اگر همین لحظه صفحه به ایتا برود، درخواست ثبت شمارنده لغو نمی‌شود
        keepalive: true,
        headers: { ...HEADERS, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates' },
      // نکتهٔ مهم: merge-duplicates کل ردیف را جایگزین می‌کند؛ پس هر چهار فیلد باید نوشته شود
      // وگرنه هر bump، بقیهٔ شمارنده‌ها (بازدید/لایک/ذخیره) را صفر می‌کرد (باگ صفرشدن بعد از بازگشت از ایتا).
      body: JSON.stringify([{ post_id: pid, views: st.views || 0, taps: st.taps || 0, likes: st.likes || 0, saves: st.saves || 0 }]),
      });
    } catch (e) {}
  }

  // حذف پست تازه‌ها توسط مدیر: تپ اول = «مطمئنی؟»، تپ دوم = حذف با RPC امن (صفر اینوکیشن)
  async function adminDeleteXpPost(btn) {
    const pid = Number(btn.dataset.xpid);
    const ok = await adminTwoTapDelete(btn, 'rpc/admin_delete_post', { p_post_id: pid }, 'پست حذف شد');
    if (ok) {
      xpCache = (xpCache || []).filter((r) => r.id !== pid);
      delete xpStats[pid];
      const card = btn.closest('.xp-card');
      if (card) card.remove();
    }
  }

  function toggleXpAct(act, pid) {    const set = act === 'like' ? xpLiked : xpSaved;
    const field = act === 'like' ? 'likes' : 'saves';
    if (set.has(pid)) { set.delete(pid); bumpXpStat(pid, field, -1); }
    else { set.add(pid); bumpXpStat(pid, field, 1); }
    xpPersist();
    // ذخیرهٔ پست در بوکمارک‌های پروفایل هم ثبت می‌شود (مثل کانال/کسب‌وکار/نیاز)
    if (act === 'save') {
      const r = (xpCache || []).find((x) => x.id === pid);
      const title = r ? String(r.text || '').trim().slice(0, 80) || 'پست تازه‌ها' : 'پست تازه‌ها';
      toggleBookmark('post', pid, title).catch(() => {});
    }
    // بدون رندر دوباره: جایگاه کارت‌ها ثابت می‌ماند و فقط دکمه و عددش عوض می‌شود.
    // رتبه‌بندی برترین‌ها هنگام ورود دوباره به اکسپلور (رفرش) به‌روز می‌شود.
    const btn = document.querySelector(`.xp-card[data-xpid="${pid}"] .xp-act[data-act="${act}"]`);
    if (btn) btn.classList.toggle('on', set.has(pid));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-xpcat]');
    if (b) { xpCat = b.dataset.xpcat; renderExplore(); return; }
    const act = e.target.closest('.xp-act');
    if (act && act.dataset.act === 'del') { adminDeleteXpPost(act); return; }
    if (act) { toggleXpAct(act.dataset.act, Number(act.dataset.xpid)); return; }
    const go = e.target.closest('.xp-go');
    if (go) {
      e.preventDefault();
      const card = go.closest('.xp-card');
      if (card) bumpXpStat(Number(card.dataset.xpid), 'taps');
      openExternal(go.getAttribute('href'));
      return;
    }
    const dl = e.target.closest('.detail-link');
    if (dl && dl.getAttribute('href') && /^https?:/.test(dl.getAttribute('href'))) {
      e.preventDefault();
      openExternal(dl.getAttribute('href'));
      return;
    }
    // تبلیغ جایگاه ویژه: تپ = باز کردن لینک (بازدیدِ نمایش جداگانه با اسکرول شمرده می‌شود)
    const ad = e.target.closest('.xp-ad');
    if (ad) {
      e.preventDefault();
      openExternal(ad.getAttribute('href'));
      return;
    }
    if (e.target.closest('#xpHelpBtn')) { openXpHelp(); return; }
  });

  function render() {
    const v = currentView();
    const hdr = document.querySelector('header.header');
    if (hdr) hdr.hidden = false; // هر ناوبری هدر را برمی‌گرداند؛ حسابِ ادمین دوباره پنهانش می‌کند
    VIEWS.forEach((name) => {
      const el = $('#view-' + name);
      if (el) el.hidden = name !== v;
    });
    setActiveNav(v);
    window.scrollTo(0, 0);

    if (v === 'home') {
      renderSlides();
      renderFeatured();
      renderCatChips();
      renderBusinesses();
      renderWeek();
      renderNeedPreview();
    }
    if (v === 'cats') { renderTypeChips(); renderCatChips(); renderCats(); updateVotePill(); }
    if (v === 'explore') { renderExplore(); }
    if (v === 'needs') { renderNeedForm(); renderNeedChips(); renderNeeds(); }
    if (v === 'account') renderAccount();
    if (v === 'channel') { loadClickStats().then(renderPassport); }
    if (v === 'need') renderNeedDetail(currentNeedId());
    if (v === 'biz') { if (currentBizId()) renderBizDetail(currentBizId()); else renderBizPage(); }
  }

  // صفحهٔ کسب‌وکار: فهرست کامل از REST (رایگان) + راه ثبت
  // کسب‌وکار هفته: چرخش خودکار روی همهٔ کسب‌وکارهای فعال؛ هر هفته (۷ روز)
  // یکی دیگر، به‌ترتیب تازگی — انگیزهٔ ثبت و ماندن (ایدهٔ دستیار، تأیید کاربر)
  function bizOfWeek(list) {
    if (!list.length) return null;
    const week = Math.floor(Date.now() / (7 * 86400000));
    return list[week % list.length];
  }
  function renderBizPage() {
    const box = $('#bizPageList');
    const list = state.businesses || CFG.BUSINESSES;
    const w = bizOfWeek(list);
    const featured = w ? `
      <div class="biz-week">
        <div class="biz-week__badge">${icon('star')} کسب‌وکار هفته</div>
        ${bizCard(w)}
      </div>` : '';
    box.innerHTML = featured + (list.length
      ? `<div class="biz-slider">${list.map(bizCard).join('')}</div>`
      : '<div class="empty">هنوز کسب‌وکاری ثبت نشده است</div>');
  }

  // نمای بازشدهٔ کارت کسب‌وکار (#biz/<id>): اطلاعات کامل + اشتراک‌گذاری + ذخیره
  async function renderBizDetail(id) {
    const box = $('#bizPageList');
    let b = (state.businesses || []).find((x) => String(x.id) === String(id));
    if (!b) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      try {
        b = (await rest(`businesses?select=id,name,text,icon,link,category,city,contact,photo,created_at&id=eq.${encodeURIComponent(id)}&limit=1`))[0];
      } catch (e) { /* پیام پایین می‌آید */ }
      if (!b) { box.innerHTML = '<div class="empty">این کسب‌وکار پیدا نشد</div>'; return; }
    }
    const cat = CFG.CATEGORIES[b.category];
    const ic = cat ? cat.icon : (b.icon in ICONS ? b.icon : 'store');
    const color = cat ? cat.color : '#6B7280';
    await loadBookmarks();
    box.innerHTML = `
      <div class="detail-card" style="border-top:3px solid ${color}">
        <div class="detail-head">
          <div class="biz-icon" style="color:${color};background:${color}1A">${icon(ic)}</div>
          <div class="detail-head__txt">
            <h2>${esc(b.name)}</h2>
            ${cat ? `<span class="chip" style="color:${color};background:${color}1A">${esc(cat.label)}</span>` : ''}
          </div>
        </div>
        <p class="detail-text">${esc(b.text)}</p>
        ${b.photo ? `<div class="detail-photo"><img src="${esc(b.photo)}" alt="${esc(b.name)}" loading="lazy" onerror="this.parentElement.remove()"></div>` : ''}
        ${b.city ? `<p class="detail-date detail-city">${icon('pin')} ${esc(b.city)}</p>` : ''}
        ${b.contact ? `
          <div class="detail-contact">
            <span class="detail-contact__label">${icon('chat')} راه ارتباطی</span>
            ${/^@/.test(b.contact.trim())
              ? `<a class="detail-contact__val" dir="ltr" target="_blank" rel="noopener" href="https://eitaa.com/${esc(b.contact.trim().slice(1))}">${esc(b.contact)}</a>`
              : `<span class="detail-contact__val" dir="ltr">${esc(b.contact)}</span>`}
            <button class="detail-contact__copy" id="copyContact" type="button">کپی</button>
          </div>` : ''}
        ${b.created_at ? `<p class="detail-date">ثبت‌شده در ${faDate(b.created_at)}</p>` : ''}
        <div class="detail-actions">
          ${shareBtn('biz/' + b.id, b.name)}
          ${bookmarkBtn('business', b.id, b.name)}
        </div>
        ${b.link ? `<a class="btn-primary detail-link" href="${esc(b.link)}" target="_blank" rel="noopener">${icon('eye')} مشاهده در ایتا</a>` : ''}
        <p class="disclaimer">مینی‌ویترین فقط نمایشگر آگهی است؛ معامله در ایتا و مستقیم با فروشنده انجام می‌شود و مسئولیت آن با طرفین معامله است. <a href="#terms">قوانین کامل</a></p>
      </div>`;
    // حذف کسب‌وکار توسط مدیر (دومپ تأیید؛ RPC امن، صفر اینوکیشن)
    if (await adminState()) {
      const delRow = document.createElement('div');
      delRow.className = 'admin-del-row';
      delRow.innerHTML = `<button class="admin-act no admin-del-btn" id="adminDelBizBtn" type="button">${icon('trash')}<span>حذف این کسب‌وکار (مدیر)</span></button>`;
      box.appendChild(delRow);
      const delBtn = $('#adminDelBizBtn');
      delBtn.addEventListener('click', async () => {
        const ok = await adminTwoTapDelete(delBtn, 'rpc/admin_delete_business', { p_biz_id: Number(id) }, 'کسب‌وکار حذف شد');
        if (ok) {
          state.businesses = (state.businesses || []).filter((x) => String(x.id) !== String(id));
          location.hash = '#biz';
        }
      });
    }
    const copyBtn = $('#copyContact');
    if (copyBtn) copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText(b.contact); toast('کپی شد'); }
      catch (e) { toast('کپی نشد؛ دستی انتخاب کن'); }
    };
  }

  // ── حساب: ورود با ایتا (initData) یا وضعیت واردشده + نیازهای من (REST رایگان) ──
  // پنل مدیریت داخل برنامک: فهرست ثبت‌های در انتظار + تأیید/رد (RPC امن، صفر اینوکیشن)
  let adminPendingCache = null;
  async function renderAdminPending() {
    const box = $('#adminPendingBox');
    if (!box) return;
    if (!adminPendingCache) {
      const s = window.VMiniAuth && window.VMiniAuth.current();
      try {
        adminPendingCache = (await restPost('rpc/admin_pending_submissions', { p_token: s.token })) || [];
      } catch (e) {
        box.innerHTML = '<div class="empty">دریافت ثبت‌های در انتظار ناموفق بود</div>';
        return;
      }
    }
    box.innerHTML = (adminPendingCache || []).length
      ? adminPendingCache.map((r) => `
          <div class="mysub-item">
            <div class="mysub-row">
              <b>${esc(r.name)}</b>
              <span class="chip" style="background:#FFFBEB;color:#B45309">${r.kind === 'business' ? 'کسب‌وکار' : r.kind === 'group' ? 'گروه' : 'کانال'}</span>
              ${r.ownership_verified ? '<span class="chip" style="background:#ECFDF5;color:#16A34A">مالکیت تأیید شده</span>' : ''}
            </div>
            <div class="verify-text" style="margin:6px 0 4px" dir="auto">${esc(r.link)}${r.city ? ' · ' + esc(r.city) : ''}${r.contact ? ' · ' + esc(r.contact) : ''}</div>
            <div class="admin-act-row">
              <button class="admin-act ok" data-subact="approve" data-subid="${r.id}" type="button">تأیید</button>
              <button class="admin-act no" data-subact="reject" data-subid="${r.id}" type="button">رد</button>
              <button class="admin-act no" data-subact="delete" data-subid="${r.id}" type="button">حذف</button>
            </div>
          </div>`).join('')
      : '<div class="empty">ثبت در انتظاری نیست؛ همه‌چیز بررسی شده است</div>';
  }
  async function onAdminSubAction(e) {
    const b = e.target.closest('[data-subact]');
    if (!b) return;
    const sid = Number(b.dataset.subid);
    const act = b.dataset.subact;
    const approve = act === 'approve';
    const isDelete = act === 'delete';
    if ((approve || isDelete) && b.dataset.confirm !== '1') {
      b.dataset.confirm = '1';
      b.textContent = 'مطمئنی؟';
      setTimeout(() => { if (b.isConnected && b.dataset.confirm === '1') { b.dataset.confirm = ''; b.textContent = approve ? 'تأیید' : 'حذف'; } }, 4000);
      return;
    }
    b.disabled = true;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    try {
      if (isDelete) {
        const r = await restPost('rpc/admin_delete_submission', { p_sub_id: sid, p_token: s.token });
        if (r === true) {
          adminPendingCache = (adminPendingCache || []).filter((x) => x.id !== sid);
          toast('ثبت حذف شد');
          renderAdminPending();
        } else { toast('دسترسی نداری'); b.disabled = false; }
        return;
      }
      const r = await restPost('rpc/admin_review_submission', { p_sub_id: sid, p_approve: approve, p_token: s.token });
      if (r === 'duplicate') {
        adminPendingCache = (adminPendingCache || []).filter((x) => x.id !== sid);
        toast('این لینک قبلاً تأیید شده و در ویترین هست؛ ردیف تکراری ساخته نشد');
        renderAdminPending();
      } else if (r && r !== 'denied') {
        adminPendingCache = (adminPendingCache || []).filter((x) => x.id !== sid);
        toast(approve ? 'تأیید شد و در ویترین آمد' : 'رد شد');
        renderAdminPending();
      } else { toast('دسترسی نداری'); b.disabled = false; }
    } catch (err) { toast('عملیات ناموفق بود'); b.disabled = false; }
  }

  // فهرست کسب‌وکارهای ویترین در پنل ادمین + حذف (RPC امن، صفر اینوکیشن)
  async function renderAdminBizList() {
    const box = $('#adminBizBox');
    if (!box) return;
    let rows = [];
    try {
      rows = await rest('businesses?select=id,name,category,city,link&status=eq.approved&order=id.desc&limit=100');
    } catch (e) {
      box.innerHTML = '<div class="empty">دریافت کسب‌وکارها ناموفق بود</div>';
      return;
    }
    box.innerHTML = rows.length
      ? rows.map((r) => `
          <div class="mysub-item">
            <div class="mysub-row">
              <b>${esc(r.name)}</b>
              ${r.city ? `<span class="chip" style="background:#ECFDF5;color:#047857">${esc(r.city)}</span>` : ''}
            </div>
            <div class="verify-text" style="margin:4px 0 6px" dir="auto">${esc(r.link || '')}</div>
            <div class="admin-act-row">
              <button class="admin-act no admin-del-btn" data-bizdel="${r.id}" type="button">${icon('trash')} حذف</button>
            </div>
          </div>`).join('')
      : '<div class="empty">کسب‌وکاری در ویترین نیست</div>';
  }
  async function onAdminBizDelete(e) {
    const b = e.target.closest('[data-bizdel]');
    if (!b) return;
    if (b.dataset.confirm !== '1') {
      b.dataset.confirm = '1';
      b.textContent = 'مطمئنی؟';
      setTimeout(() => { if (b.isConnected && b.dataset.confirm === '1') { b.dataset.confirm = ''; b.innerHTML = icon('trash') + ' حذف'; } }, 4000);
      return;
    }
    b.disabled = true;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    try {
      await restPost('rpc/admin_delete_business', { p_biz_id: Number(b.dataset.bizdel), p_token: s.token });
      state.businesses = (state.businesses || []).filter((x) => String(x.id) !== String(b.dataset.bizdel));
      toast('کسب‌وکار حذف شد');
      renderAdminBizList();
    } catch (err) { toast('حذف ناموفق بود'); b.disabled = false; }
  }

  // ─── پنل مدیریت اختصاصی ادمین (حساب من) ───────────────────────────
  // همهٔ داده‌ها با REST/RPC امن (صفر اینوکیشن)؛ جستجو/فیلتر/مرتب‌سازی سمت کلاینت
  const adm = { tab: 'pending', q: '', cat: '', sort: 'new', ready: false, loading: false,
    data: { channels: [], businesses: [], needs: [], posts: [], pending: [], edits: [] } };

  async function renderAdminPanel() {
    if (!adm.ready && !adm.loading) {
      adm.loading = true;
      const s = window.VMiniAuth && window.VMiniAuth.current();
      const [ch, bz, nd, ps, pd, er] = await Promise.allSettled([
        rest('channels?select=id,name,kind,category,link,member_count,votes,status&order=id.desc&limit=200'),
        rest('businesses?select=id,name,category,city,link,status,created_at&order=id.desc&limit=200'),
        rest('needs?select=id,title,category,status,created_at&order=id.desc&limit=200'),
        rest('channel_posts?select=id,text,posted_at,channels!inner(name,category)&order=posted_at.desc&limit=100'),
        restPost('rpc/admin_pending_submissions', { p_token: s.token }),
        restPost('rpc/admin_edit_requests', { p_token: s.token })
      ]);
      adm.data.channels = ch.status === 'fulfilled' ? (ch.value || []) : [];
      adm.data.businesses = bz.status === 'fulfilled' ? (bz.value || []) : [];
      adm.data.needs = nd.status === 'fulfilled' ? (nd.value || []) : [];
      adm.data.posts = ps.status === 'fulfilled' ? (ps.value || []) : [];
      adm.data.pending = pd.status === 'fulfilled' ? (pd.value || []) : [];
      adm.data.edits = er.status === 'fulfilled' ? (er.value || []) : [];
      adminPendingCache = adm.data.pending;
      adm.ready = true; adm.loading = false;
      renderAdmCatFilter();
    }
    renderAdmStats();
    renderAdmList();
  }

  function renderAdmCatFilter() {
    const sel = $('#admCat');
    if (!sel) return;
    sel.innerHTML = '<option value="">همهٔ دسته‌ها</option>' +
      Object.entries(CFG.CATEGORIES).map(([k, c]) => `<option value="${k}">${esc(c.label)}</option>`).join('');
    sel.value = adm.cat;
  }

  function admFiltered(key) {
    let rows = adm.data[key] || [];
    const q = adm.q.trim().toLowerCase();
    if (q) rows = rows.filter((r) => {
      const hay = [r.name, r.title, r.link, r.city, r.text, r.target_name, r.channels && r.channels.name]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
    if (adm.cat) rows = rows.filter((r) => r.category === adm.cat || (r.channels && r.channels.category === adm.cat));
    if (adm.sort === 'old') rows = [...rows].reverse();
    if (adm.sort === 'name') rows = [...rows].sort((a, b) => String(a.name || a.title || '').localeCompare(String(b.name || b.title || ''), 'fa'));
    return rows;
  }

  function renderAdmStats() {
    const box = $('#admStats');
    if (!box) return;
    const items = [
      ['channels', 'کانال', 'store'], ['businesses', 'کسب‌وکار', 'store'],
      ['needs', 'نیاز', 'heart'], ['posts', 'پست', 'clock'], ['pending', 'در انتظار', 'star'],
      ['edits', 'ویرایش', 'clock']
    ];
    box.innerHTML = items.map(([k, lbl]) => `
      <button type="button" class="adm-stat ${adm.tab === k ? 'on' : ''}" data-admtab="${k}">
        <b>${faDigits((adm.data[k] || []).length)}</b><span>${lbl}</span>
      </button>`).join('');
    items.forEach(([k]) => { const n = $('#admN-' + k); if (n) n.textContent = faDigits((adm.data[k] || []).length); });
  }

  function admCatChip(cat) {
    const c = CFG.CATEGORIES[cat] || { label: 'سایر', color: '#6B7280' };
    return `<span class="chip" style="background:${c.color}1a;color:${c.color}">${esc(c.label)}</span>`;
  }

  function admRow(key, r) {
    if (key === 'edits') {
      const kLbl = { need: 'نیاز', business: 'کسب‌وکار', product: 'محصول' }[r.kind] || r.kind;
      const p = r.payload || {};
      const rows = Object.entries(p).map(([k, v]) => {
        const shown = k === 'category' ? ((CFG.CATEGORIES[v] || {}).label || v) : String(v);
        return `<div class="verify-text" dir="auto"><b>${ITEM_FIELD_LABELS[k] || k}:</b> ${esc(shown)}</div>`;
      }).join('');
      return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc(r.target_name || '—')}</b>
          <span class="chip" style="background:#FFFBEB;color:#B45309">${kLbl}</span>
        </div>
        <div class="verify-text" style="margin:4px 0 2px">درخواست ویرایش · ${when(r.created_at)}</div>
        ${rows}
        <div class="admin-act-row">
          <button class="admin-act ok" data-editact="approve" data-editid="${r.id}" type="button">تأیید و اعمال</button>
          <button class="admin-act no" data-editact="reject" data-editid="${r.id}" type="button">رد</button>
        </div>
      </div>`;
    }
    if (key === 'pending') return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc(r.name)}</b>
          <span class="chip" style="background:#FFFBEB;color:#B45309">${r.kind === 'business' ? 'کسب‌وکار' : r.kind === 'group' ? 'گروه' : 'کانال'}</span>
        </div>
        <div class="verify-text" style="margin:6px 0 4px" dir="auto">${esc(r.link)}${r.city ? ' · ' + esc(r.city) : ''}${r.contact ? ' · ' + esc(r.contact) : ''}</div>
        <div class="admin-act-row">
          <button class="admin-act ok" data-subact="approve" data-subid="${r.id}" type="button">تأیید</button>
          <button class="admin-act no" data-subact="reject" data-subid="${r.id}" type="button">رد</button>
        </div>
      </div>`;
    if (key === 'channels') return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc(r.name)}</b>
          <span class="chip" style="background:#EEF2FF;color:#4338CA">${r.kind === 'group' ? 'گروه' : 'کانال'}</span>
          ${admCatChip(r.category)}
        </div>
        <div class="verify-text" style="margin:4px 0 6px" dir="auto">${esc(r.link || '')} · ${faDigits(r.member_count || 0)} عضو · ${faDigits(r.votes || 0)} رأی</div>
        <div class="admin-act-row">
          <button class="admin-act no admin-del-btn" data-chandel="${r.id}" type="button">${icon('trash')} حذف</button>
        </div>
      </div>`;
    if (key === 'businesses') return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc(r.name)}</b>
          ${admCatChip(r.category)}
          ${r.city ? `<span class="chip" style="background:#ECFDF5;color:#047857">${esc(r.city)}</span>` : ''}
        </div>
        <div class="verify-text" style="margin:4px 0 6px" dir="auto">${esc(r.link || '')}</div>
        <div class="admin-act-row">
          <button class="admin-act no admin-del-btn" data-bizdel="${r.id}" type="button">${icon('trash')} حذف</button>
        </div>
      </div>`;
    if (key === 'needs') return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc(r.title)}</b>
          ${admCatChip(r.category)}
          <span class="chip" style="background:${r.status === 'open' ? '#ECFDF5;color:#16A34A' : '#F3F4F6;color:#6B7280'}">${r.status === 'open' ? 'باز' : 'بسته'}</span>
        </div>
        <div class="admin-act-row">
          <button class="admin-act no admin-del-btn" data-needdel="${r.id}" type="button">${icon('trash')} حذف</button>
        </div>
      </div>`;
    return `
      <div class="mysub-item">
        <div class="mysub-row">
          <b>${esc((r.channels && r.channels.name) || '—')}</b>
          ${admCatChip(r.channels && r.channels.category)}
        </div>
        <div class="verify-text" style="margin:4px 0 6px" dir="auto">${esc(String(r.text || '').slice(0, 90))}${String(r.text || '').length > 90 ? '…' : ''}</div>
        <div class="admin-act-row">
          <button class="admin-act no admin-del-btn" data-postdel="${r.id}" type="button">${icon('trash')} حذف</button>
        </div>
      </div>`;
  }

  function renderAdmList() {
    const box = $('#admList');
    if (!box) return;
    document.querySelectorAll('#admTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === adm.tab));
    const q = adm.q.trim();
    // جستجوی سراسری: وقتی چیزی تایپ شده، همهٔ پنج بخش یکجا جستجو می‌شوند
    if (q) {
      const keys = ['channels', 'businesses', 'needs', 'posts', 'pending', 'edits'];
      const labels = { channels: 'کانال‌ها', businesses: 'کسب‌وکارها', needs: 'نیازها', posts: 'پست‌ها', pending: 'در انتظار', edits: 'ویرایش‌ها' };
      const keep = adm.q; // فیلتر دسته/مرتب‌سازی همزمان با جستجو اعمال می‌شود
      let total = 0;
      let html = '';
      for (const k of keys) {
        adm.q = keep;
        const rows = admFiltered(k);
        if (!rows.length) continue;
        total += rows.length;
        html += `<div class="adm-group"><div class="adm-group__head">${labels[k]} <b>${faDigits(rows.length)}</b></div>${rows.map((r) => admRow(k, r)).join('')}</div>`;
      }
      adm.q = keep;
      box.innerHTML = total
        ? html
        : `<div class="empty">نتیجه‌ای برای «${esc(q)}» پیدا نشد</div>`;
      return;
    }
    const rows = admFiltered(adm.tab);
    if (adm.tab === 'featured') { renderAdmFeatured(); return; }
    if (adm.tab === 'vad') { renderAdmVad(); return; }
    if (adm.tab === 'edits') {
      box.innerHTML = (adm.data.edits || []).length
        ? adm.data.edits.map((r) => admRow('edits', r)).join('')
        : '<div class="empty">درخواست ویرایشی در انتظار بررسی نیست</div>';
      return;
    }
    if (!rows.length) { box.innerHTML = '<div class="empty">موردی در این بخش نیست</div>'; return; }
    box.innerHTML = rows.map((r) => admRow(adm.tab, r)).join('');
  }

  // ─── مدیریت منتخب‌ها (برترین‌های این هفته): قفل، نوبت، گزارش ──────
  const admFeat = { picks: [], overview: { locks: [], queue: [] }, ready: false, form: null };

  async function loadAdmFeatured() {
    if (admFeat.ready) return;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    const [pk, ov] = await Promise.allSettled([
      restPost('rpc/featured_channels', {}),
      restPost('rpc/admin_featured_overview', { p_token: s.token })
    ]);
    admFeat.picks = pk.status === 'fulfilled' ? (pk.value || []) : [];
    admFeat.overview = ov.status === 'fulfilled' && ov.value ? ov.value : { locks: [], queue: [] };
    admFeat.ready = true;
  }

  // ── تبلیغ در کد تأیید مالکیت (پنل ادمین برنامک، RPC با توکن) ──
  const admVad = { ready: false, rows: [] };
  async function loadAdmVad(force) {
    if (admVad.ready && !force) return;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    try { admVad.rows = (await restPost('rpc/admin_verify_ad_list', { p_token: s.token })) || []; }
    catch { admVad.rows = []; }
    admVad.ready = true;
  }
  function renderAdmVad() {
    const box = $('#admList');
    if (!box) return;
    if (!admVad.ready) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      loadAdmVad().then(renderAdmVad);
      return;
    }
    let html = `<div class="mysub-item">
      <div class="mysub-row"><b>تبلیغ تازه در کد تأیید مالکیت</b></div>
      <div class="verify-text" style="margin:6px 0">ساختار: کاربر کل متن «نام + کد تأیید + تبلیغ» را به‌صورت یک پست در کانال خود ارسال می‌کند (چیزی در بیو لازم نیست) و نبض همان را بررسی می‌کند. مثال خروجی: کد تأیید شما: MVT-12345 | دنیای ارزونی @Arzoonee. ثبت تبلیغ تازه، تبلیغ فعال قبلی را پایان می‌دهد.</div>
      <input id="vadText" class="vad-input" placeholder="متن تبلیغ (تک‌خطی، ۲ تا ۶۰ نویسه، مثل: دنیای ارزونی)" maxlength="60" />
      <input id="vadLink" class="vad-input" placeholder="لینک یا آیدی ایتا (مثل @Arzoonee — اختیاری)" maxlength="120" dir="ltr" />
      <div class="admin-act-row">
        <button class="admin-act ok" data-vadact="save" type="button">ثبت و فعال‌سازی</button>
      </div>
    </div>`;
    html += admVad.rows.length
      ? admVad.rows.map((r) => {
          const active = r.status === 'active';
          return `<div class="mysub-item">
            <div class="mysub-row">
              <b>${esc(r.text)}</b>
              ${active ? '<span class="chip" style="background:#ECFDF5;color:#16A34A">فعال</span>' : '<span class="chip" style="background:#F3F4F6;color:#6B7280">پایان‌یافته</span>'}
            </div>
            ${r.link ? `<div class="verify-text" dir="auto">لینک/آیدی: ${esc(r.link)}</div>` : ''}
            ${active ? `<div class="verify-text" dir="auto">پیش‌نمایش: کد تأیید شما: MVT-12345 | ${esc(r.text)}${r.link ? ' ' + esc(r.link) : ''}</div>` : ''}
            <div class="verify-text" style="margin:4px 0 2px">${Jalali.format(new Date(r.created_at), true)}</div>
            <div class="admin-act-row">
              ${!active ? `<button class="admin-act ok" data-vadact="activate" data-id="${r.id}" type="button">فعال‌سازی</button>` : ''}
              ${active ? `<button class="admin-act no" data-vadact="done" data-id="${r.id}" type="button">پایان تبلیغ</button>` : ''}
              <button class="admin-act ok" data-vadact="edit" data-id="${r.id}" type="button">ویرایش</button>
              <button class="admin-act no" data-vadact="delete" data-id="${r.id}" type="button">حذف</button>
            </div>
          </div>`;
        }).join('')
      : '<div class="empty">هنوز تبلیغی برای کد تأیید ثبت نشده</div>';
    box.innerHTML = html;
  }
  async function onAdmVadAction(e) {
    const btn = e.target.closest('[data-vadact]');
    if (!btn) return;
    const act = btn.dataset.vadact, id = +btn.dataset.id;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    if (!s) return;
    btn.disabled = true;
    try {
      if (act === 'save') {
        // ساختار نهایی: تک‌خطی، بدون مارک‌داون، بدون | (جداکنندهٔ لینک)
        const t = ($('#vadText').value || '').replace(/[\*_\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        const l = ($('#vadLink').value || '').trim();
        if (t.length < 2 || t.length > 60) { toast('متن تبلیغ باید ۲ تا ۶۰ نویسه باشد'); btn.disabled = false; return; }
        if (t.includes('|')) { toast('متن تبلیغ نباید نویسهٔ | داشته باشد'); btn.disabled = false; return; }
        const d = await restPost('rpc/admin_verify_ad_save', { p_token: s.token, p_text: t, p_link: l || null });
        if (d && d.ok === false) { toast(d.reason === 'text' ? 'متن باید ۲ تا ۶۰ نویسه باشد' : d.reason === 'pipe' ? 'متن نباید نویسهٔ | داشته باشد' : d.reason === 'link' ? 'لینک باید آدرس https یا آیدی ایتا باشد' : 'ثبت ناموفق بود'); btn.disabled = false; return; }
        toast('تبلیغ ثبت شد و فعال شد');
        await loadAdmVad(true);
      } else if (act === 'activate') {
        const occ = admVad.rows.find((x) => x.id !== id && x.status === 'active');
        if (occ && !confirm(`«${occ.text}» فعال است و با فعال‌سازی این تبلیغ پایان می‌یابد. ادامه؟`)) { btn.disabled = false; return; }
        await restPost('rpc/admin_verify_ad_status', { p_token: s.token, p_id: id, p_active: true });
        toast('فعال شد');
        await loadAdmVad(true);
      } else if (act === 'done') {
        await restPost('rpc/admin_verify_ad_status', { p_token: s.token, p_id: id, p_active: false });
        toast('تبلیغ پایان یافت');
        await loadAdmVad(true);
      } else if (act === 'edit') {
        const r = admVad.rows.find((x) => x.id === id);
        if (!r) { btn.disabled = false; return; }
        const t = prompt('متن تازه (تک‌خطی، ۲ تا ۶۰ نویسه، بدون |):', r.text || '');
        if (t === null) { btn.disabled = false; return; }
        const tClean = t.replace(/[\*_\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (tClean.length < 2 || tClean.length > 60 || tClean.includes('|')) { toast('متن باید ۲ تا ۶۰ نویسه و بدون | باشد'); btn.disabled = false; return; }
        const l = prompt('لینک/آیدی تازه (خالی = بدون لینک):', r.link || '');
        if (l === null) { btn.disabled = false; return; }
        const d = await restPost('rpc/admin_verify_ad_edit', { p_token: s.token, p_id: id, p_text: tClean, p_link: l.trim() || null });
        if (d && d.ok === false) { toast('ویرایش ناموفق بود'); btn.disabled = false; return; }
        toast('ویرایش شد');
        await loadAdmVad(true);
      } else if (act === 'delete') {
        if (!confirm('این تبلیغ حذف شود؟')) { btn.disabled = false; return; }
        await restPost('rpc/admin_verify_ad_delete', { p_token: s.token, p_id: id });
        toast('حذف شد');
        await loadAdmVad(true);
      }
      renderAdmVad();
    } catch (err) {
      toast('خطا؛ دوباره تلاش کن');
      btn.disabled = false;
    }
  }

  function admFeatBadge(slot) {
    const lock = (admFeat.overview.locks || []).find((l) => l.slot === slot);
    if (lock) {
      const until = lock.lock_type === 'timed' && lock.unlock_at
        ? ' تا ' + Jalali.format(new Date(lock.unlock_at), true) : '';
      return `<span class="adm-feat__lock">🔒 قفل ${lock.lock_type === 'timed' ? 'زمان‌دار' : 'دستی'}${until}</span>`;
    }
    const q = (admFeat.overview.queue || []).find((x) => x.slot === slot && x.status === 'active');
    if (q) return '<span class="adm-feat__queue">⏱ نوبت فعال</span>';
    return '<span class="adm-feat__free">آزاد (الگوریتم)</span>';
  }

  function renderAdmFeatured() {
    const box = $('#admList');
    if (!box) return;
    if (!admFeat.ready) {
      box.innerHTML = '<div class="loading">در حال بارگذاری منتخب‌ها…</div>';
      loadAdmFeatured().then(renderAdmFeatured);
      return;
    }
    let html = `<div class="adm-feat__bar">
      <button type="button" class="adm-feat__rep" data-featact="report">📋 گزارش منتخب‌ها</button>
      <button type="button" class="adm-feat__re" data-featact="reload">به‌روزرسانی</button>
    </div>`;
    for (let i = 1; i <= 5; i++) {
      const ch = admFeat.picks[i - 1];
      const queues = (admFeat.overview.queue || []).filter((x) => x.slot === i);
      html += `<div class="adm-feat">
        <div class="adm-feat__head"><b>جایگاه ${faDigits(i)}</b>${admFeatBadge(i)}</div>
        <div class="adm-feat__ch">${ch ? esc(ch.name) : '<span class="muted">— خالی —</span>'}</div>
        <div class="adm-feat__acts">
          <button type="button" data-featact="lock" data-slot="${i}">🔒 قفل</button>
          <button type="button" data-featact="unlock" data-slot="${i}">🔓 آزاد</button>
          <button type="button" data-featact="queue" data-slot="${i}">⏱ نوبت</button>
        </div>
        ${queues.map((x) => `
          <div class="adm-feat__qrow">
            <span>نوبت: ${esc(x.channel_name)} — ${x.mode === 'replace' ? 'جایگزینی دائمی' : 'موقت'}</span>
            <small>${Jalali.format(new Date(x.start_at), true)} تا ${Jalali.format(new Date(x.end_at), true)}</small>
            <button type="button" data-featact="qcancel" data-qid="${x.id}">لغو</button>
          </div>`).join('')}
      </div>`;
    }
    html += admFeat.form || '';
    box.innerHTML = html;
  }

  function admFeatChannelSelect(id) {
    return `<select id="${id}">${adm.data.channels.filter((c) => c.status === 'approved')
      .map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>`;
  }

  function admFeatOpenForm(slot, action) {
    const lock = (admFeat.overview.locks || []).find((l) => l.slot === slot);
    if (action === 'lock') {
      admFeat.form = `<div class="adm-feat__form" id="admFeatForm">
        <b>قفل جایگاه ${faDigits(slot)}</b>
        ${admFeatChannelSelect('admFeatCh')}
        <select id="admFeatType"><option value="manual">قفل دستی (تا آزادسازی)</option><option value="timed">قفل زمان‌دار</option></select>
        <input id="admFeatUntil" readonly placeholder="تاریخ و ساعت پایان (شمسی)" style="display:none">
        <div class="adm-feat__fbtns">
          <button type="button" data-featact="locksave" data-slot="${slot}">ثبت قفل</button>
          <button type="button" data-featact="fcancel">انصراف</button>
        </div></div>`;
    } else if (action === 'queue') {
      admFeat.form = `<div class="adm-feat__form" id="admFeatForm">
        <b>ثبت نوبت جایگاه ${faDigits(slot)}</b>
        ${admFeatChannelSelect('admFeatCh')}
        <input id="admFeatStart" readonly placeholder="شروع (تاریخ و ساعت شمسی)">
        <input id="admFeatEnd" readonly placeholder="پایان (تاریخ و ساعت شمسی)">
        <select id="admFeatMode"><option value="temp">موقت (با پایان نوبت، کانال قفل برمی‌گردد)</option><option value="replace">جایگزینی دائمی</option></select>
        <div class="adm-feat__fbtns">
          <button type="button" data-featact="queuesave" data-slot="${slot}">ثبت نوبت</button>
          <button type="button" data-featact="fcancel">انصراف</button>
        </div></div>`;
    } else admFeat.form = null;
    renderAdmFeatured();
    const until = $('#admFeatUntil'), start = $('#admFeatStart'), end = $('#admFeatEnd');
    const bindPicker = (inp) => { if (inp) inp.onclick = () => Jalali.picker({ anchor: inp, withTime: true, value: inp.__d, onPick: (d) => { inp.__d = d; inp.value = Jalali.format(d, true); } }); };
    bindPicker(until); bindPicker(start); bindPicker(end);
    const type = $('#admFeatType');
    if (type) type.onchange = () => { $('#admFeatUntil').style.display = type.value === 'timed' ? '' : 'none'; };
  }

  function admFeatReport() {
    const lines = ['📊 گزارش منتخب‌های مینی ویترین — ' + Jalali.format(new Date(), false), ''];
    lines.push('کانال‌های برترین این هفته:');
    admFeat.picks.forEach((c, i) => {
      const lock = (admFeat.overview.locks || []).find((l) => l.slot === i + 1);
      const st = lock ? (lock.lock_type === 'timed' ? '🔒 زمان‌دار تا ' + Jalali.format(new Date(lock.unlock_at), true) : '🔒 قفل دستی') : 'آزاد';
      lines.push(`${faDigits(i + 1)}. ${c.name} (${st})`);
    });
    const qs = (admFeat.overview.queue || []);
    if (qs.length) {
      lines.push('', 'نوبت‌های ثبت‌شده:');
      qs.forEach((x) => lines.push(`• جایگاه ${faDigits(x.slot)}: ${x.channel_name} — ${x.mode === 'replace' ? 'جایگزینی دائمی' : 'موقت'} — ${Jalali.format(new Date(x.start_at), true)} تا ${Jalali.format(new Date(x.end_at), true)}`));
    } else lines.push('', 'نوبت فعالی ثبت نشده است.');
    lines.push('', 'قانون: کانال قفل‌شده با الگوریتم عوض نمی‌شود؛ فقط جایگاه‌های آزاد می‌چرخند.');
    return lines.join('\n');
  }

  async function onAdmFeatAction(e) {
    const btn = e.target.closest('[data-featact]');
    if (!btn) return;
    const act = btn.dataset.featact, slot = +btn.dataset.slot, qid = btn.dataset.qid;
    const s = window.VMiniAuth && window.VMiniAuth.current();
    const token = s.token;
    const chSel = $('#admFeatCh');
    const chId = chSel ? +chSel.value : 0;
    if (act === 'lock') { admFeatOpenForm(slot, 'lock'); return; }
    if (act === 'queue') { admFeatOpenForm(slot, 'queue'); return; }
    if (act === 'fcancel') { admFeat.form = null; renderAdmFeatured(); return; }
    if (act === 'reload') { admFeat.ready = false; admFeat.form = null; renderAdmFeatured(); return; }
    if (act === 'locksave') {
      const type = $('#admFeatType').value;
      const untilInp = $('#admFeatUntil');
      if (type === 'timed' && !untilInp.__d) { toast('تاریخ و ساعت پایان را انتخاب کن'); return; }
      const ok = await restPost('rpc/admin_lock_featured', {
        p_slot: slot, p_channel_id: chId, p_token: token,
        p_unlock_at: type === 'timed' ? untilInp.__d.toISOString() : null
      });
      admFeat.form = null; admFeat.ready = false;
      toast(ok === true ? 'قفل ثبت شد 🔒' : 'ثبت قفل ناموفق بود');
      renderAdmFeatured(); return;
    }
    if (act === 'queuesave') {
      const st = $('#admFeatStart'), en = $('#admFeatEnd');
      if (!st.__d || !en.__d) { toast('هر دو زمان شروع و پایان را انتخاب کن'); return; }
      if (en.__d <= st.__d) { toast('پایان باید بعد از شروع باشد'); return; }
      const rid = await restPost('rpc/admin_queue_featured', {
        p_slot: slot, p_channel_id: chId, p_token: token,
        p_start_at: st.__d.toISOString(), p_end_at: en.__d.toISOString(), p_mode: $('#admFeatMode').value
      });
      admFeat.form = null; admFeat.ready = false;
      toast(rid && rid > 0 ? 'نوبت ثبت شد ⏱' : 'ثبت نوبت ناموفق بود');
      renderAdmFeatured(); return;
    }
    if (act === 'qcancel') {
      const ok = await restPost('rpc/admin_queue_cancel', { p_id: +qid, p_token: token });
      admFeat.ready = false;
      toast(ok === true ? 'نوبت لغو شد' : 'لغو ناموفق بود');
      renderAdmFeatured(); return;
    }
    if (act === 'report') {
      const text = admFeatReport();
      if (navigator.share) {
        navigator.share({ title: 'گزارش منتخب‌ها', text }).catch((er) => { if (er && er.name !== 'AbortError') copyFeatReport(text); });
      } else copyFeatReport(text);
      return;
    }
  }

  function copyFeatReport(text) {
    const done = () => toast('گزارش کپی شد 📋');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('کپی ممکن نشد'); }
    ta.remove();
  }

  // ─── مدیریت آگهی‌های من: فرم ویرایش + حذف (RPC امن، صفر اینوکیشن) ───
  let myItemsCache = [];
  // کش ثبت‌های من برای دکمهٔ کپی متن تأیید (شنوندهٔ یک‌بار بسته می‌شود)
  let mySubsCache = [];
  let mySubsBound = false;
  function bindMySubsCopy() {
    if (mySubsBound) return;
    mySubsBound = true;
    $('#mySubsBox').addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-mycopy]');
      const shareBtn = e.target.closest('[data-myshare]');
      if (!copyBtn && !shareBtn) return;
      const btn = copyBtn || shareBtn;
      const idStr = copyBtn ? String(copyBtn.dataset.mycopy).split(':')[1] : btn.dataset.myshare;
      const r = (mySubsCache || []).find((x) => String(x.id) === idStr);
      if (!r || !r.verify_code) return;
      const paste = verifyPaste(r.name, r.verify_code, r.ad_snapshot != null ? r.ad_snapshot : state.adText);
      if (shareBtn && navigator.share) {
        try { await navigator.share({ text: paste }); return; } catch {}
      }
      const done = () => toast(copyBtn ? 'متن کپی شد' : 'اشتراک‌گذاری پشتیبانی نشد؛ متن کپی شد');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(paste).then(done).catch(() => fallbackCopy(paste, done));
      } else fallbackCopy(paste, done);
    });
  }
  const ITEM_FIELDS = {
    need: [
      ['title', 'عنوان نیاز', 'text'],
      ['description', 'توضیح', 'textarea'],
      ['category', 'دسته', 'cat'],
      ['location', 'موقعیت (شهر/محله)', 'text'],
    ],
    business: [
      ['name', 'نام کسب‌وکار', 'text'],
      ['text', 'توضیح', 'textarea'],
      ['category', 'دسته', 'cat'],
      ['city', 'شهر', 'text'],
      ['contact', 'راه ارتباطی', 'text'],
    ],
    product: [
      ['name', 'نام محصول', 'text'],
      ['description', 'توضیح', 'textarea'],
      ['category', 'دسته', 'cat'],
      ['link', 'لینک ایتا (eitaa.com/…)', 'text'],
    ],
  };
  const ITEM_FIELD_LABELS = { title: 'عنوان', description: 'توضیح', location: 'موقعیت', name: 'نام', text: 'توضیح', city: 'شهر', contact: 'راه ارتباطی', category: 'دسته', link: 'لینک' };

  function itemFormHtml(kind, it) {
    const fields = ITEM_FIELDS[kind] || [];
    return fields.map(([k, lbl, typ]) => {
      const val = it && it[k] == null ? '' : String(it[k]);
      if (typ === 'textarea') return `<label class="myitem-field"><span>${lbl}</span><textarea data-ikf="${k}" rows="3" dir="auto">${esc(val)}</textarea></label>`;
      if (typ === 'cat') return `<label class="myitem-field"><span>${lbl}</span><select data-ikf="${k}">${Object.entries(CFG.CATEGORIES).map(([ck, c]) => `<option value="${ck}"${ck === val ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>`;
      return `<label class="myitem-field"><span>${lbl}</span><input data-ikf="${k}" type="text" value="${esc(val)}" dir="auto"></label>`;
    }).join('') + `
      <div class="myitem-note">ویرایش هر آگهی فقط یک‌بار در ماه ممکن است و پس از ثبت، باید مدیر تأییدش کند؛ تا آن زمان نسخهٔ فعلی نمایش داده می‌شود.</div>
      <div class="admin-act-row">
        <button type="button" class="admin-act ok" data-iact="save">ثبت درخواست ویرایش</button>
        <button type="button" class="admin-act no" data-iact="cancel">انصراف</button>
      </div>`;
  }

  async function onMyItemAction(e) {
    const btn = e.target.closest('[data-iact]');
    if (!btn) return;
    const card = btn.closest('.myitem');
    if (!card) return;
    const kind = card.dataset.ikind;
    const id = card.dataset.iid;
    const it = myItemsCache.find((x) => String(x.id) === String(id) && x.kind === kind);
    const act = btn.dataset.iact;
    const form = card.querySelector('.myitem-form');
    if (act === 'edit' && form) {
      form.innerHTML = itemFormHtml(kind, it || {});
      form.hidden = false;
      return;
    }
    if (act === 'cancel' && form) { form.hidden = true; return; }
    if (act === 'save' && form) {
      const fields = {};
      form.querySelectorAll('[data-ikf]').forEach((el) => { fields[el.dataset.ikf] = el.value.trim(); });
      btn.disabled = true;
      try {
        const s = window.VMiniAuth && window.VMiniAuth.current();
        const r = await restPost('rpc/my_item_edit', { p_token: s.token, p_kind: kind, p_id: Number(id), p_fields: fields });
        if (r && r.ok) {
          form.hidden = true;
          toast('درخواست ویرایش ثبت شد؛ پس از تأیید مدیر اعمال می‌شود');
        } else if (r && r.reason === 'monthly') {
          toast('هر آگهی فقط یک‌بار در ماه قابل ویرایش است');
        } else if (r && r.reason === 'empty') {
          toast('تغییری برای ثبت نیست');
        } else {
          toast('ثبت ویرایش ناموفق بود');
        }
      } catch (err) {
        toast('ثبت ویرایش ناموفق بود');
      }
      btn.disabled = false;
      return;
    }
    if (act === 'del') {
      const ok = await adminTwoTapDelete(btn, 'rpc/my_item_delete', { p_kind: kind, p_id: Number(id) }, 'آگهی حذف شد');
      if (ok) {
        myItemsCache = myItemsCache.filter((x) => !(String(x.id) === String(id) && x.kind === kind));
        card.remove();
        const box = $('#myItemsBox');
        if (box && !box.querySelector('.myitem')) box.innerHTML = '<div class="empty">هنوز آگهی فعالی نداری</div>';
      }
    }
  }

  function bindAdminPanel() {
    const tabs = $('#admTabs');
    if (!tabs) return;
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      adm.tab = b.dataset.tab; adm.q = ''; const qi = $('#admQuery'); if (qi) qi.value = '';
      renderAdmStats(); renderAdmList();
    });
    $('#admStats').addEventListener('click', (e) => {
      const b = e.target.closest('[data-admtab]');
      if (!b) return;
      adm.tab = b.dataset.admtab;
      renderAdmStats(); renderAdmList();
    });
    let deb;
    $('#admQuery').addEventListener('input', (e) => {
      clearTimeout(deb);
      deb = setTimeout(() => { adm.q = e.target.value; renderAdmList(); }, 250);
    });
    $('#admCat').addEventListener('change', (e) => { adm.cat = e.target.value; renderAdmList(); });
    $('#admSort').addEventListener('change', (e) => { adm.sort = e.target.value; renderAdmList(); });
    $('#admList').addEventListener('click', onAdmAction);
    $('#admList').addEventListener('click', onAdmFeatAction);
    $('#admList').addEventListener('click', onAdmEditAction);
    $('#admList').addEventListener('click', onAdmVadAction);
  }

  // تأیید/رد درخواست‌های ویرایش آگهی (تب «ویرایش‌ها»)
  async function onAdmEditAction(e) {
    const b = e.target.closest('[data-editact]');
    if (!b) return;
    const rid = Number(b.dataset.editid);
    const approve = b.dataset.editact === 'approve';
    b.disabled = true;
    try {
      const s = window.VMiniAuth && window.VMiniAuth.current();
      const r = await restPost('rpc/admin_review_edit', { p_req_id: rid, p_approve: approve, p_token: s.token });
      if (r && r.ok) {
        adm.data.edits = (adm.data.edits || []).filter((x) => x.id !== rid);
        renderAdmStats();
        renderAdmList();
        toast(approve ? 'ویرایش اعمال شد و به کاربر اعلان رفت' : 'ویرایش رد شد و به کاربر اعلان رفت');
      } else {
        toast('انجام نشد؛ دوباره تلاش کن');
        b.disabled = false;
      }
    } catch (err) {
      toast('انجام نشد؛ دوباره تلاش کن');
      b.disabled = false;
    }
  }

  async function onAdmAction(e) {
    // تأیید/رد ثبت در انتظار (مثل قبل، ولی در پنل جدید)
    const sub = e.target.closest('[data-subact]');
    if (sub) {
      const sid = Number(sub.dataset.subid);
      const approve = sub.dataset.subact === 'approve';
      if (approve && sub.dataset.confirm !== '1') {
        sub.dataset.confirm = '1';
        sub.textContent = 'مطمئنی؟';
        setTimeout(() => { if (sub.isConnected && sub.dataset.confirm === '1') { sub.dataset.confirm = ''; sub.textContent = 'تأیید'; } }, 4000);
        return;
      }
      sub.disabled = true;
      const s = window.VMiniAuth && window.VMiniAuth.current();
      try {
        const r = await restPost('rpc/admin_review_submission', { p_sub_id: sid, p_approve: approve, p_token: s.token });
        if (r && r !== 'denied') {
          adm.data.pending = adm.data.pending.filter((x) => x.id !== sid);
          adminPendingCache = adm.data.pending;
          toast(r === 'duplicate' ? 'این لینک قبلاً تأیید شده و در ویترین هست؛ ردیف تکراری ساخته نشد' : (approve ? 'تأیید شد و در ویترین آمد' : 'رد شد'));
          renderAdmStats(); renderAdmList();
        } else { toast('دسترسی نداری'); sub.disabled = false; }
      } catch (err) { toast('عملیات ناموفق بود'); sub.disabled = false; }
      return;
    }
    // حذف‌ها: دوضربه‌ای + RPC امن
    const map = [
      ['data-chandel', 'rpc/admin_delete_channel', 'p_channel_id', 'کانال حذف شد', 'channels', (id) => { adm.data.channels = adm.data.channels.filter((x) => x.id !== id); state.channels = (state.channels || []).filter((x) => x.id !== id); }],
      ['data-bizdel', 'rpc/admin_delete_business', 'p_biz_id', 'کسب‌وکار حذف شد', 'businesses', (id) => { adm.data.businesses = adm.data.businesses.filter((x) => x.id !== id); state.businesses = (state.businesses || []).filter((x) => x.id !== id); }],
      ['data-needdel', 'rpc/admin_delete_need', 'p_need_id', 'نیاز حذف شد', 'needs', (id) => { adm.data.needs = adm.data.needs.filter((x) => x.id !== id); }],
      ['data-postdel', 'rpc/admin_delete_post', 'p_post_id', 'پست حذف شد', 'posts', (id) => { adm.data.posts = adm.data.posts.filter((x) => x.id !== id); }]
    ];
    for (const [attr, rpc, arg, msg, key, drop] of map) {
      const b = e.target.closest('[' + attr + ']');
      if (!b) continue;
      if (b.dataset.confirm !== '1') {
        b.dataset.confirm = '1';
        b.classList.add('arm');
        b.textContent = 'مطمئنی؟';
        setTimeout(() => { if (b.isConnected && b.dataset.confirm === '1') { b.dataset.confirm = ''; b.classList.remove('arm'); b.innerHTML = icon('trash') + ' حذف'; } }, 4000);
        return;
      }
      b.disabled = true;
      const s = window.VMiniAuth && window.VMiniAuth.current();
      try {
        const ok = await restPost(rpc, { [arg]: Number(b.getAttribute(attr)), p_token: s.token });
        if (ok) {
          drop(Number(b.getAttribute(attr)));
          toast(msg);
          renderAdmStats(); renderAdmList();
        } else toast('دسترسی نداری');
      } catch (err) { toast('حذف ناموفق بود'); b.disabled = false; }
      return;
    }
  }

  async function renderAccount() {
    const box = $('#view-account');
    // اکانت فعال ایتا ممکن است از آخرین بار عوض شده باشد؛ نشست کهنه را می‌گیریم
    try { await window.VMiniAuth.syncEitaaSession(); } catch (e) {}
    const s = window.VMiniAuth.current();
    if (s) {
      box.innerHTML = `
        <div class="card center-card">
          <div class="big-icon">${icon("check")}</div>
          <h2>${esc(s.user.display_name || 'کاربر ایتا')}</h2>
          <p class="muted">وارد شدی با هویت ایتا (شناسهٔ ${faDigits(s.user.eitaa_user_id || s.user.id)})</p>
          <button class="btn-primary" id="logoutBtn">خروج</button>
        </div>
        <div class="section">
          <div class="section-head"><h2>دعوت از دیگران</h2></div>
          <div class="week-card">
            <div class="week-card__head">
              <span class="week-card__badge">دعوت‌نامهٔ آماده</span>
              <span class="week-card__name">به کانالت ویترین بده</span>
            </div>
            <div class="week-card__text">کانال، گروه یا کسب‌وکارت را به مینی ویترین اضافه کن تا اهالی شهر پیدایش کنند. متن و لینک آماده است؛ فقط بفرست.</div>
            <button class="btn-primary" id="inviteBtn" type="button" style="width:100%">فرستادن دعوت‌نامه</button>
          </div>
        </div>
        <div class="section">
          <div class="section-head"><h2>نیازهای من</h2></div>
          <div id="myNeedsBox"><div class="loading">در حال بارگذاری…</div></div>
        </div>
        <div class="section">
          <div class="section-head"><h2>ثبت‌های من</h2></div>
          <div id="mySubsBox"><div class="loading">در حال بارگذاری…</div></div>
        </div>
        <div class="section">
          <div class="section-head"><h2>مدیریت آگهی‌های من</h2></div>
          <p class="admin-hint">ویرایش هر آگهی (نیاز، کسب‌وکار، محصول) فقط یک‌بار در ماه و با تأیید مدیر؛ حذف فوری است. کانال و گروه فقط قابل حذف‌اند.</p>
          <div id="myItemsBox"><div class="loading">در حال بارگذاری…</div></div>
        </div>
        <div class="section">
          <div class="section-head"><h2>ذخیره‌شده‌های من</h2></div>
          <div id="myBookmarksBox"><div class="loading">در حال بارگذاری…</div></div>
        </div>
        <div class="section" id="adminSec" hidden>
          <div class="section-head"><h2>پنل مدیریت</h2></div>
          <p class="admin-hint">کنترل کامل ویترین: جستجو، فیلتر، مرتب‌سازی و حذف — همه با REST و RPC امن، صفر اینوکیشن</p>
          <div class="adm-stats" id="admStats"></div>
          <div class="adm-tools">
            <div class="adm-search"><span class="adm-s-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></span><input id="admQuery" type="search" placeholder="جستجوی نام، لینک، شهر…" autocomplete="off"></div>
            <div class="adm-filters">
              <select id="admCat" aria-label="فیلتر دسته"></select>
              <select id="admSort" aria-label="مرتب‌سازی">
                <option value="new">جدیدترین</option>
                <option value="old">قدیمی‌ترین</option>
                <option value="name">نام (الفبا)</option>
              </select>
            </div>
          </div>
          <div class="adm-tabs" id="admTabs">
            <button type="button" data-tab="pending" class="on">در انتظار <b id="admN-pending"></b></button>
            <button type="button" data-tab="edits">ویرایش‌ها <b id="admN-edits"></b></button>
            <button type="button" data-tab="channels">کانال‌ها <b id="admN-channels"></b></button>
            <button type="button" data-tab="businesses">کسب‌وکارها <b id="admN-businesses"></b></button>
            <button type="button" data-tab="needs">نیازها <b id="admN-needs"></b></button>
            <button type="button" data-tab="posts">پست‌ها <b id="admN-posts"></b></button>
            <button type="button" data-tab="featured">منتخب‌ها</button>
            <button type="button" data-tab="vad">تبلیغ کد</button>
          </div>
          <div id="admList"><div class="loading">در حال بارگذاری…</div></div>
        </div>`;
      $('#logoutBtn').onclick = async () => { await window.VMiniAuth.logout(); renderAccount(); toast('خارج شدی'); };
      $('#inviteBtn').onclick = () => {
        const url = location.origin + location.pathname;
        const text = 'کانال، گروه یا کسب‌وکارت را به مینی ویترین اضافه کن تا اهالی شهر پیدایش کنند!';
        if (navigator.share) {
          navigator.share({ title: 'مینی ویترین', text, url }).catch((e) => { if (e && e.name !== 'AbortError') openShareSheet(text, url); });
        } else openShareSheet(text, url);
      };
      // نیازهای من: خواندن مستقیم از REST (رایگان، صفر invocation)
      try {
        const uid = encodeURIComponent(s.user.id);
        const rows = await rest(`needs?select=id,title,status,category,created_at&creator_user_id=eq.${uid}&order=id.desc&limit=20`);
        const badge = (st) => st === 'open'
          ? '<span class="chip" style="background:#ECFDF5;color:#16A34A">باز</span>'
          : st === 'expired'
            ? '<span class="chip" style="background:#FEF2F2;color:#DC2626">منقضی شد</span>'
            : '<span class="chip" style="background:#F3F4F6;color:#6B7280">بسته</span>';
        $('#myNeedsBox').innerHTML = (rows || []).length
          ? rows.map((n) => `
              <a class="need-card" data-cat="${esc(n.category || 'news')}" href="#need/${n.id}" style="display:block;text-decoration:none;color:inherit">
                <div class="need-card__head"><h3 class="need-card__title">${esc(n.title)}</h3></div>
                <div class="need-card__body">
                  <div class="need-card__badge-row">${badge(n.status)}</div>
                  <div class="need-card__meta"><span>${icon('clock')} ${when(n.created_at)}</span></div>
                </div>
              </a>`).join('')
          : '<div class="empty">هنوز نیازی نساخته‌ای؛ از تب «نیازها» اولین نیازت را ثبت کن</div>';
      } catch (e) {
        $('#myNeedsBox').innerHTML = '<div class="empty">دریافت نیازهای تو ناموفق بود</div>';
      }
      // ثبت‌های من: با RPC امن my_submissions (توکن نشست؛ رایگان با REST)
      try {
        const subs = await restPost('rpc/my_submissions', { p_token: s.token });
        mySubsCache = subs || [];
        const stBadge = (r) => r.status === 'approved'
          ? '<span class="chip" style="background:#ECFDF5;color:#16A34A">تأیید مالکیت شد</span>'
          : r.status === 'rejected'
            ? '<span class="chip" style="background:#FEF2F2;color:#DC2626">رد شد</span>'
            : r.status === 'deleted'
              ? '<span class="chip" style="background:#F3F4F6;color:#6B7280">حذف شد</span>'
              : r.ownership_verified
                ? '<span class="chip" style="background:#EFF6FF;color:#2563EB">تأیید مالکیت شد؛ در انتظار مدیر</span>'
                : !r.verify_code
                  ? '<span class="chip" style="background:#FFFBEB;color:#B45309">در انتظار تأیید مدیر</span>'
                  : '<span class="chip" style="background:#FFFBEB;color:#B45309">در انتظار</span>';
        const myPaste = (r) => verifyPaste(r.name, r.verify_code, r.ad_snapshot != null ? r.ad_snapshot : state.adText);
        $('#mySubsBox').innerHTML = (subs || []).length
          ? subs.map((r) => `
              <div class="mysub-item">
                <div class="mysub-row">
                  <b>${esc(r.name)}</b>${stBadge(r)}
                </div>
                ${r.status === 'pending' && !r.verify_code ? `
                  <div class="verify-help" style="margin:8px 0 4px">این لینک قبلاً در مینی ویترین تأیید مالکیت شده؛ کد تأیید لازم نیست و ثبت شما در صف تأیید مدیر است.</div>` : ''}
                ${r.status === 'pending' && r.verify_code && r.ownership_verified ? `
                  <div class="verify-help" style="margin:8px 0 4px">مالکیت کانال تأیید شد؛ ثبت شما الان در صف تأیید مدیر است و پس از بررسی در ویترین می‌آید.</div>` : ''}
                ${r.status === 'pending' && r.verify_code && !r.ownership_verified ? `
                  <div class="verify-text" style="margin:8px 0 6px">${esc(myPaste(r))}</div>
                  <div class="admin-act-row" style="margin-bottom:6px">
                    <button type="button" class="btn-primary" data-mycopy="copy:${esc(r.id)}" style="padding:8px 16px;font-size:13px">کپی متن</button>
                    <button type="button" class="btn-primary" data-myshare="${esc(r.id)}" style="padding:8px 16px;font-size:13px;background:#16A34A">اشتراک‌گذاری</button>
                  </div>
                  <div class="verify-help">کل متن بالا (کد تأیید + تبلیغ) را به‌صورت پست در کانال خود ارسال کنید؛ چیزی در بیو لازم نیست. فقط کد تأیید کافی نیست و تأیید نمی‌شود. متن و ترتیب آن را تغییر ندهید. پست تا ۴۸ ساعت پاک نشود تا خودکار تأیید شود</div>` : ''}
              </div>`).join('')
          : '<div class="empty">هنوز کانال، گروه یا کسب‌وکاری ثبت نکرده‌ای</div>';
      } catch (e) {
        $('#mySubsBox').innerHTML = '<div class="empty">دریافت ثبت‌های تو ناموفق بود</div>';
      }
      bindMySubsCopy();
      // مدیریت آگهی‌های من: ویرایش (یک‌بار در ماه، با تأیید مدیر) و حذف — RPC امن، صفر اینوکیشن
      try {
        myItemsCache = (await restPost('rpc/my_items', { p_token: s.token })) || [];
        const iKind = { channel: 'کانال', group: 'گروه', business: 'کسب‌وکار', product: 'محصول', need: 'نیاز' };
        const iBadge = (st) => (st === 'approved' || st === 'open')
          ? '<span class="chip" style="background:#ECFDF5;color:#16A34A">فعال</span>'
          : st === 'pending'
            ? '<span class="chip" style="background:#FFFBEB;color:#B45309">در انتظار تأیید</span>'
            : st === 'closed'
              ? '<span class="chip" style="background:#F3F4F6;color:#6B7280">بسته</span>'
              : st === 'expired'
                ? '<span class="chip" style="background:#FEF2F2;color:#DC2626">منقضی شد</span>'
                : '<span class="chip" style="background:#F3F4F6;color:#6B7280">حذف‌شده</span>';
        const daysLeft = (it) => {
          if (!it.expires_at) return '';
          const d = Math.ceil((new Date(it.expires_at).getTime() - Date.now()) / 86400000);
          return d > 0 ? `<div class="myitem-exp">${faDigits(d)} روز تا انقضا</div>` : '<div class="myitem-exp">زمان این آگهی تمام شده است</div>';
        };
        $('#myItemsBox').innerHTML = (myItemsCache || []).length
          ? myItemsCache.map((it) => `
              <div class="mysub-item myitem" data-ikind="${esc(it.kind)}" data-iid="${esc(it.id)}">
                <div class="mysub-row">
                  <b>${esc(it.name || '—')}</b>
                  <span class="chip" style="background:#F1F5F9;color:#475569">${iKind[it.kind] || ''}</span>
                  ${iBadge(it.status)}
                </div>
                ${(it.status === 'approved' || it.status === 'open' || it.status === 'pending') ? daysLeft(it) : ''}
                ${it.status === 'deleted' ? '' : `
                <div class="myitem-act">
                  ${it.editable ? `<button type="button" class="myitem-btn" data-iact="edit">ویرایش</button>` : ''}
                  <button type="button" class="myitem-btn no" data-iact="del"><span>حذف</span></button>
                </div>
                <div class="myitem-form" hidden></div>`}
              </div>`).join('')
          : '<div class="empty">هنوز آگهی فعالی نداری؛ آگهی‌های تأییدشدهٔ تو اینجا برای ویرایش و حذف می‌آیند</div>';
        $('#myItemsBox').addEventListener('click', onMyItemAction);
      } catch (e) {
        $('#myItemsBox').innerHTML = '<div class="empty">دریافت آگهی‌ها ناموفق بود</div>';
      }
      // ذخیره‌شده‌های من: بوکمارک‌های کاربر (REST رایگان؛ الگوی رأی/کلیک با visitor)
      try {
        const bms = await loadBookmarks(true);
        const typeLabel = { channel: 'کانال', need: 'نیاز', business: 'کسب‌وکار', post: 'پست' };
        $('#myBookmarksBox').innerHTML = (bms || []).length
          ? bms.map((b) => `
              <div class="mysub-item">
                <div class="mysub-row">
                  <b>${esc(b.entity_title || 'بدون عنوان')}</b>
                  <span class="chip" style="background:#F1F5F9;color:#475569">${typeLabel[b.entity_type] || esc(b.entity_type)}</span>
                  <button class="bm-del" data-type="${esc(b.entity_type)}" data-id="${esc(b.entity_id)}" title="حذف از ذخیره‌شده‌ها">${icon('trash')}</button>
                </div>
                <a class="bm-open" href="#${b.entity_type === 'business' ? 'biz' : b.entity_type === 'post' ? 'explore' : esc(b.entity_type)}/${esc(b.entity_id)}">مشاهده کارت</a>
              </div>`).join('')
          : '<div class="empty">هنوز چیزی ذخیره نکرده‌ای؛ داخل کارت‌ها دکمهٔ «ذخیره» را بزن</div>';
      } catch (e) {
        $('#myBookmarksBox').innerHTML = '<div class="empty">دریافت ذخیره‌شده‌ها ناموفق بود</div>';
      }
      const termsRow = document.createElement('div');
      termsRow.className = 'terms-link-row';
      termsRow.innerHTML = '<a href="#terms">قوانین و سلب مسئولیت مینی‌ویترین</a>';
      box.appendChild(termsRow);
      // بخش مدیریت: فقط برای مدیر (RPC امن، صفر اینوکیشن)
      try {
        if (await adminState()) {
          const hdr = document.querySelector('header.header');
          if (hdr) hdr.hidden = true; // هدر (جستجو/بنر تازه‌ها) برای ادمین پنهان می‌شود تا فضا آزاد بماند
          $('#adminSec').hidden = false;
          bindAdminPanel();
          renderAdminPanel();
        }
      } catch (e) {}
      return;
    }
    if (window.VMiniAuth.inEitaa()) {
      box.innerHTML = `
        <div class="card center-card">
          <div class="big-icon">${icon("user")}</div>
          <h2>حساب کاربری</h2>
          <p class="muted">ورود بدون شماره و بدون پیامک، مستقیم با هویت ایتا.</p>
          <button class="btn-primary" id="loginBtn">ورود با ایتا</button>
        </div>
        <div class="section">
          <div class="section-head"><h2>دعوت از دیگران</h2></div>
          <div class="week-card">
            <div class="week-card__head">
              <span class="week-card__badge">دعوت‌نامهٔ آماده</span>
              <span class="week-card__name">به کانالت ویترین بده</span>
            </div>
            <div class="week-card__text">کانال، گروه یا کسب‌وکارت را به مینی ویترین اضافه کن تا اهالی شهر پیدایش کنند. متن و لینک آماده است؛ فقط بفرست.</div>
            <button class="btn-primary" id="inviteBtn" type="button" style="width:100%">فرستادن دعوت‌نامه</button>
          </div>
        </div>`;
      $('#loginBtn').onclick = async () => {
        try {
          await window.VMiniAuth.loginWithInitData(window.VMiniAuth.eitaaInitData());
          renderAccount(); toast('خوش آمدی!');
        } catch (e) { toast(e.message || 'ورود ناموفق بود'); }
      };
      $('#inviteBtn').onclick = () => {
        const url = location.origin + location.pathname;
        const text = 'کانال، گروه یا کسب‌وکارت را به مینی ویترین اضافه کن تا اهالی شهر پیدایش کنند!';
        if (navigator.share) {
          navigator.share({ title: 'مینی ویترین', text, url }).catch((e2) => { if (e2 && e2.name !== 'AbortError') openShareSheet(text, url); });
        } else openShareSheet(text, url);
      };
      const termsRow2 = document.createElement('div');
      termsRow2.className = 'terms-link-row';
      termsRow2.innerHTML = '<a href="#terms">قوانین و سلب مسئولیت مینی‌ویترین</a>';
      box.appendChild(termsRow2);
      return;
    }
    box.innerHTML = `
      <div class="card center-card">
        <div class="big-icon">${icon("user")}</div>
        <h2>حساب کاربری</h2>
        <p class="muted">ورود با ایتا فقط داخل برنامک ایتا کار می‌کند؛
        این صفحه را از برنامک باز کن.</p>
      </div>`;
    const termsRow = document.createElement('div');
    termsRow.className = 'terms-link-row';
    termsRow.innerHTML = '<a href="#terms">قوانین و سلب مسئولیت مینی‌ویترین</a>';
    box.appendChild(termsRow);
  }

  // ── فرم ثبت نیاز (فقط برای واردشده‌ها) ──
  function renderNeedForm() {
    const box = $('#needFormBox');
    const s = window.VMiniAuth.current();
    if (!s) {
      box.innerHTML = '<div class="empty">برای ثبت نیاز، از تب «حساب» با ایتا وارد شو</div>';
      return;
    }
    if (box.dataset.built) return;
    box.dataset.built = '1';
    box.innerHTML = `
      <form class="form-card" id="needForm">
        <label for="needTitle">چه چیزی می‌خواهی؟</label>
        <input id="needTitle" required maxlength="120" placeholder="مثلاً: دنبال یک برق‌کار خوب هستم">
        <label for="needCat">دسته</label>
        <select id="needCat"></select>
        <label for="needLoc">محله (اختیاری)</label>
        <input id="needLoc" maxlength="60" placeholder="مثلاً: محلهٔ مرکزی">
        <label for="needDesc">توضیح (اختیاری)</label>
        <textarea id="needDesc" maxlength="500"></textarea>
        <button class="btn-primary" type="submit">ثبت نیاز</button>
      </form>`;
    $('#needCat').innerHTML = Object.entries(CFG.CATEGORIES)
      .map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
    enhanceSelectById('needCat');
    $('#needForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#needForm button[type=submit]');
      btn.disabled = true;
      try {
        // RPC امن و رایگان (صفر اینوکیشن)؛ جایگزین need_create تابع auth-otp
        await restPost('rpc/need_create_rpc', {
          p_token: s.token,
          p_title: $('#needTitle').value,
          p_description: $('#needDesc').value,
          p_category: $('#needCat').value,
          p_location: $('#needLoc').value,
        });
        $('#needForm').reset();
        state.needs = null;
        toast('نیاز ثبت شد');
        renderNeeds();
      } catch (err) {
        toast(err.message || 'ثبت نیاز ناموفق بود');
      } finally { btn.disabled = false; }
    });
  }

  // ── ثبت کانال: درج در channel_submissions (در انتظار بررسی مدیر) ──
  // کد تأیید مالکیت (الگوی ویترینم): کاربر آن را در بیو/پست کانال می‌گذارد
  // و نبض با دیدن کد در صفحهٔ کانال، ثبت را خودکار تأیید می‌کند.
  function generateVerifyCode() {
    return 'MVT-' + String(Math.floor(10000 + Math.random() * 90000));
  }

  async function submitRegistration() {
    const s = window.VMiniAuth.current();
    const name = $('#regName').value.trim();
    const kind = $('#regType').value;
    const category = $('#regCat').value;
    const link = $('#regLink').value.trim();
    const description = $('#regDesc').value.trim() || null;
    const city = (typeof placeState !== 'undefined' && placeState.city) ? placeState.city : null;
    const contact = $('#regContact') ? $('#regContact').value.trim() : null;
    if (name.length < 2) { toast('نام را کامل وارد کن'); return; }
    // لینک ایتا: فقط لینک استاندارد کانال/گروه (eitaa.com/username) یا لینک دعوت
    // (joinchat/…) پذیرفته می‌شود؛ لینک پست و مسیرهای چندبخشی (مثل vitrino_app/…)
    // با پیام روشن رد می‌شوند تا نبض روی صفحهٔ درستِ کانال بررسی کند.
    let linkNorm;
    {
      const raw = link.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
      const m = raw.match(/^(eitaa\.com|eitaa\.me)\/(.+)$/i);
      if (!m) {
        toast('فعلاً فقط لینک ایتا پذیرفته می‌شود (eitaa.com یا eitaa.me)');
        return;
      }
      const path = m[2];
      if (/^joinchat\/\S+$/i.test(path)) {
        linkNorm = 'https://eitaa.com/' + path;
      } else if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(path)) {
        linkNorm = 'https://eitaa.com/' + path;
      } else {
        toast('لینک استاندارد کانال را وارد کنید، مثل eitaa.com/username؛ لینک پست یا مسیر چندبخشی (مثل vitrino_app/…) پذیرفته نمی‌شود');
        return;
      }
    }
    // تأیید مالکیت برای هر لینک فقط یک‌بار: اگر این لینک قبلاً (برای کانال یا
    // کسب‌وکار) تأیید مالکیت شده، کد تأیید لازم نیست و ثبت مستقیم به صف تأیید مدیر می‌رود
    let linkVerified = false;
    try {
      const v = await restPost('rpc/link_ownership_verified', { p_link: linkNorm });
      linkVerified = v === true;
    } catch { linkVerified = false; }
    // تبلیغ در کد تأیید: پیش از ثبت خوانده می‌شود تا عکسِ لحظهٔ تولید کد همراه ثبت ذخیره شود
    // و نبض همان متن ذخیره‌شده را در کانال جست‌وجو کند (تعویض تبلیغ، تأییدهای در انتظار را نمی‌شکند)
    if (!linkVerified) {
      try {
        const ads = await rest('verify_ads?select=text,link&status=eq.active&limit=1');
        const a = (ads && ads[0]) || null;
        state.adText = a ? a.text + (a.link ? ' | ' + a.link : '') : null;
      } catch { state.adText = null; }
    }
    const btn = $('#registerForm button[type=submit]');
    btn.disabled = true;
    try {
      const verifyCode = linkVerified ? null : generateVerifyCode();
      const row = { name, kind, category, link: linkNorm, description };
      if (!linkVerified) row.verify_code = verifyCode;
      if (kind === 'business' && city) row.city = city; // فیلد استان/شهر (پایلوت اصفهان/کاشان)
      if (kind === 'business' && contact) row.contact = contact; // آیدی تماس (بعد از کلیک روی کارت دیده می‌شود)
      // عکس آپلودشده: اول فشرده‌سازی شده، اینجا به Storage می‌رود؛ خطایش ثبت را نمی‌بندد
      if (kind === 'business' && typeof regPhotoBlob !== 'undefined' && regPhotoBlob) {
        try {
          const fname = `biz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
          const up = await fetch(`${CFG.STORAGE_URL}/object/biz-photos/${fname}`, {
            method: 'POST',
            headers: { ...HEADERS, 'Content-Type': 'image/jpeg' },
            body: regPhotoBlob,
          });
          if (up.ok) row.photo = `${CFG.STORAGE_URL}/object/public/biz-photos/${fname}`;
          else toast('عکس آپلود نشد؛ بدون عکس ثبت شد');
        } catch { toast('عکس آپلود نشد؛ بدون عکس ثبت شد'); }
      }
      if (s && s.user && s.user.id) row.creator_user_id = s.user.id; // برای «ثبت‌های من»
      if (!linkVerified && state.adText) row.ad_snapshot = state.adText; // عکس تبلیغ برای بررسی ضدتقلب نبض
      const res = await fetch(`${CFG.API_URL}/channel_submissions`, {
        method: 'POST',
        // return=minimal: جدول ثبت‌ها سیاست SELECT برای anon ندارد و خواندنِ
        // ردیف برگشتی (return=representation) خطای ۴۰۱ می‌دهد؛ کد تأیید همین‌جا
        // ساخته می‌شود و نیازی به ردیف برگشتی نیست.
        headers: { ...HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify([row]),
      });
      if (res.status === 201) {
        $('#registerForm').reset();
        if (typeof resetRegPhoto === 'function') resetRegPhoto();
        if (linkVerified) showPendingAdminCard(name, kind);
        else showVerifyCard(name, verifyCode, state.adText);
      } else {
        toast('ثبت ناموفق بود (کد ' + res.status + ')');
      }
    } catch (e) {
      toast('خطای شبکه؛ دوباره تلاش کن');
    } finally {
      btn.disabled = false;
    }
  }

  // کارت موفقیت با کد تأیید: متن آماده برای بیو کانال + راهنما
  // متن آمادهٔ بیو: نام + کد تأیید + تبلیغِ فعال کد تأیید (متن + لینک/آیدی)
  function verifyPaste(name, code, adText) {
    const tail = adText ? ` | ${adText}` : '';
    return `✅ ${name} در مینی ویترین ثبت شد | کد تأیید: ${code}${tail}`;
  }

  // کارت موفقیت مسیر صف مدیر: لینک قبلاً تأیید مالکیت شده؛ کد تأیید لازم نیست
  function showPendingAdminCard(name, kind) {
    const what = kind === 'business' ? 'کسب‌وکار' : kind === 'group' ? 'گروه' : 'کانال';
    const box = $('#regSuccess');
    box.innerHTML = `
      <div class="verify-card">
        <div class="verify-title">${esc(what)} ثبت شد</div>
        <p class="verify-help">لینک این ${esc(what)} قبلاً در مینی ویترین تأیید مالکیت شده، پس این‌بار <b>کد تأیید لازم نیست</b> و چیزی در کانال نباید پست شود. ثبت شما الان در <b>صف تأیید مدیر</b> است و پس از بررسی، در ویترین نمایش داده می‌شود.</p>
        <div class="verify-help" style="margin-top:6px">نتیجهٔ بررسی در «ثبت‌های من» همین بخش اعلام می‌شود.</div>
      </div>`;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function showVerifyCard(name, code, adText) {
    const paste = verifyPaste(name, code, adText);
    const box = $('#regSuccess');
    box.innerHTML = `
      <div class="verify-card">
        <div class="verify-title">ثبت شد؛ یک قدم مانده</div>
        <p class="verify-help">کل متن زیر (کد تأیید + تبلیغ) را به‌صورت <b>پست در کانال خود</b> ارسال کنید؛ چیزی در بیو لازم نیست اضافه یا ویرایش شود. با اجرای بعدی نبض، متن در کانال بررسی می‌شود و ثبت شما <b>به‌صورت خودکار تأیید</b> می‌شود.</p>
        <p class="verify-help"><b>توجه:</b> باید <b>کل متن</b> (شامل تبلیغ) در کانال قرار گیرد؛ اگر فقط کد تأیید را بگذارید یا بخشی از متن را تغییر دهید، نبض تأیید نمی‌کند. پست تا ۴۸ ساعت به هیچ عنوان پاک نشود.</p>
        <div class="verify-text" id="verifyText">${esc(paste)}</div>
        <div class="admin-act-row" style="margin-top:8px">
          <button type="button" class="btn-primary" id="copyVerify">کپی متن</button>
          <button type="button" class="btn-primary" id="shareVerify" style="background:#16A34A">اشتراک‌گذاری</button>
        </div>
        <div class="verify-code">کد تأیید شما: <b>${esc(code)}</b></div>
      </div>`;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#copyVerify').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(paste); toast('متن کپی شد'); }
      catch { toast('کپی نشد؛ متن را دستی انتخاب کنید'); }
    });
    $('#shareVerify').addEventListener('click', async () => {
      if (navigator.share) {
        try { await navigator.share({ text: paste }); return; } catch {}
      }
      try { await navigator.clipboard.writeText(paste); toast('اشتراک‌گذاری پشتیبانی نشد؛ متن کپی شد'); }
      catch { toast('کپی نشد؛ متن را دستی انتخاب کنید'); }
    });
  }

  // ── رویدادها ──
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('.nav-item');
    if (nav) { navigate(nav.dataset.view); return; }
    // رأی با قلب (الگوی index.html ویترینم): قبل از لینک کارت، با preventDefault
    // هم کارت داشبورد (.btn--vote) هم پاسپورت (.btn-vote)
    const voteBtn = e.target.closest('.btn--vote, .btn-vote');
    if (voteBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = voteBtn.dataset.id;
      if (voteBtn.classList.contains('voted')) { toast('قبلاً به این کانال رأی دادی'); return; }
      if (remainingVotes() <= 0) { toast('سهم رأی امروزت تمام شد. فردا برگرد!'); return; }
      const countEl = voteBtn.querySelector('.count');
      const prev = Number(voteBtn.dataset.count) || 0;
      const setCount = (n) => { if (countEl) countEl.textContent = faDigits(n); else voteBtn.innerHTML = icon('heart') + ' ' + faDigits(n); };
      voteBtn.classList.add('voted');
      setCount(prev + 1);
      castVote(id).then((result) => {
        if (!result.ok) {
          voteBtn.classList.remove('voted');
          setCount(prev);
          if (result.reason === 'already') toast('قبلاً رأی داده بودی');
          else if (result.reason === 'no-votes') toast('سهم امروزت تمام شد');
          else toast('رأی ثبت نشد. دوباره تلاش کن' + (result.msg ? ' (' + result.msg + ')' : ''));
        } else {
          updateVotePill();
        }
      });
      return;
    }
    // ورود به کانال در ایتا (دکمهٔ مشاهده روی کارت و دکمهٔ پاسپورت):
    // اول کلیک یکتا ثبت می‌شود، بعد انتقال (الگوی go.html ویترینم)
    const goBtn = e.target.closest('.ch-view, .btn-go');
    if (goBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = goBtn.dataset.id;
      const link = goBtn.dataset.link;
      if (id) {
        recordClick(id);
        state.clicks = null; // شمارندهٔ کلیک تازه شود
        loadClickStats();
      }
      const W = window.Eitaa && window.Eitaa.WebApp;
      if (W && typeof W.openEitaaLink === 'function') {
        try { W.openEitaaLink(link); } catch (err) { openExternal(link); }
      } else {
        openExternal(link);
      }
      return;
    }
    // فلش‌های ناوبری کارت کانال منتخب — قبل از دستگیرهٔ کارت، با توقف انتشار
    const featNav = e.target.closest('.feat-nav');
    if (featNav) {
      e.stopPropagation();
      const track = featNav.closest('.feat-track');
      if (track && track.children.length > 1) {
        const w = track.children[0].getBoundingClientRect().width || track.clientWidth;
        const cur = Math.round(Math.abs(track.scrollLeft) / w);
        const target = Math.min(Math.max(cur + Number(featNav.dataset.step || 0), 0), track.children.length - 1);
        track.scrollTo({ left: -target * w, behavior: 'smooth' }); // RTL: اسلاید بعدی سمت چپ
      }
      return;
    }
    // کلیک روی کارت کانال → صفحهٔ پاسپورت کانال (مثل ویترینم)
    const card = e.target.closest('.ch-card[data-id]');
    if (card) {
      navigate('channel/' + card.dataset.id);
      return;
    }
    // کلیک روی کارت کسب‌وکار → نمای بازشدهٔ کارت (خواستهٔ کاربر ۰.۳۰)
    const bizEl = e.target.closest('.biz-card[data-id]');
    if (bizEl) {
      navigate('biz/' + bizEl.dataset.id);
      return;
    }
    // دکمهٔ اشتراک‌گذاری — فقط داخل نمای بازشدهٔ کارت
    const shareEl = e.target.closest('.share-btn');
    if (shareEl) {
      e.stopPropagation();
      shareCard(shareEl.dataset.path, shareEl.dataset.name);
      return;
    }
    // دکمهٔ ذخیره (بوکمارک) — فقط داخل نمای بازشدهٔ کارت
    const bmEl = e.target.closest('.bm-btn');
    if (bmEl) {
      e.stopPropagation();
      toggleBookmark(bmEl.dataset.type, bmEl.dataset.id, bmEl.dataset.title)
        .then((saved) => { toast(saved ? 'ذخیره شد' : 'از ذخیره‌شده‌ها برداشته شد'); render(); })
        .catch(() => toast('ثبت نشد؛ دوباره تلاش کن'));
      return;
    }
    // حذف بوکمارک از پروفایل
    const bmDel = e.target.closest('.bm-del');
    if (bmDel) {
      e.stopPropagation();
      toggleBookmark(bmDel.dataset.type, bmDel.dataset.id, null)
        .then(() => renderAccount())
        .catch(() => toast('حذف نشد؛ دوباره تلاش کن'));
      return;
    }
    const chip = e.target.closest('.cat-chip[data-cat]'); // فقط چیپ دسته‌ها؛ چیپ‌های نیازها data-needcat دارند
    if (chip) {
      state.cat = chip.dataset.cat || null;
      if (currentView() === 'home') { navigate('cats'); return; }
      renderCatChips(); renderCats();
    }
  });

  // چیپ نوع در تب کانال‌ها (کانال/گروه/کسب‌وکار)
  $('#typeChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-ctype]');
    if (!chip) return;
    state.ctype = chip.dataset.ctype || 'channel';
    renderTypeChips(); renderCats();
  });

  $('#searchInput').addEventListener('input', (e) => {
    state.q = e.target.value;
    // جستجوی سراسری به نیازها و کسب‌وکارها هم دست دارد؛ اگر هنوز نیامده‌اند بیاور
    if (state.q && state.q.trim()) {
      Promise.all([loadNeeds(), loadBusinesses()]).then(() => {
        if (currentView() !== 'cats') navigate('cats');
        else renderCats();
      });
      return;
    }
    if (currentView() !== 'cats') navigate('cats');
    else renderCats();
  });

  // ── بازار نیاز: دکمهٔ «+ نیاز را بگو»، جستجو و چیپ‌های دسته (الگوی ویترینم) ──
  $('#newNeedBtn').addEventListener('click', () => {
    const box = $('#needFormBox');
    box.hidden = !box.hidden;
    if (!box.hidden) { renderNeedForm(); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  $('#needSearch').addEventListener('input', (e) => {
    state.needQ = e.target.value;
    renderNeeds();
  });
  $('#needChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-needcat]');
    if (!chip) return;
    state.needCat = chip.dataset.needcat || null;
    renderNeedChips();
    renderNeeds();
  });

  // ── زنگولهٔ اعلان‌ها (الگوی notify.js ویترینم؛ همه با REST، صفر invocation) ──
  // خوانده‌شدن فقط با دکمهٔ «خوانده شد»؛ نقطه و شمارنده تا آن وقت نمایان می‌ماند
  let bellItems = [];
  async function fetchNotifications() {
    const s = window.VMiniAuth.current();
    if (s) return (await restPost('rpc/my_notifications', { p_token: s.token })) || [];
    return (await rest('notifications?select=id,title,body,kind,created_at&user_id=is.null&order=created_at.desc&limit=20')) || [];
  }
  async function refreshBell() {
    const badge = $('#bellBadge');
    try {
      const items = await fetchNotifications();
      bellItems = items;
      const s = window.VMiniAuth.current();
      const unread = s ? items.filter((n) => n.unread).length : 0; // بدون ورود: بدون شمارنده
      badge.hidden = unread === 0;
      badge.textContent = faDigits(unread);
      if (!$('#bellPanel').hidden) renderBellList(items);
    } catch (e) { badge.hidden = true; }
  }
  function renderBellList(items) {
    const loggedIn = !!window.VMiniAuth.current();
    const unread = loggedIn ? items.filter((n) => n.unread).length : 0;
    $('#bellHeadCount').textContent = unread ? `${faDigits(unread)} خوانده‌نشده` : '';
    $('#bellClear').hidden = !loggedIn || unread === items.length; // فقط وقتی خوانده‌شده‌ای هست
    $('#bellList').innerHTML = items.length
      ? items.map((n) => `
          <div class="notif-item${loggedIn && n.unread ? ' unread' : ''}">
            <div class="notif-item__title">${loggedIn && n.unread ? '<span class="notif-item__dot"></span>' : ''}${esc(n.title || 'اعلان')}</div>
            ${n.body ? `<div class="notif-item__body">${esc(n.body)}</div>` : ''}
            <div class="notif-item__foot">
              <span class="notif-item__time">${when(n.created_at)}</span>
              ${loggedIn && n.unread ? `<button type="button" class="notif-mark" data-markread="${n.id}">خوانده شد</button>` : ''}
            </div>
          </div>`).join('')
      : '<div class="empty" style="padding:16px">اعلانی نیست</div>';
  }
  $('#bellBtn').addEventListener('click', async () => {
    const panel = $('#bellPanel');
    panel.hidden = !panel.hidden;
    if (panel.hidden) { refreshBell(); return; }
    try {
      const items = await fetchNotifications();
      bellItems = items;
      renderBellList(items); // بازکردن پنل، چیزی را خوانده‌شده نمی‌کند
    } catch (e) {
      $('#bellList').innerHTML = '<div class="empty" style="padding:16px">دریافت اعلان‌ها ناموفق بود</div>';
    }
  });
  // خوانده‌شدن دستی: فقط با دکمهٔ «خوانده شد»
  $('#bellList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-markread]');
    if (!b) return;
    b.disabled = true; b.textContent = '…';
    const id = Number(b.dataset.markread);
    const s = window.VMiniAuth.current();
    try {
      if (s) await restPost('rpc/notif_mark_read', { p_token: s.token, p_ids: [id] });
      const it = bellItems.find((n) => n.id === id);
      if (it) it.unread = false;
      renderBellList(bellItems);
      refreshBell();
    } catch (err) { b.disabled = false; b.textContent = 'خوانده شد'; }
  });
  // پاک‌کردن خوانده‌شده‌ها (پنهان‌سازی سمت دیتابیس، بدون حذف رکورد)
  $('#bellClear').addEventListener('click', async () => {
    const btn = $('#bellClear');
    btn.disabled = true;
    try {
      const s = window.VMiniAuth.current();
      if (s) await restPost('rpc/notif_clear_read', { p_token: s.token });
      const items = await fetchNotifications();
      bellItems = items;
      renderBellList(items);
      refreshBell();
    } catch (e) {}
    btn.disabled = false;
  });
  $('#bellClose').addEventListener('click', () => { $('#bellPanel').hidden = true; refreshBell(); });
  document.addEventListener('click', (e) => {
    const p = $('#bellPanel');
    if (!p.hidden && !e.target.closest('#bellPanel') && !e.target.closest('#bellBtn')) { p.hidden = true; refreshBell(); }
  });
  refreshBell();
  // شمارندهٔ تازه بدون بازکردن زنگوله: هر ۳۰ ثانیه و با هر بازگشت به برنامک
  setInterval(refreshBell, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBell(); });

  $('#registerForm').addEventListener('submit', (e) => { e.preventDefault(); submitRegistration(); });
  // شهر و آیدی تماس فقط برای «کسب‌وکار» نشان داده می‌شود
  const toggleBizFields = () => { const w = $('#bizFields'); if (w) w.hidden = $('#regType').value !== 'business'; };
  $('#regType').addEventListener('change', toggleBizFields);
  toggleBizFields();

  // ── منوی کشویی سفارشی (جایگزین منوی بومی مرورگر) ──
  // منوی بومی <select> در اندروید با فونت سیستم رندر می‌شود و با تم سایت هماهنگ نیست؛
  // این تابع سلکت را مخفی و یک ویجت هم‌تم با فونت وزیرمتن جای آن می‌گذارد.
  // سلکت اصلی در DOM می‌ماند و value/فرم بدون تغییر کار می‌کند.
  function enhanceSelect(sel) {
    if (!sel || sel.dataset.vsel) { if (sel) syncVSelect(sel); return; }
    sel.dataset.vsel = '1';
    sel.classList.add('vsel-native');
    const wrap = document.createElement('div');
    wrap.className = 'vsel';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vsel__btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    const menu = document.createElement('div');
    menu.className = 'vsel__menu';
    const label = () => { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; };
    const sync = () => { btn.innerHTML = `<span>${esc(label())}</span>` + chevronSvg; };
    const buildMenu = () => {
      menu.innerHTML = Array.from(sel.options).map((o, i) => `
        <button type="button" class="vsel__opt${o.value === sel.value ? ' is-sel' : ''}" data-i="${i}">
          <span class="vsel__dot${o.value === sel.value ? ' on' : ''}"></span><span>${esc(o.textContent)}</span>
        </button>`).join('');
    };
    const close = () => { wrap.classList.remove('open'); };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains('open');
      document.querySelectorAll('.vsel.open').forEach((w) => w.classList.remove('open'));
      if (willOpen) { buildMenu(); wrap.classList.add('open'); }
    });
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('.vsel__opt');
      if (!b) return;
      sel.value = sel.options[Number(b.dataset.i)].value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      close();
    });
    document.addEventListener('click', close);
    sync();
    wrap.append(btn, menu);
    sel.after(wrap);
    sel._vselSync = sync;
  }
  const chevronSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
  function syncVSelect(sel) { if (sel && sel._vselSync) sel._vselSync(); }
  function enhanceSelectById(id) { enhanceSelect(document.getElementById(id)); }

  // ── شیت خوش‌آمد سه‌مرحله‌ای (فقط اولین ورود) ──
  function maybeWelcome() {
    let seen = false;
    try { seen = localStorage.getItem('vmini_welcome') === '1'; } catch (e) {}
    if (seen) return;
    const el = $('#welcomeSheet');
    if (!el) return;
    const steps = [
      { t: 'به مینی ویترین خوش آمدی', x: 'اینجا ویترین کانال‌ها، گروه‌ها و کسب‌وکارهای شهر است؛ هر چیزی که لازم داری یک‌جا پیدا می‌کنی.' },
      { t: 'چه کارهایی می‌توانی بکنی؟', x: 'کانال و کسب‌وکار پیدا کن، در بازار نیاز چیزی که می‌خواهی را بگو، و در «تازه‌ها» آخرین پست‌ها را ببین.' },
      { t: 'شروع کن!', x: 'از جست‌وجو شروع کن یا با دکمهٔ + چیزی ثبت کن. اگر کانال یا کسب‌وکاری داری، خودت را معرفی کن.' },
    ];
    let step = 0;
    const paint = () => {
      $('#wsStep').textContent = `گام ${faDigits(step + 1)} از ${faDigits(3)}`;
      $('#wsTitle').textContent = steps[step].t;
      $('#wsText').textContent = steps[step].x;
      $('#wsDots').innerHTML = steps.map((_, i) => `<span class="${i === step ? 'on' : ''}"></span>`).join('');
      $('#wsNext').textContent = step === 2 ? 'شروع کنیم' : 'بعدی';
    };
    const done = () => {
      try { localStorage.setItem('vmini_welcome', '1'); } catch (e) {}
      el.hidden = true;
    };
    $('#wsNext').addEventListener('click', () => { if (step < 2) { step++; paint(); } else done(); });
    $('#wsSkip').addEventListener('click', done);
    $('#wsTermsLink').addEventListener('click', done);
    $('#wsBack').addEventListener('click', done);
    paint();
    el.hidden = false;
  }

  // ── شروع ──
  $('#regCat').innerHTML = Object.entries(CFG.CATEGORIES)
    .map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
  enhanceSelectById('regType');
  enhanceSelectById('regCat');
  // ── انتخابگر بومی استان و شهر (شیت پایین، ساختار استانی + جست‌وجو) ──
  const placeState = { province: 'اصفهان', city: 'کاشان' };
  let placeLevel = 'province';
  const placeBtn = $('#regPlaceBtn');
  function updatePlaceBtn() { const v = $('#regPlaceVal'); if (v) v.textContent = placeState.city ? `${placeState.province} › ${placeState.city}` : 'انتخاب استان و شهر'; }
  function renderPlaceList() {
    const list = $('#placeList'); if (!list) return;
    const q = (($('#placeSearch') && $('#placeSearch').value) || '').trim();
    const data = window.IRAN_DATA || [];
    if (placeLevel === 'province') {
      $('#placeTitle').textContent = 'انتخاب استان';
      $('#placeSearch').placeholder = 'جست‌وجوی استان…';
      const items = data.map(p => p.province).filter(n => n.includes(q)).sort((a, b) => a.localeCompare(b, 'fa'));
      list.innerHTML = items.length
        ? items.map(n => `<button type="button" class="place-item" data-prov="${esc(n)}">${esc(n)}<span class="place-item__chev">‹</span></button>`).join('')
        : '<div class="place-empty">استانی پیدا نشد</div>';
    } else {
      const prov = data.find(p => p.province === placeState.province);
      $('#placeTitle').textContent = `شهرهای ${placeState.province}`;
      $('#placeSearch').placeholder = 'جست‌وجوی شهر…';
      const items = ((prov && prov.cities) || []).filter(n => n.includes(q)).sort((a, b) => a.localeCompare(b, 'fa'));
      const back = '<button type="button" class="place-item place-item--back" data-back="1">همهٔ استان‌ها</button>';
      list.innerHTML = back + (items.length
        ? items.map(n => `<button type="button" class="place-item${n === placeState.city ? ' on' : ''}" data-city="${esc(n)}">${esc(n)}${n === placeState.city ? '<span class="place-item__check">✓</span>' : ''}</button>`).join('')
        : '<div class="place-empty">شهری با این نام پیدا نشد</div>');
    }
  }
  function closePlaceSheet() { const s = $('#placeSheet'); if (s) s.hidden = true; }
  if (placeBtn) {
    placeBtn.addEventListener('click', () => { const s = $('#placeSheet'); if (s) { placeLevel = placeState.province ? 'city' : 'province'; s.hidden = false; renderPlaceList(); } });
    $('#placeBack').addEventListener('click', closePlaceSheet);
    $('#placeSearch').addEventListener('input', renderPlaceList);
    $('#placeList').addEventListener('click', (e) => {
      const b = e.target.closest('.place-item'); if (!b) return;
      if (b.dataset.back) { placeLevel = 'province'; $('#placeSearch').value = ''; renderPlaceList(); return; }
      if (b.dataset.prov) { placeState.province = b.dataset.prov; placeState.city = null; placeLevel = 'city'; $('#placeSearch').value = ''; renderPlaceList(); updatePlaceBtn(); return; }
      if (b.dataset.city) { placeState.city = b.dataset.city; closePlaceSheet(); updatePlaceBtn(); }
    });
    updatePlaceBtn();
  }
  // ── عکس کسب‌وکار: انتخاب → فشرده‌سازی (بدون افت محسوس کیفیت) → پیش‌نمایش → آپلود هنگام ثبت ──
  let regPhotoBlob = null;
  let regPhotoUrl = null;
  async function compressImage(file) {
    const MAX = 1600, Q = 0.85; // بزرگ‌ترین ضلع و کیفیت: تعادل حجم/کیفیت
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', Q));
  }
  function resetRegPhoto() {
    regPhotoBlob = null;
    if (regPhotoUrl) { try { URL.revokeObjectURL(regPhotoUrl); } catch (e) {} regPhotoUrl = null; }
    const prev = $('#regPhotoPrev');
    if (prev) { prev.hidden = true; prev.src = ''; }
    const inp = $('#regPhoto');
    if (inp) inp.value = '';
  }
  const regPhotoInput = $('#regPhoto');
  if (regPhotoInput) {
    regPhotoInput.addEventListener('change', async () => {
      const f = regPhotoInput.files && regPhotoInput.files[0];
      if (!f) return;
      try {
        const blob = await compressImage(f);
        if (!blob) return;
        regPhotoBlob = blob;
        if (regPhotoUrl) { try { URL.revokeObjectURL(regPhotoUrl); } catch (e) {} }
        regPhotoUrl = URL.createObjectURL(blob);
        const prev = $('#regPhotoPrev');
        prev.src = regPhotoUrl; prev.hidden = false;
        toast('عکس آماده شد');
      } catch (e) {
        toast('این فایل عکس معتبر نیست');
      }
    });
  }
  renderSlides();
  renderBusinesses();
  render();
  maybeWelcome();
  // نشان پاسخ‌دهی: یک فراخوانی رایگان در هر بازدید
  loadRespStats().then(() => { if (currentView() === 'cats') renderCats(); }).catch(() => {});
  // هم‌گام‌سازی نشست با اکانت فعال ایتا (اگر داخل برنامک اکانت عوض شده باشد)
  window.VMiniAuth.syncEitaaSession().then(() => { if (currentView() === 'account') renderAccount(); }).catch(() => {});
  // واکشی اولیه — هر داده فقط یک‌بار در هر بازدید
  loadSlides().then(renderSlides).catch(() => {});
  loadBusinesses().then(() => {
    renderBusinesses();
    // اگر کاربر روی صفحهٔ کسب‌وکار بود، فهرست واقعی جای پشتیبان بنشیند
    if (currentView() === 'biz' && !currentBizId()) renderBizPage();
  }).catch(() => {});
  loadChannels().then(() => { if (currentView() === 'cats') renderCats(); })
    .catch(() => toast('دریافت کانال‌ها ناموفق بود'));
})();

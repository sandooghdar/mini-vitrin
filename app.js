// ویترین مینی — منطق مشترک (نسخهٔ ۰.۲ — متصل به بک‌اند اختصاصی آریانت)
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

  // ── مسیریاب ساده با hash (دکمهٔ برگشت ایتا کار می‌کند) ──
  const VIEWS = ['home', 'cats', 'register', 'needs', 'account'];
  function currentView() {
    const v = (location.hash || '#home').slice(1);
    return VIEWS.includes(v) ? v : 'home';
  }
  function navigate(v) {
    if (currentView() === v) { render(); return; }
    location.hash = v;
  }
  window.addEventListener('hashchange', render);

  function setActiveNav(v) {
    document.querySelectorAll('.nav-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.view === v);
    });
  }

  // ── داده‌ها (کش در حافظهٔ صفحه؛ هیچ تایمر یا واکشی خودکار) ──
  const state = { channels: null, needs: null, slides: null, businesses: null, cat: null, q: '' };

  async function loadChannels() {
    if (state.channels) return state.channels;
    state.channels = await rest(
      'channels?select=id,name,kind,category,link,description,avatar_char,member_count,votes' +
      '&status=eq.approved&order=votes.desc&limit=60'
    );
    return state.channels;
  }
  async function loadNeeds() {
    if (state.needs) return state.needs;
    state.needs = await rest(
      'needs?select=id,title,description,category,location,created_at' +
      '&status=eq.open&order=created_at.desc&limit=30'
    );
    return state.needs;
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
      const rows = await rest('businesses?select=name,text,icon,link&status=eq.approved&order=id.asc&limit=12');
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

  function channelCard(c) {
    const cat = CFG.CATEGORIES[c.category] || { label: 'سایر', color: '#6B7280', icon: '•' };
    const kindLabel = { channel: 'کانال', group: 'گروه', business: 'کسب‌وکار', product: 'محصول' }[c.kind] || '';
    return `
      <a class="ch-card" href="${esc(c.link)}" target="_blank" rel="noopener">
        <div class="ch-avatar" style="background:${cat.color}">${esc(c.avatar_char || (c.name || 'ک').slice(0, 1))}</div>
        <div class="ch-body">
          <div class="ch-name">${esc(c.name)}${kindLabel ? ` <span class="muted">· ${kindLabel}</span>` : ''}</div>
          <div class="ch-desc">${esc((c.description || '').slice(0, 70))}</div>
          <div class="ch-meta">
            <span class="chip" style="background:${cat.color}1a;color:${cat.color}">${cat.icon} ${cat.label}</span>
            ${c.member_count ? `<span class="muted">${faDigits(c.member_count)} عضو</span>` : ''}
          </div>
        </div>
      </a>`;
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

  function renderCats() {
    const box = $('#catList');
    if (!state.channels) { box.innerHTML = '<div class="loading">در حال بارگذاری…</div>'; return; }
    const list = filteredChannels();
    box.innerHTML = list.length
      ? list.map(channelCard).join('')
      : '<div class="empty">چیزی پیدا نشد</div>';
  }

  function renderCatChips() {
    const html =
      `<button class="cat-chip ${!state.cat ? 'active' : ''}" data-cat="">همه</button>` +
      Object.entries(CFG.CATEGORIES).map(([k, c]) =>
        `<button class="cat-chip ${state.cat === k ? 'active' : ''}" data-cat="${k}"
           style="${state.cat === k ? `background:${c.color};color:#fff` : `color:${c.color}`}">${c.icon} ${c.label}</button>`
      ).join('');
    document.querySelectorAll('.cat-chips').forEach((el) => { el.innerHTML = html; });
  }

  function renderBusinesses() {
    $('#bizList').innerHTML = (state.businesses || CFG.BUSINESSES).map((b) => `
      <div class="biz-card">
        <div class="biz-icon">${b.icon || '🏪'}</div>
        <div><div class="biz-name">${esc(b.name)}</div><div class="biz-text">${esc(b.text)}</div></div>
      </div>`).join('');
  }

  function needCard(n) {
    const cat = CFG.CATEGORIES[n.category] || { label: 'سایر', color: '#6B7280' };
    return `
      <div class="need-card">
        <div class="need-title">${esc(n.title)}</div>
        ${n.description ? `<div class="need-desc">${esc(n.description.slice(0, 90))}</div>` : ''}
        <div class="need-meta">
          <span class="chip" style="background:${cat.color}1a;color:${cat.color}">${cat.label}</span>
          ${n.location ? `<span class="muted">📍 ${esc(n.location)}</span>` : ''}
          <span class="muted">${when(n.created_at)}</span>
        </div>
      </div>`;
  }

  async function renderNeeds() {
    const box = $('#needList');
    if (!state.needs) {
      box.innerHTML = '<div class="loading">در حال بارگذاری…</div>';
      try { await loadNeeds(); } catch (e) { box.innerHTML = '<div class="empty">دریافت نیازها ناموفق بود</div>'; return; }
    }
    box.innerHTML = state.needs.length
      ? state.needs.map(needCard).join('')
      : '<div class="empty">هنوز نیازی ثبت نشده است</div>';
  }

  // ── رندر کلی بر اساس نمای فعلی ──
  function render() {
    const v = currentView();
    VIEWS.forEach((name) => {
      const el = $('#view-' + name);
      if (el) el.hidden = name !== v;
    });
    setActiveNav(v);
    window.scrollTo(0, 0);

    if (v === 'home') {
      renderSlides();
      renderCatChips();
      renderBusinesses();
      const prev = $('#needPreview');
      if (state.needs) {
        prev.innerHTML = state.needs.slice(0, 3).map(needCard).join('') ||
          '<div class="empty">هنوز نیازی ثبت نشده است</div>';
      } else {
        loadNeeds().then(() => {
          if (currentView() === 'home') {
            prev.innerHTML = state.needs.slice(0, 3).map(needCard).join('') ||
              '<div class="empty">هنوز نیازی ثبت نشده است</div>';
          }
        }).catch(() => { prev.innerHTML = ''; });
      }
    }
    if (v === 'cats') { renderCatChips(); renderCats(); }
    if (v === 'needs') { renderNeedForm(); renderNeeds(); }
    if (v === 'account') renderAccount();
  }

  // ── حساب: ورود با ایتا (initData) یا وضعیت واردشده ──
  function renderAccount() {
    const box = $('#view-account');
    const s = window.VMiniAuth.current();
    if (s) {
      box.innerHTML = `
        <div class="card center-card">
          <div class="big-icon">✅</div>
          <h2>${esc(s.user.display_name || 'کاربر ایتا')}</h2>
          <p class="muted">وارد شدی با هویت ایتا (شناسهٔ ${faDigits(s.user.eitaa_user_id || s.user.id)})</p>
          <button class="btn-primary" id="logoutBtn">خروج</button>
        </div>`;
      $('#logoutBtn').onclick = async () => { await window.VMiniAuth.logout(); renderAccount(); toast('خارج شدی'); };
      return;
    }
    if (window.VMiniAuth.inEitaa()) {
      box.innerHTML = `
        <div class="card center-card">
          <div class="big-icon">👤</div>
          <h2>حساب کاربری</h2>
          <p class="muted">ورود بدون شماره و بدون پیامک، مستقیم با هویت ایتا.</p>
          <button class="btn-primary" id="loginBtn">ورود با ایتا</button>
        </div>`;
      $('#loginBtn').onclick = async () => {
        try {
          await window.VMiniAuth.loginWithInitData(window.VMiniAuth.eitaaInitData());
          renderAccount(); toast('خوش آمدی!');
        } catch (e) { toast(e.message || 'ورود ناموفق بود'); }
      };
      return;
    }
    box.innerHTML = `
      <div class="card center-card">
        <div class="big-icon">👤</div>
        <h2>حساب کاربری</h2>
        <p class="muted">ورود با ایتا فقط داخل برنامک ایتا کار می‌کند؛
        این صفحه را از برنامک باز کن.</p>
      </div>`;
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
    $('#needForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#needForm button[type=submit]');
      btn.disabled = true;
      try {
        await window.VMiniAuth.call('need_create', {
          token: s.token,
          title: $('#needTitle').value,
          description: $('#needDesc').value,
          category: $('#needCat').value,
          location: $('#needLoc').value,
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
  async function submitRegistration() {
    const name = $('#regName').value.trim();
    const kind = $('#regType').value;
    const category = $('#regCat').value;
    const link = $('#regLink').value.trim();
    const description = $('#regDesc').value.trim() || null;
    if (name.length < 2) { toast('نام را کامل وارد کن'); return; }
    if (!/^https:\/\//.test(link)) { toast('لینک باید با https:// شروع شود'); return; }
    const btn = $('#registerForm button[type=submit]');
    btn.disabled = true;
    try {
      const res = await fetch(`${CFG.API_URL}/channel_submissions`, {
        method: 'POST',
        headers: { ...HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify([{ name, kind, category, link, description }]),
      });
      if (res.status === 201) {
        $('#registerForm').reset();
        toast('ثبت شد؛ پس از تأیید مدیر در ویترین نمایش داده می‌شود');
      } else {
        toast('ثبت ناموفق بود (کد ' + res.status + ')');
      }
    } catch (e) {
      toast('خطای شبکه؛ دوباره تلاش کن');
    } finally {
      btn.disabled = false;
    }
  }

  // ── رویدادها ──
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('.nav-item');
    if (nav) { navigate(nav.dataset.view); return; }
    const chip = e.target.closest('.cat-chip');
    if (chip) {
      state.cat = chip.dataset.cat || null;
      if (currentView() === 'home') { navigate('cats'); return; }
      renderCatChips(); renderCats();
    }
  });

  $('#searchInput').addEventListener('input', (e) => {
    state.q = e.target.value;
    if (currentView() !== 'cats') navigate('cats');
    else renderCats();
  });

  $('#registerForm').addEventListener('submit', (e) => { e.preventDefault(); submitRegistration(); });

  // ── شروع ──
  $('#regCat').innerHTML = Object.entries(CFG.CATEGORIES)
    .map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
  renderSlides();
  renderBusinesses();
  render();
  // واکشی اولیه — هر داده فقط یک‌بار در هر بازدید
  loadSlides().then(renderSlides).catch(() => {});
  loadBusinesses().then(renderBusinesses).catch(() => {});
  loadChannels().then(() => { if (currentView() === 'cats') renderCats(); })
    .catch(() => toast('دریافت کانال‌ها ناموفق بود'));
})();

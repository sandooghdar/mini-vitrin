// ویترین مینی — منطق مشترک (نسخهٔ ۰.۱)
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
    const d = Math.floor(h / 24);
    return faDigits(d) + ' روز پیش';
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ── REST مستقیم (خواندن عمومی — رایگان، بدون Function) ──
  async function rest(query) {
    const res = await fetch(`${CFG.API_URL}/${query}`, {
      headers: { apikey: CFG.ANON_KEY, Authorization: 'Bearer ' + CFG.ANON_KEY },
    });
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

  // ── داده‌ها (با کش در حافظهٔ صفحه؛ هیچ تایمر یا واکشی خودکار) ──
  const state = { channels: null, needs: null, cat: null, q: '' };

  async function loadChannels() {
    if (state.channels) return state.channels;
    state.channels = await rest(
      'channels?select=id,name,link,category,description,avatar_char,member_count,votes' +
      '&status=eq.verified&order=votes.desc&limit=60'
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

  // ── رندر بخش‌ها ──
  function renderSlides() {
    $('#slides').innerHTML = CFG.SLIDES.map((s) => `
      <div class="slide" style="background:${s.color}">
        <div class="slide-title">${esc(s.title)}</div>
        <div class="slide-text">${esc(s.text)}</div>
      </div>`).join('');
  }

  function channelCard(c) {
    const cat = CFG.CATEGORIES[c.category] || { label: 'سایر', color: '#6B7280', icon: '•' };
    return `
      <a class="ch-card" href="${esc(c.link)}" target="_blank" rel="noopener">
        <div class="ch-avatar" style="background:${cat.color}">${esc(c.avatar_char || (c.name || 'ک').slice(0, 1))}</div>
        <div class="ch-body">
          <div class="ch-name">${esc(c.name)}</div>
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
    // هر دو جایگاه چیپ‌ها (خانه و دسته‌ها) پر می‌شوند
    document.querySelectorAll('.cat-chips').forEach((el) => { el.innerHTML = html; });
  }

  function renderBusinesses() {
    $('#bizList').innerHTML = CFG.BUSINESSES.map((b) => `
      <div class="biz-card">
        <div class="biz-icon">${b.icon}</div>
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
      // پیش‌نمایش نیازها در خانه (اگر داده آماده است)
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
    if (v === 'needs') renderNeeds();
    if (v === 'account') renderAccount();
  }

  // ── حساب (فاز ۲: ورود با initData برنامک ایتا) ──
  function renderAccount() {
    $('#view-account').innerHTML = `
      <div class="card center-card">
        <div class="big-icon">👤</div>
        <h2>حساب کاربری</h2>
        <p class="muted">ورود بدون شماره و بدون پیامک، مستقیم با هویت ایتا —
        به‌محض اتصال بک‌اند نسخهٔ مینی فعال می‌شود.</p>
        <button class="btn-primary" id="loginSoonBtn">ورود با ایتا</button>
      </div>`;
    $('#loginSoonBtn').onclick = () => toast('ورود با ایتا در مرحلهٔ بعد وصل می‌شود');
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

  // فرم ثبت کانال — فاز ۲ به بک‌اند وصل می‌شود (PROJECT_STATUS.md)
  $('#registerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#regName').value.trim();
    const link = $('#regLink').value.trim();
    if (name.length < 2) { toast('نام را کامل وارد کن'); return; }
    if (!/^https:\/\//.test(link)) { toast('لینک باید با https:// شروع شود'); return; }
    toast('ثبت اولیه ذخیره شد؛ اتصال بک‌اند در مرحلهٔ بعد فعال می‌شود');
  });

  // ── شروع ──
  // پر کردن انتخاب دسته‌بندی فرم ثبت
  $('#regCat').innerHTML = Object.entries(CFG.CATEGORIES)
    .map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
  renderSlides();
  renderBusinesses();
  render();
  // واکشی اولیهٔ کانال‌ها فقط یک‌بار و بی‌صدا (برای جست‌وجو و دسته‌ها)
  loadChannels().then(() => { if (currentView() === 'cats') renderCats(); })
    .catch(() => toast('دریافت کانال‌ها ناموفق بود'));
})();

window.MINI_CONFIG = {
  // ===== آریانت BaaS (فعلاً همان پروژهٔ «vitrin»؛ تصمیم پروژهٔ جدا برای مینی
  // هنوز با هماهنگی کاربر باز است — ARCHITECTURE.md) =====
  API_URL: 'https://h7vdv9we9nv5u1bnhw5g.baas.arianet.app/rest/v1',
  // کلید عمومی Anon (فقط خواندنِ سیاست‌گذاری‌شده؛ هیچ رمزی اینجا نیست)
  ANON_KEY: 'eyJhbGciOiJIUzI1NiIsImtpZCI6ImtfMGZjMDE1ZmEwZDQzZmQxOCIsInR5cCI6IkpXVCJ9.eyJleHAiOjIxMTI3MTkyMzcsImlhdCI6MTc5NzM1OTIzNywiaXNzIjoiaHR0cHM6Ly9oN3Zkdjl3ZTludjV1MWJuaHc1Zy5iYWFzLmFyaWFuZXQuYXBwL2F1dGgvdjEiLCJyZWYiOiJoN3Zkdjl3ZTludjV1MWJuaHc1ZyIsInJvbGUiOiJhbm9uIn0.XyPF_vC25rTIpsD7-oCtdl8AFEBAUaFB7Fglc7PLCzrd_1T38Ml7x0It0YPMx3lHd79f1GIgd0m_5S0ECzSBSA',

  // آدرس تابع احراز هویت — فاز ۲ (ورود با initData برنامک ایتا)
  AUTH_FUNCTION_URL: 'https://h7vdv9we9nv5u1bnhw5g.baas.arianet.app/functions/v1/auth-otp',

  // ===== دسته‌بندی‌ها (هم‌خانوادهٔ ویترینم اصلی) =====
  CATEGORIES: {
    shopping:      { label: 'فروشگاهی',  color: '#F97316', icon: '🛍' },
    service:       { label: 'خدمات',     color: '#3B82F6', icon: '🛠' },
    education:     { label: 'آموزشی',    color: '#10B981', icon: '📚' },
    entertainment: { label: 'سرگرمی',    color: '#8B5CF6', icon: '🎬' },
    news:          { label: 'خبری',      color: '#6B7280', icon: '📰' },
    local:         { label: 'محلی',      color: '#0F766E', icon: '📍' },
  },

  // ===== کارت‌های اسلایدی (نسخهٔ اولیه: محتوای ثابت؛ بعداً از دیتابیس) =====
  SLIDES: [
    { kind: 'welcome', title: 'به ویترین مینی خوش آمدید', text: 'راهنمای کانال‌ها، گروه‌ها و کسب‌وکارهای محلی — همین‌جا در ایتا.', color: '#0F766E' },
    { kind: 'pick',    title: 'کانال منتخب هفته',        text: 'از تب «دسته‌ها» پربازدیدترین کانال‌های تأییدشده را ببینید.', color: '#F97316' },
    { kind: 'news',    title: 'ثبت کانال آسان شد',        text: 'با دکمهٔ وسط، کانال یا کسب‌وکارت را چند دقیقه‌ای ثبت کن.', color: '#3B82F6' },
  ],

  // ===== کسب‌وکارهای محلی (نسخهٔ اولیه: نمونهٔ ثابت؛ جدول دیتابیس در فاز ۲) =====
  BUSINESSES: [
    { name: 'نانوایی سنتی برادران',   text: 'نان تازهٔ سنتی از ۶ صبح، محلهٔ مرکزی',    icon: '🥖' },
    { name: 'تعمیرگاه موبایل مرکزی',  text: 'تعمیر تخصصی موبایل و تبلت، گارانتی ۳ ماهه', icon: '📱' },
    { name: 'گل‌فروشی بهار',          text: 'گل شاخه‌بریده و گیاه آپارتمانی، ارسال محلی', icon: '🌷' },
  ],
};

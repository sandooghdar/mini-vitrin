window.MINI_CONFIG = {
  // ===== آریانت BaaS — پروژهٔ اختصاصی «mini-vitrin» (پلن رایگان، iran-1) =====
  API_URL: 'https://yxmtq3caijh0fao8kfiu.baas.arianet.app/rest/v1',
  // Storage بیرون از /rest/v1 است؛ مسیر درست آپلود/خواندن عکس‌ها
  STORAGE_URL: 'https://yxmtq3caijh0fao8kfiu.baas.arianet.app/storage/v1',
  // کلید عمومی Anon (فقط خواندنِ سیاست‌گذاری‌شده + درج ثبت کانال؛ هیچ رمزی اینجا نیست)
  ANON_KEY: 'eyJhbGciOiJFUzI1NiIsImtpZCI6ImtfZjg3ZmFhNjcxOTUyNGFiMSIsInR5cCI6IkpXVCJ9.eyJleHAiOjIxMTMyMjY0MTgsImlhdCI6MTc5Nzg2NjQxOCwiaXNzIjoiaHR0cHM6Ly95eG10cTNjYWlqaDBmYW84a2ZpdS5iYWFzLmFyaWFuZXQuYXBwL2F1dGgvdjEiLCJyZWYiOiJ5eG10cTNjYWlqaDBmYW84a2ZpdSIsInJvbGUiOiJhbm9uIn0.6wkxMvIONQbHGA0q8PoZzbG5wYr-_hCfDoiCs3NzClNuA8fUFXESAK97sXP2Y_rLby_Q8ltFVn5qJw0xXfE4fQ',

  // فاز ۲: ورود با initData برنامک ایتا (تابع هنوز مستقر نشده)
  AUTH_FUNCTION_URL: 'https://yxmtq3caijh0fao8kfiu.baas.arianet.app/functions/v1/auth-otp',

  // ===== دسته‌بندی‌ها =====
  CATEGORIES: {
    shopping:      { label: 'فروشگاهی',  color: '#F97316', icon: 'shopping' },
    service:       { label: 'خدمات',     color: '#3B82F6', icon: 'service' },
    education:     { label: 'آموزشی',    color: '#10B981', icon: 'education' },
    entertainment: { label: 'سرگرمی',    color: '#8B5CF6', icon: 'entertainment' },
    news:          { label: 'خبری',      color: '#DC2626', icon: 'news' },
    local:         { label: 'محلی',      color: '#795548', icon: 'local' },
  },

  // ===== پشتیبان ثابت (اگر جدول slides/businesses خالی بود یا خواندن نشد) =====
  SLIDES: [
    { kind: 'welcome', title: 'به ویترین مینی خوش آمدید', text: 'راهنمای کانال‌ها، گروه‌ها و کسب‌وکارهای محلی — همین‌جا در ایتا.', color: '#0F766E' },
    { kind: 'pick',    title: 'کانال منتخب هفته',        text: 'از تب «دسته‌ها» پربازدیدترین کانال‌های تأییدشده را ببینید.', color: '#F97316' },
    { kind: 'news',    title: 'ثبت کانال آسان شد',        text: 'با دکمهٔ وسط، کانال یا کسب‌وکارت را چند دقیقه‌ای ثبت کن.', color: '#3B82F6' },
  ],
  BUSINESSES: [
    { name: 'نانوایی سنتی برادران',   text: 'نان تازهٔ سنتی از ۶ صبح، محلهٔ مرکزی',    icon: '🥖', category: 'local' },
    { name: 'تعمیرگاه موبایل مرکزی',  text: 'تعمیر تخصصی موبایل و تبلت، گارانتی ۳ ماهه', icon: '📱', category: 'service' },
    { name: 'گل‌فروشی بهار',          text: 'گل شاخه‌بریده و گیاه آپارتمانی، ارسال محلی', icon: '🌷', category: 'shopping' },
  ],
};

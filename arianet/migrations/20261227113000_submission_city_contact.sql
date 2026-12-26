-- رفع خطای ۴۰۰ ثبت کسب‌وکار: فرم city و contact می‌فرستد ولی جدول ثبت‌ها این ستون‌ها را نداشت
alter table public.channel_submissions add column if not exists city text;
alter table public.channel_submissions add column if not exists contact text;

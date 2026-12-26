-- آیدی تماس کسب‌وکار: کاربر هنگام ثبت وارد می‌کند و بعد از کلیک روی کارت نمایش داده می‌شود
alter table public.businesses add column if not exists contact text;

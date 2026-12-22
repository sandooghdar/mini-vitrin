-- نبض گروه‌ها بدون پستِ عمومی: پست گروه‌های بدون نام کاربری در وب ایتا عمومی نیست،
-- پس «آخرین پست» برایشان قابل دریافت نیست. نبض گروه = روند شمار اعضا بین دو اجرای نبض.
-- این ستون مقدار اعضای اجرای قبلی را نگه می‌دارد تا فرانت روند را ببیند.
-- ستون دوم: شناسهٔ عددی گروه در ایتا (مثل 44434462) — گروه‌ها فقط لینک جوین دارند
-- و شناسهٔ عددی‌شان کلید صفحهٔ شناسه و لینک‌های پست (eitaa.com/<gid>/<post>) است.

alter table public.channels add column if not exists member_count_prev bigint;
alter table public.channels add column if not exists eitaa_gid text;

notify pgrst, 'reload schema';

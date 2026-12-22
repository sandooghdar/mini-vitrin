-- ستون‌های تازهٔ کارت کانال مینی (هم‌ترازی کامل با جدول channels ویترینم):
--   last_post_at    زمان آخرین پست کانال (نبض می‌نویسد)
--   avatar_url      لوگوی واقعی کانال (نبض می‌نویسد)
--   eitaa_verified  تیک تأیید خود ایتا (نبض می‌نویسد)
-- و اجازهٔ نوشتن این ستون‌ها به کلید عمومی (الگوی rls_enable.sql ویترینم).
-- همهٔ دستورها idempotent‌اند.

alter table public.channels add column if not exists last_post_at timestamptz;
alter table public.channels add column if not exists avatar_url text;
alter table public.channels add column if not exists eitaa_verified boolean;

-- ایندکس مرتب‌سازی بر اساس فعالیت اخیر (برای «تازه‌ترین‌ها»)
create index if not exists channels_last_post_at_idx
  on public.channels (last_post_at desc nulls last);

-- اجازهٔ نوشتن ستون‌های تازه به anon (نبض با کلید عمومی می‌نویسد)؛
-- سیاست channels_update_pulse از مایگریشن قبلی سر جای خودش می‌ماند.
grant update (member_count, name, description, avatar_char, views_avg,
              last_post_at, avatar_url, eitaa_verified)
  on public.channels to anon;

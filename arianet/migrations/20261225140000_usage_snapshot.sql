-- نسخهٔ ۰.۴۶ — شمارندهٔ مصرف تابع admin در خود پنل (خواستهٔ کاربر، ۱۴۰۵/۱۰/۰۴)
-- جدول function_usage و RPC bump_usage از نسخهٔ ۰.۳۰ هست ولی تابع هرگز وصل نشده بود.
-- usage_snapshot: در «یک» فراخوانی RPC هم شمارندهٔ امروز را +۱ می‌کند و هم
-- ردیف‌های همین ماه را برمی‌گرداند، تا تابع ادمین برای نمایش مصرف پنل
-- فراخوانی اضافه‌ای نزند. فراخوانی RPC با سرویس‌رول است و RLS جدول اجازهٔ
-- دیدن به anon نمی‌دهد (شمارنده فقط از راه تابع ادمین دیده می‌شود).
create or replace function public.usage_snapshot(p_fn text)
returns table (d date, cnt bigint)
language sql
as $$
  insert into public.function_usage (fn, day, n)
  values (p_fn, current_date, 1)
  on conflict (fn, day) do update set n = public.function_usage.n + 1;

  select f.day, f.n
    from public.function_usage f
   where f.fn = p_fn
     and f.day >= date_trunc('month', current_date)::date
   order by f.day;
$$;

notify pgrst, 'reload schema';

-- ─────────────────────────────────────────────────────────────────────────────
-- ترمیم تبلیغ‌های جایگاه ویژه از جدول کانال‌ها
--   ۱) ردیف‌های موجود: عنوان/لوگوی خالی از کانالِ هم‌لینک پر می‌شود
--   ۲) explore_ads_active: از این به بعد عنوان و لوگو با coalesce از کانالِ
--      تأییدشدهٔ هم‌لینک می‌آید؛ یعنی اگر کانال بعد از ثبت تبلیغ ثبت/تأیید شود،
--      تبلیغ خودکار لوگو و نام را می‌گیرد (بدون دست‌زدن به ردیف تبلیغ)
-- ─────────────────────────────────────────────────────────────────────────────

-- ۱) ترمیم یک‌بارهٔ ردیف‌های موجود
update public.explore_ads a
   set title      = coalesce(nullif(a.title, ''), c.name, a.title),
       avatar_url = coalesce(a.avatar_url, c.avatar_url)
  from public.channels c
 where lower(c.link) = lower(a.link)
   and c.status = 'approved'
   and ( nullif(a.title, '') is null or a.avatar_url is null );

-- ۲) خواندن تبلیغ‌های فعال با ترمیم خودکار از کانال‌ها
create or replace function public.explore_ads_active() returns setof public.explore_ads
language plpgsql security definer set search_path = public as $$
begin
  perform public.explore_ads_rotate();
  return query
    select a.id, a.slot,
           coalesce(nullif(a.title, ''), c.name, a.title) as title,
           a.link,
           coalesce(a.avatar_url, c.avatar_url)           as avatar_url,
           a.banner_url, a.target_views, a.end_at, a.views,
           a.status, a.report, a.started_at, a.created_at
      from public.explore_ads a
      left join public.channels c
             on lower(c.link) = lower(a.link) and c.status = 'approved'
     where a.status = 'active'
     order by a.slot
     limit 3;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- ترمیم تبلیغ‌های جایگاه ویژه از جدول کانال‌ها
--   ۱) ردیف‌های موجود: عنوان/لوگوی خالی از کانالِ هم‌لینک پر می‌شود
--   ۲) explore_ads_active: عنوان و لوگو با coalesce از کانالِ تأییدشدهٔ هم‌لینک
--      می‌آید (اگر کانال بعد از ثبت تبلیغ ثبت/تأیید شود، تبلیغ خودکار لوگو و
--      نام می‌گیرد) + تعداد اعضا و توضیح کانال هم در همان یک فراخوانی رایگان
--      برمی‌گردد (ستون‌های members و descr)
-- ─────────────────────────────────────────────────────────────────────────────

-- ۱) ترمیم یک‌بارهٔ ردیف‌های موجود
update public.explore_ads a
   set title      = coalesce(nullif(a.title, ''), c.name, a.title),
       avatar_url = coalesce(a.avatar_url, c.avatar_url)
  from public.channels c
 where lower(c.link) = lower(a.link)
   and c.status = 'approved'
   and ( nullif(a.title, '') is null or a.avatar_url is null );

-- ۲) خواندن تبلیغ‌های فعال با ترمیم خودکار + اعضا و توضیح کانال
drop function if exists public.explore_ads_active();
create function public.explore_ads_active()
returns table (id bigint, slot smallint, title text, link text, avatar_url text,
               banner_url text, target_views bigint, end_at timestamptz,
               views bigint, status text, report jsonb, started_at timestamptz,
               created_at timestamptz, members bigint, descr text)
language plpgsql security definer set search_path = public as $$
begin
  perform public.explore_ads_rotate();
  return query
    select a.id, a.slot,
           coalesce(nullif(a.title, ''), c.name, a.title),
           a.link,
           coalesce(a.avatar_url, c.avatar_url),
           a.banner_url, a.target_views, a.end_at, a.views,
           a.status, a.report, a.started_at, a.created_at,
           c.member_count,
           left(c.description, 120)
      from public.explore_ads a
      left join public.channels c
             on lower(c.link) = lower(a.link) and c.status = 'approved'
     where a.status = 'active'
     order by a.slot
     limit 3;
end $$;
grant execute on function public.explore_ads_active() to anon;

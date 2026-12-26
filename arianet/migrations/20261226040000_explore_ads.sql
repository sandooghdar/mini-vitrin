-- ─────────────────────────────────────────────────────────────────────────────
-- جایگاه ویژهٔ تبلیغ اکسپلور (۳ جایگاه) — جدول، RLS و توابع چرخش/شمارش
--   status: queued (نوبت) → active (در حال نمایش) → done (پایان‌یافته + گزارش)
--   پایان خودکار: رسیدن به target_views یا گذشتن end_at؛ گزارش در ستون report
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.explore_ads (
  id bigint generated always as identity primary key,
  slot smallint not null check (slot between 1 and 3),
  title text not null,
  link text not null,
  avatar_url text,
  banner_url text,
  target_views bigint,
  end_at timestamptz,
  views bigint not null default 0,
  status text not null default 'queued',
  report jsonb,
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.explore_ads enable row level security;
drop policy if exists "anon_read_active_explore_ads" on public.explore_ads;
create policy "anon_read_active_explore_ads" on public.explore_ads
  for select to anon using (status = 'active');
drop policy if exists "anon_bump_explore_ad_views" on public.explore_ads;
create policy "anon_bump_explore_ad_views" on public.explore_ads
  for update to anon using (status = 'active') with check (status = 'active');
grant select on public.explore_ads to anon;
-- مهمان فقط ستون views را می‌تواند بنویسد (نه وضعیت، نه حذف)
grant update (views) on public.explore_ads to anon;

-- چرخش: تبلیغ‌های منقضی (زمان یا سقف بازدید) بسته و گزارش می‌شوند؛
-- نوبتیِ بعدیِ هر جایگاه فعال می‌شود (فقط وقتی جایگاه خالی است).
create or replace function public.explore_ads_rotate() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.explore_ads
     set status = 'done',
         report = jsonb_build_object(
           'reason', case when target_views is not null and views >= target_views
                          then 'views' else 'time' end,
           'views', views,
           'target_views', target_views,
           'started_at', started_at,
           'ended_at', now())
   where status = 'active'
     and ( (end_at is not null and end_at <= now())
        or (target_views is not null and views >= target_views) );

  update public.explore_ads a
     set status = 'active'
   where a.status = 'queued'
     and a.id = (
       select c.id from public.explore_ads c
        where c.slot = a.slot and c.status = 'queued'
        order by c.created_at, c.id
        limit 1)
     and not exists (
       select 1 from public.explore_ads b
        where b.slot = a.slot and b.status = 'active');
end $$;

-- ثبت یک بازدید تبلیغ: +۱ اتمیک؛ اگر به سقف رسید، همان‌جا بسته و گزارش می‌شود
create or replace function public.explore_ad_view(p_ad bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  update public.explore_ads
     set views = views + 1
   where id = p_ad and status = 'active'
     and (end_at is null or end_at > now())
     and (target_views is null or views < target_views)
   returning views into v;
  if v is not null then
    update public.explore_ads
       set status = 'done',
           report = jsonb_build_object(
             'reason', 'views',
             'views', views, 'target_views', target_views,
             'started_at', started_at, 'ended_at', now())
     where id = p_ad and target_views is not null
       and views >= target_views and status = 'active';
  end if;
  return coalesce(v, 0);
end $$;

-- خواندن تبلیغ‌های فعال (چرخش خودکار قبل از خواندن) — یک فراخوانی REST رایگان
create or replace function public.explore_ads_active() returns setof public.explore_ads
language plpgsql security definer set search_path = public as $$
begin
  perform public.explore_ads_rotate();
  return query
    select * from public.explore_ads where status = 'active' order by slot limit 3;
end $$;

grant execute on function public.explore_ads_rotate() to anon;
grant execute on function public.explore_ad_view(bigint) to anon;
grant execute on function public.explore_ads_active() to anon;

-- بارگذاری پنل ادمین: فهرست تبلیغ‌های اکسپلور هم در همان یک فراخوانی بیاید
create or replace function public.admin_load() returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'submissions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (select * from public.channel_submissions order by id desc limit 100) s),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
      from (select * from public.channels order by id desc limit 100) c),
    'needs', (select coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb)
      from (select * from public.needs order by id desc limit 100) n),
    'businesses', (select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
      from (select * from public.businesses order by id desc limit 100) b),
    'ads', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
      from (select * from public.ads order by id desc limit 50) a),
    'explore_ads', (select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb)
      from (select * from public.explore_ads order by id desc limit 60) e)
  );
$$;

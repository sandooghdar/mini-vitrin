-- اصلاح: مایگریشن 020000 با محتوای نادرست ثبت شده بود و جدول post_stats ساخته نشد.
-- این مایگریشن جدول آمار تعامل اکسپلور را می‌سازد (بازدید اسکرول، تپ، لایک، ذخیره) و post_views قدیمی را برمی‌دارد.
drop table if exists public.post_views;
create table if not exists public.post_stats (
  post_id bigint primary key references public.channel_posts(id) on delete cascade,
  views bigint not null default 0,
  taps bigint not null default 0,
  likes bigint not null default 0,
  saves bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.post_stats enable row level security;
drop policy if exists "anon_read_post_stats" on public.post_stats;
drop policy if exists "anon_insert_post_stats" on public.post_stats;
drop policy if exists "anon_update_post_stats" on public.post_stats;
create policy "anon_read_post_stats" on public.post_stats for select to anon using (true);
create policy "anon_insert_post_stats" on public.post_stats for insert to anon with check (true);
create policy "anon_update_post_stats" on public.post_stats for update to anon using (true) with check (true);
grant select, insert, update on public.post_stats to anon;

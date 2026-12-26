-- نسخهٔ خوانای جدول آمار تعامل اکسپلور.
-- مایگریشن 20261226020000 به‌صورت متن یک‌خطی (با \n متنی) ثبت شده بود؛ این فایل
-- فقط وضعیت نهایی همان ساختار را به‌شکل استاندارد و idempotent تضمین می‌کند.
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
create policy "anon_read_post_stats" on public.post_stats for select to anon using (true);
drop policy if exists "anon_insert_post_stats" on public.post_stats;
create policy "anon_insert_post_stats" on public.post_stats for insert to anon with check (true);
drop policy if exists "anon_update_post_stats" on public.post_stats;
create policy "anon_update_post_stats" on public.post_stats for update to anon using (true) with check (true);
grant select, insert, update on public.post_stats to anon;

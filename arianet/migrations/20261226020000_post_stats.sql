-- آمار تعامل اکسپلور: بازدید اسکرول، تپ «مشاهده در ایتا»، لایک و ذخیره — صفر-اینوکیشن با anon
-- جدول قبلی post_views (فقط شمارندهٔ تپ) جایگزین می‌شود؛ هنوز داده‌ای در آن نبود.
drop table if exists public.post_views;
create table public.post_stats (
  post_id bigint primary key references public.channel_posts(id) on delete cascade,
  views bigint not null default 0,
  taps bigint not null default 0,
  likes bigint not null default 0,
  saves bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.post_stats enable row level security;
create policy "anon_read_post_stats" on public.post_stats for select to anon using (true);
create policy "anon_insert_post_stats" on public.post_stats for insert to anon with check (true);
create policy "anon_update_post_stats" on public.post_stats for update to anon using (true) with check (true);
grant select, insert, update on public.post_stats to anon;

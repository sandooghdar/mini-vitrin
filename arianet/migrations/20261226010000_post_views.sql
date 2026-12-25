-- بازدید مینی‌ویترینی پست‌های اکسپلور: شمارندهٔ جدا تا anon نتواند به متن/رسید پست دست بزند
create table if not exists public.post_views (
  post_id bigint primary key references public.channel_posts(id) on delete cascade,
  views bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.post_views enable row level security;
create policy "anon_read_post_views" on public.post_views for select to anon using (true);
create policy "anon_insert_post_views" on public.post_views for insert to anon with check (true);
create policy "anon_update_post_views" on public.post_views for update to anon using (true) with check (true);
grant select, insert, update on public.post_views to anon;

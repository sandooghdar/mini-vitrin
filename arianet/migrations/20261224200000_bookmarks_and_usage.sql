-- نسخهٔ ۰.۳۰ — دو چیز تازه:
-- ۱) جدول bookmarks: ذخیرهٔ کارت (کانال/نیاز/کسب‌وکار) توسط کاربر؛ در پروفایل
--    تب «من» بخش «ذخیره‌شده‌های من» نمایش داده می‌شود. هویت = visitor (همان
--    الگوی رأی و کلیک: کاربر واردشده «a+شناسه»، مهمان شناسهٔ مرورگر).
-- ۲) جدول function_usage + تابع bump_usage: شمارندهٔ مصرف تابع admin —
--    تابع ادمین در هر فراخوانیِ مجاز شمارندهٔ امروز را یکی بالا می‌برد و پنل
--    مصرف امروز/ماه را نشان می‌دهد (درس ۰.۲۹: مصرف از دید پنهان نماند).

create table if not exists public.bookmarks (
  id           bigint generated always as identity primary key,
  visitor      text not null,
  entity_type  text not null,            -- channel | need | business
  entity_id    bigint not null,
  entity_title text,
  created_at   timestamptz not null default now()
);

create unique index if not exists bookmarks_once_per_visitor
  on public.bookmarks (visitor, entity_type, entity_id);

alter table public.bookmarks enable row level security;

drop policy if exists bookmarks_anon_select on public.bookmarks;
create policy bookmarks_anon_select on public.bookmarks
  for select to anon using (true);

drop policy if exists bookmarks_anon_insert on public.bookmarks;
create policy bookmarks_anon_insert on public.bookmarks
  for insert to anon with check (true);

drop policy if exists bookmarks_anon_delete on public.bookmarks;
create policy bookmarks_anon_delete on public.bookmarks
  for delete to anon using (true);

grant select, insert, delete on public.bookmarks to anon;

-- شمارندهٔ مصرف: فقط service role (تابع ادمین) می‌نویسد و می‌خواند؛
-- برای anon هیچ سیاستی تعریف نمی‌شود (RLS روشن = بسته به anon).
create table if not exists public.function_usage (
  fn  text not null,
  day date not null default current_date,
  n   bigint not null default 0,
  primary key (fn, day)
);

alter table public.function_usage enable row level security;

-- یک فراخوانی: افزایش شمارندهٔ امروز و برگرداندن مقدار تازه
create or replace function public.bump_usage(p_fn text)
returns bigint
language sql
as $$
  insert into public.function_usage (fn, day, n)
  values (p_fn, current_date, 1)
  on conflict (fn, day) do update set n = public.function_usage.n + 1
  returning n;
$$;

notify pgrst, 'reload schema';

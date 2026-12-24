-- جدول تبلیغات (جایگاه تبلیغ): سفارش‌های آگهی‌دهنده‌ها؛ تبلیغ «فعال» متن
-- جایگاه تبلیغ در متن بیو ثبت‌های تازه را پر می‌کند. فقط یک تبلیغ فعال.
create table if not exists public.ads (
  id          bigint generated always as identity primary key,
  title       text not null,              -- نام آگهی‌دهنده
  contact     text,                       -- راه ارتباطی (آیدی/شماره)
  text        text,                       -- متن/لینک تبلیغ در جایگاه
  price       bigint,                     -- قیمت (تومان)
  days        integer,                    -- مدت (روز)
  status      text not null default 'pending',  -- pending | active | done
  created_at  timestamptz not null default now(),
  ended_at    timestamptz
);
alter table public.ads enable row level security;

-- سایت فقط تبلیغِ فعال را می‌خواند (برای جایگاه تبلیغ در متن بیو)
drop policy if exists "anon_read_active_ad" on public.ads;
create policy "anon_read_active_ad" on public.ads
  for select to anon using (status = 'active');
grant select on public.ads to anon;

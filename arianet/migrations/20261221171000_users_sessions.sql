-- ویترین مینی — حساب کاربران برنامکی و نشست‌ها
-- ورود با initData ایتا: بدون شماره و بدون پیامک

create table public.app_users (
  id            bigint generated always as identity primary key,
  eitaa_user_id bigint unique,
  phone         text unique,
  display_name  text,
  created_at    timestamptz not null default now()
);

create table public.sessions (
  token      text primary key,
  user_id    bigint not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_user_idx      on public.sessions (user_id);
create index app_users_eitaa_idx    on public.app_users (eitaa_user_id);

-- فقط سرویس (نقش owner تابع‌ها) به این جدول‌ها می‌رسد؛ برای anon چیزی باز نیست
alter table public.app_users enable row level security;
alter table public.sessions  enable row level security;

-- نیازها از این پس سازنده دارند: ستون creator_user_id از قبل هست (مایگریشن اول)

-- ویترین مینی — اسکیمای اولیه
-- جدول‌ها: channels (فهرست تأییدشده)، channel_submissions (ثبت‌های در انتظار بررسی مدیر)،
-- needs (بازار نیاز)، businesses (کسب‌وکارهای محلی)، slides (کارت‌های اسلایدی)

create table public.channels (
  id           bigint generated always as identity primary key,
  name         text not null,
  kind         text not null default 'channel',   -- channel | group | business | product
  category     text not null default 'local',
  link         text not null,
  description  text,
  avatar_char  text,
  member_count bigint default 0,
  votes        bigint default 0,
  status       text not null default 'approved',  -- approved | hidden
  created_at   timestamptz not null default now()
);

create table public.channel_submissions (
  id           bigint generated always as identity primary key,
  name         text not null,
  kind         text not null default 'channel',
  category     text not null default 'local',
  link         text not null,
  description  text,
  status       text not null default 'pending',   -- pending | approved | rejected | closed
  review_note  text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);

create table public.needs (
  id              bigint generated always as identity primary key,
  title           text not null,
  description     text,
  category        text,
  location        text,
  status          text not null default 'open',   -- open | closed
  creator_user_id bigint,
  created_at      timestamptz not null default now()
);

create table public.businesses (
  id         bigint generated always as identity primary key,
  name       text not null,
  text       text,
  icon       text,
  link       text,
  status     text not null default 'approved',
  created_at timestamptz not null default now()
);

create table public.slides (
  id         bigint generated always as identity primary key,
  title      text not null,
  text       text,
  color      text default '#0F766E',
  kind       text default 'news',
  sort       int default 0,
  active     boolean default true,
  created_at timestamptz not null default now()
);

-- ── امنیت: RLS روی همهٔ جدول‌ها ──
alter table public.channels            enable row level security;
alter table public.channel_submissions enable row level security;
alter table public.needs               enable row level security;
alter table public.businesses          enable row level security;
alter table public.slides              enable row level security;

-- خواندن عمومی فقط ردیف‌های منتشرشده
create policy "anon_read_channels"    on public.channels    for select to anon using (status = 'approved');
create policy "anon_read_needs"       on public.needs       for select to anon using (status = 'open');
create policy "anon_read_businesses"  on public.businesses  for select to anon using (status = 'approved');
create policy "anon_read_slides"      on public.slides      for select to anon using (active = true);

-- ثبت کانال: فقط درج، بدون خواندن (بررسی مدیر از پنل/سرویس)
create policy "anon_submit" on public.channel_submissions for insert to anon with check (true);

-- مجوزهای نقش API
grant select on public.channels, public.needs, public.businesses, public.slides to anon;
grant insert on public.channel_submissions to anon;
grant usage on all sequences in schema public to anon;

-- ── دادهٔ اولیه: اسلایدها و کسب‌وکارها ──
insert into public.slides (title, text, color, kind, sort) values
  ('به ویترین مینی خوش آمدید', 'راهنمای کانال‌ها، گروه‌ها و کسب‌وکارهای محلی — همین‌جا در ایتا.', '#0F766E', 'welcome', 1),
  ('کانال منتخب هفته', 'از تب «دسته‌ها» پربازدیدترین کانال‌های تأییدشده را ببینید.', '#F97316', 'pick', 2),
  ('ثبت کانال آسان شد', 'با دکمهٔ وسط، کانال یا کسب‌وکارت را چند دقیقه‌ای ثبت کن.', '#3B82F6', 'news', 3);

insert into public.businesses (name, text, icon) values
  ('نانوایی سنتی برادران', 'نان تازهٔ سنتی از ۶ صبح، محلهٔ مرکزی', '🥖'),
  ('تعمیرگاه موبایل مرکزی', 'تعمیر تخصصی موبایل و تبلت، گارانتی ۳ ماهه', '📱'),
  ('گل‌فروشی بهار', 'گل شاخه‌بریده و گیاه آپارتمانی، ارسال محلی', '🌷');

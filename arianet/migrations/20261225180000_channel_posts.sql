-- ─────────────────────────────────────────────────────────────────────────────
-- اکسپلور پست‌ها: آخرین پست‌های عمومی کانال‌های عضو
-- جمع‌آوری: اکشن گیت‌هاب (eitaa_posts.py) با REST سرویس‌رول — صفر اینوکیشن تابع
-- نمایش: REST مستقیم با کلید anon — رایگان
-- پارس از صفحهٔ عمومی eitaa.com/{username} (حدود ۲۰ پست آخر هر کانال)
-- ─────────────────────────────────────────────────────────────────────────────

create table public.channel_posts (
  id          bigint generated always as identity primary key,
  channel_id  bigint not null references public.channels(id) on delete cascade,
  eitaa_id    bigint not null,                    -- شناسهٔ پست در ایتا (از data-post)
  text        text,                               -- متن پست (کوتاه‌شده تا ۱۲۰۰ نویسه)
  media_url   text,                               -- تصویر پست (اگر داشت)
  has_media   boolean not null default false,
  posted_at   timestamptz,                        -- زمان پست در ایتا (اگر صفحه داشت)
  fetched_at  timestamptz not null default now(),
  unique (channel_id, eitaa_id)                   -- کلید یکتا برای upsert بدون تکرار
);

create index channel_posts_posted_idx on public.channel_posts (posted_at desc);

alter table public.channel_posts enable row level security;

-- خواندن عمومی فقط پستِ کانال‌های تأییدشده (پیوند با RLS خود channels)
create policy "anon_read_channel_posts" on public.channel_posts
  for select to anon
  using (
    exists (
      select 1 from public.channels c
      where c.id = channel_posts.channel_id and c.status = 'approved'
    )
  );

grant select on public.channel_posts to anon;

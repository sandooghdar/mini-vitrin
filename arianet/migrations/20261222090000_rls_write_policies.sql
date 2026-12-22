-- هم‌ترازسازی سیاست‌های نوشتن مینی با ویترینم (الگوی sql/rls_enable.sql ویترینم)
-- ریشهٔ «داده‌ها به‌روز نمی‌شود»: مینی فقط سیاست خواندن برای anon داشت؛
-- PATCH نبض و POST همگام‌سازی با کلید عمومی رد می‌شدند (خطای مجوز).
-- همهٔ دستورها idempotent‌اند (اجرای دوباره بی‌ضرر).

-- ── ۱) ستون بازدید واقعی (مثل ویترینم) ──
alter table public.channels add column if not exists views_avg bigint default 0;

-- ── ۲) درج کانال با کلید عمومی (همگام‌سازی از ویترینم) ──
-- فقط ردیف‌های منتشرشده؛ مدیر می‌تواند بعداً ردیف را hidden کند.
drop policy if exists "channels_insert" on public.channels;
create policy "channels_insert"
  on public.channels for insert
  to anon
  with check (status = 'approved');

-- ── ۳) به‌روزرسانی نبض با کلید عمومی (فقط ستون‌های نبض؛ votes بسته می‌ماند) ──
grant update (member_count, name, description, avatar_char, views_avg)
  on public.channels to anon;
drop policy if exists "channels_update_pulse" on public.channels;
create policy "channels_update_pulse"
  on public.channels for update
  to anon
  using (true)
  with check (true);

-- ── ۴) درج نیاز با کلید عمومی (همگام‌سازی بازار نیاز) ──
-- ثبت نیاز کاربرِ واردشده از تابع auth-otp می‌گذرد (service key) و به این سیاست نیاز ندارد.
drop policy if exists "needs_insert" on public.needs;
create policy "needs_insert"
  on public.needs for insert
  to anon
  with check (status = 'open');

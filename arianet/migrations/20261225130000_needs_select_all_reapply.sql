-- ویترین مینی — تب «من»: کاربر باید نیازهای بستهٔ خودش را هم ببیند.
-- سیاست قبلی فقط status='open' را به anon می‌داد؛ حالا خواندن همهٔ نیازها
-- آزاد است (نیازها محتوای عمومی‌اند و راز نیستند؛ صفحهٔ بازار نیاز همچنان
-- فقط status=eq.open را می‌خواند). Idempotent.
drop policy if exists "anon_read_needs" on public.needs;
create policy "anon_read_needs"
  on public.needs for select
  to anon
  using (true);

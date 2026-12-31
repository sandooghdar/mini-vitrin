-- ۳۰ دی ۱۴۰۵ — نهایی‌کردن ساختار تبلیغ کد تأیید مالکیت
-- تبلیغ دیگر در بیو نمی‌رود؛ به‌صورت پست در کانال ارسال می‌شود و نبض آن را
-- در صفحهٔ کانال جست‌وجو می‌کند. ساختار نهایی تبلیغ (تک‌خطی و بدون مارک‌داون):
--   {متن تبلیغ} | {آیدی یا لینک}
-- قاعده: متن نباید | داشته باشد (جداکننده است)، ستاره/زیرخط مارک‌داون و
-- خط جدید در ذخیره پاک می‌شوند تا متن کپی‌شده برای کاربر با تطبیق نبض یکی باشد.
-- قواعد پروژه: idempotent + notify pgrst در انتها

create or replace function public.admin_verify_ad_save(p_token text, p_text text, p_link text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_eitaa bigint; v_id bigint; v_link text;
begin
  select u.eitaa_user_id into v_eitaa
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if v_eitaa is null or not exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  ) then
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;
  -- نهایی‌سازی ساختار: حذف مارک‌داون و خط جدید، فشرده‌سازی فاصله‌ها
  p_text := btrim(regexp_replace(coalesce(p_text, ''), '[\*\_\r\n]+', ' ', 'g'));
  p_text := btrim(regexp_replace(p_text, '\s+', ' ', 'g'));
  if char_length(p_text) < 2 or char_length(p_text) > 60 then
    return jsonb_build_object('ok', false, 'reason', 'text');
  end if;
  if position('|' in p_text) > 0 then
    return jsonb_build_object('ok', false, 'reason', 'pipe');
  end if;
  v_link := btrim(coalesce(p_link, ''));
  if v_link = '' then v_link := null; end if;
  if v_link is not null then
    if v_link like 'http://%' or v_link like 'https://%' then
      if char_length(v_link) > 120 then
        return jsonb_build_object('ok', false, 'reason', 'link');
      end if;
    elsif v_link ~ '^@[A-Za-z0-9_]+$' then
      null; -- آیدی ایتا مثل @Arzoonee
    elsif v_link ~ '^[A-Za-z0-9_]+$' then
      v_link := '@' || v_link; -- آیدی بدون @
    else
      return jsonb_build_object('ok', false, 'reason', 'link');
    end if;
  end if;
  update verify_ads set status = 'done', ended_at = now() where status = 'active';
  insert into verify_ads (text, link, status) values (p_text, v_link, 'active')
    returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

notify pgrst, 'reload schema';

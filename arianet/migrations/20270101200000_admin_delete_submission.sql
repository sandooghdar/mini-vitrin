-- مایگریشن ۲۰۲۷۰۱۰۱۲۰۰۰۰۰: حذف ثبتِ در انتظار توسط مدیر (پنل ادمین برنامک)
-- حذف نرم: status='deleted'؛ از صف مدیر خارج می‌شود و در «ثبت‌های من» سازنده
-- نشان «حذف شد» می‌بیند. قواعد پروژه: idempotent + notify pgrst در انتها.
create or replace function public.admin_delete_submission(p_sub_id bigint, p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare v_eitaa bigint;
begin
  select u.eitaa_user_id into v_eitaa
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if v_eitaa is null or not exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  ) then
    return false;
  end if;
  update channel_submissions
     set status = 'deleted', review_note = null, reviewed_at = now()
   where id = p_sub_id;
  return found;
end $fn$;
grant execute on function public.admin_delete_submission(bigint, text) to anon, authenticated;

notify pgrst, 'reload schema';

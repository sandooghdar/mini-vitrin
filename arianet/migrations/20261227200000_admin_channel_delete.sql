-- admin_delete_channel: حذف کامل کانال/گروه توسط ادمین (RPC امن، صفر اینوکیشن)
-- وابسته‌ها را هم پاک می‌کند: پست‌ها، رأی‌ها، کلیک‌ها، ردیف‌های منتخب
create or replace function public.admin_delete_channel(p_channel_id bigint, p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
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
  delete from channel_posts where channel_id = p_channel_id;
  delete from votes where channel_id = p_channel_id;
  delete from clicks where channel_id = p_channel_id;
  update featured_picks set channel_ids = array_remove(channel_ids, p_channel_id);
  delete from featured_picks where cardinality(channel_ids) = 0;
  delete from channels where id = p_channel_id;
  return found;
end $$;

grant execute on function public.admin_delete_channel(bigint, text) to anon, authenticated;

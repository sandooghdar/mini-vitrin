-- ─────────────────────────────────────────────────────────────────────────────
-- دسترسی‌های بیشتر مدیر داخل برنامک (همه RPC امن، صفر اینوکیشن تابع)
-- ۱) admin_pending_submissions: فهرست ثبت‌های در انتظار بررسی
-- ۲) admin_review_submission: تأیید (ساخت ردیف در businesses یا channels مثل
--    تابع ادمین) یا رد ثبت
-- ۳) admin_delete_need: حذف نیاز + پاسخ‌ها و گزارش‌هایش
-- ۴) admin_delete_business: حذف کسب‌وکار
-- همه با وارسی توکن نشست مدیر از admin_users.
-- ─────────────────────────────────────────────────────────────────────────────

-- فهرست ثبت‌های در انتظار
create or replace function public.admin_pending_submissions(p_token text)
returns jsonb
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
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'kind', kind, 'category', category,
      'link', link, 'description', description, 'city', city,
      'contact', contact, 'photo', photo, 'created_at', created_at
    ) order by created_at desc)
    from channel_submissions where status = 'pending'
  ), '[]'::jsonb);
end $$;

-- تأیید یا رد یک ثبت؛ تأیید همان کاری را می‌کند که تابع ادمین می‌کرد
create or replace function public.admin_review_submission(
  p_sub_id bigint, p_approve boolean, p_token text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_eitaa bigint;
        v_sub public.channel_submissions;
        v_dup  bigint;
begin
  select u.eitaa_user_id into v_eitaa
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if v_eitaa is null or not exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  ) then
    return false;
  end if;
  select * into v_sub from channel_submissions where id = p_sub_id;
  if not found then return false; end if;

  if not p_approve then
    update channel_submissions
       set status = 'rejected', review_note = null, reviewed_at = now()
     where id = p_sub_id;
    return true;
  end if;

  if v_sub.kind = 'business' then
    select count(*) into v_dup from businesses where link = v_sub.link;
    if v_dup = 0 then
      insert into businesses (name, text, icon, link, category, city, contact, photo, status)
      values (v_sub.name, coalesce(v_sub.description, ''), 'store', v_sub.link,
              v_sub.category, v_sub.city, v_sub.contact, v_sub.photo, 'approved');
    end if;
  else
    select count(*) into v_dup from channels where link = v_sub.link;
    if v_dup = 0 then
      insert into channels (name, kind, category, link, description, avatar_char, status)
      values (v_sub.name, coalesce(v_sub.kind, 'channel'), coalesce(v_sub.category, 'local'),
              v_sub.link, v_sub.description, left(coalesce(v_sub.name, 'ک'), 1), 'approved');
    end if;
  end if;
  update channel_submissions
     set status = 'approved', review_note = null, reviewed_at = now()
   where id = p_sub_id;
  return true;
end $$;

-- حذف نیاز به‌همراه پاسخ‌ها و گزارش‌هایش
create or replace function public.admin_delete_need(p_need_id bigint, p_token text)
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
  delete from need_answers where need_id = p_need_id;
  delete from need_reports where need_id = p_need_id;
  delete from needs where id = p_need_id;
  return found;
end $$;

-- حذف کسب‌وکار
create or replace function public.admin_delete_business(p_biz_id bigint, p_token text)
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
  delete from businesses where id = p_biz_id;
  return found;
end $$;

grant execute on function public.admin_pending_submissions(text) to anon, authenticated;
grant execute on function public.admin_review_submission(bigint, boolean, text) to anon, authenticated;
grant execute on function public.admin_delete_need(bigint, text) to anon, authenticated;
grant execute on function public.admin_delete_business(bigint, text) to anon, authenticated;

-- ۲۹ دی ۱۴۰۵ — جایگاه «تبلیغ در کد تأیید مالکیت»
-- مدیر یک متن+لینک کوتاه ثبت می‌کند؛ متن کد تأیید کاربر (بعد از ثبت کانال)
-- با همان تبلیغ ساخته می‌شود: «کد تأیید شما: MVT-xxxxx | متن تبلیغ لینک»
-- قواعد پروژه: idempotent + notify pgrst در انتها

create table if not exists verify_ads (
  id bigint generated always as identity primary key,
  text text not null,
  link text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

alter table verify_ads enable row level security;

drop policy if exists verify_ads_read on verify_ads;
create policy verify_ads_read on verify_ads
  for select to anon using (true);

-- ── فهرست برای پنل ادمین برنامک ──
create or replace function public.admin_verify_ad_list(p_token text)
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
      'id', v.id, 'text', v.text, 'link', v.link,
      'status', v.status, 'created_at', v.created_at) order by v.id desc)
    from verify_ads v limit 20
  ), '[]'::jsonb);
end $$;

-- ── ثبت تبلیغ تازه: قبلیِ فعال پایان می‌یابد و این فعال می‌شود ──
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
  p_text := btrim(coalesce(p_text, ''));
  if char_length(p_text) < 2 or char_length(p_text) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'text');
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

-- ── فعال/پایان: فعال‌سازی، بقیهٔ فعال‌ها را پایان می‌دهد ──
create or replace function public.admin_verify_ad_status(p_token text, p_id bigint, p_active boolean)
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
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;
  if p_active then
    update verify_ads set status = 'done', ended_at = now() where status = 'active' and id <> p_id;
    update verify_ads set status = 'active', ended_at = null where id = p_id;
  else
    update verify_ads set status = 'done', ended_at = now() where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── حذف ──
create or replace function public.admin_verify_ad_delete(p_token text, p_id bigint)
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
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;
  delete from verify_ads where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── ویرایش متن/لینک ──
create or replace function public.admin_verify_ad_edit(p_token text, p_id bigint, p_text text, p_link text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_eitaa bigint; v_link text;
begin
  select u.eitaa_user_id into v_eitaa
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if v_eitaa is null or not exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  ) then
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;
  p_text := btrim(coalesce(p_text, ''));
  if char_length(p_text) < 2 or char_length(p_text) > 80 then
    return jsonb_build_object('ok', false, 'reason', 'text');
  end if;
  v_link := btrim(coalesce(p_link, ''));
  if v_link = '' then v_link := null; end if;
  if v_link is not null then
    if v_link like 'http://%' or v_link like 'https://%' then
      if char_length(v_link) > 120 then
        return jsonb_build_object('ok', false, 'reason', 'link');
      end if;
    elsif v_link ~ '^@[A-Za-z0-9_]+$' then
      null;
    elsif v_link ~ '^[A-Za-z0-9_]+$' then
      v_link := '@' || v_link;
    else
      return jsonb_build_object('ok', false, 'reason', 'link');
    end if;
  end if;
  update verify_ads set text = p_text, link = v_link where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function
  public.admin_verify_ad_list(text),
  public.admin_verify_ad_save(text, text, text),
  public.admin_verify_ad_status(text, bigint, boolean),
  public.admin_verify_ad_edit(text, bigint, text, text),
  public.admin_verify_ad_delete(text, bigint)
to anon;

-- ── admin_load: جایگاه تبلیغ کد تأیید به بارگذاری پنل سایت اضافه می‌شود ──
create or replace function public.admin_load()
returns jsonb
language sql
stable
set search_path to 'public'
as $$
  select jsonb_build_object(
    'submissions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (select * from public.channel_submissions order by id desc limit 100) s),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
      from (select * from public.channels order by id desc limit 100) c),
    'needs', (select coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb)
      from (select * from public.needs order by id desc limit 100) n),
    'businesses', (select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
      from (select * from public.businesses order by id desc limit 100) b),
    'ads', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
      from (select * from public.ads order by id desc limit 50) a),
    'explore_ads', (select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb)
      from (select * from public.explore_ads order by id desc limit 60) e),
    'verify_ads', (select coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb)
      from (select * from public.verify_ads order by id desc limit 20) v)
  );
$$;

notify pgrst, 'reload schema';

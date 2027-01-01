-- مایگریشن ۲۰۲۷۰۱۰۱۱۹۰۰۰۰: تأیید مالکیت برای هر لینک فقط یک‌بار + صف تأیید مدیر
-- قاعدهٔ کاربر: کانالی که یک‌بار تأیید مالکیت شد، برای ثبت کسب‌وکار (یا بالعکس)
-- دوباره کد تأیید مالکیت نمی‌خواهد؛ کسب‌وکار فقط تأیید مدیر می‌خواهد.
-- ۱) ستون ownership_verified روی channel_submissions
-- ۲) نبضِ ثبت‌های در انتظار: ثبتِ تأییدِ مالکیت‌شده را دوباره بررسی نکند
-- ۳) تأیید نبض برای کسب‌وکار: ساخت خودکار ممنوع؛ مالکیت ثبت و در صف مدیر می‌ماند
-- ۴) link_ownership_verified: آیا این لینک قبلاً تأیید مالکیت شده؟ (رد شدن از کد تأیید)
-- ۵) my_submissions: ownership_verified در خروجی
-- ۶) admin_pending_submissions: فقط ثبت‌های واقعاً منتظر مدیر + نشان مالکیت
-- قواعد پروژه: idempotent + notify pgrst در انتها.

alter table public.channel_submissions
  add column if not exists ownership_verified boolean not null default false;

-- ۲) نبض ثبت‌های در انتظار: بدون ثبت‌های تأییدِ مالکیت‌شده
drop function if exists public.pulse_pending_submissions();
create function public.pulse_pending_submissions()
returns table(id bigint, name text, kind text, category text, link text, description text, verify_code text, eff_ad text, created_at timestamp with time zone)
language sql
security definer
set search_path = public
as $fn$
  select s.id, s.name, s.kind, s.category, s.link, s.description,
         s.verify_code,
         coalesce(
           s.ad_snapshot,
           (select va.text || coalesce(' ' || va.link, '')
              from public.verify_ads va where va.status = 'active' limit 1)
         ) as eff_ad,
         s.created_at
  from public.channel_submissions s
  where s.status = 'pending'
    and s.verify_code is not null
    and s.ownership_verified = false
    and s.created_at > now() - interval '48 hours'
  order by s.id asc limit 50;
$fn$;

-- ۳) تأیید نبض: کانال خودکار ساخته می‌شود (با تیک مالکیت)؛ کسب‌وکار هرگز
-- خودکار ساخته نمی‌شود و در صف تأیید مدیر می‌ماند
create or replace function public.pulse_approve_submission(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_sb public.channel_submissions;
  v_dup bigint;
  v_made_ch boolean := false;
  v_to_admin boolean := false;
begin
  select * into v_sb from public.channel_submissions
   where id = p_id and status = 'pending' and verify_code is not null;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_pending');
  end if;
  if v_sb.kind = 'business' then
    -- مالکیت اثبات شد؛ ساخت کسب‌وکار فقط با تأیید مدیر
    update public.channel_submissions
       set ownership_verified = true, reviewed_at = now()
     where id = p_id;
    v_to_admin := true;
  else
    select id into v_dup from public.channels where link = v_sb.link limit 1;
    if v_dup is null then
      insert into public.channels (name, kind, category, link, description,
                                   avatar_char, status, eitaa_verified)
      values (v_sb.name, coalesce(v_sb.kind, 'channel'),
              coalesce(v_sb.category, 'local'), v_sb.link, v_sb.description,
              left(coalesce(v_sb.name, 'ک'), 1), 'approved', true);
      v_made_ch := true;
    end if;
    update public.channel_submissions
       set status = 'approved', ownership_verified = true, reviewed_at = now()
     where id = p_id;
  end if;
  return jsonb_build_object('ok', true,
                            'channel_created', v_made_ch,
                            'to_admin', v_to_admin);
end $fn$;

-- ۴) آیا این لینک قبلاً تأیید مالکیت شده؟ (کانالِ تیک‌دار یا ثبتِ تأییدشده)
-- تطبیق روی نام کاربری (آخرین بخش مسیر) انجام می‌شود تا لینک چندبخشی مثل
-- eitaa.com/vitrino_app/bibi_moon با eitaa.com/bibi_moon یکی شمرده شود.
create or replace function public.link_ownership_verified(p_link text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_un text;
begin
  v_un := lower(btrim(split_part(
    regexp_replace(coalesce(p_link, ''), '^https?://(eitaa\.com|eitaa\.me)/', '', 'i'),
    '/', -1)));
  if v_un = '' or v_un is null then return false; end if;
  return exists (
    select 1 from public.channels c
     where lower(btrim(split_part(
             regexp_replace(c.link, '^https?://(eitaa\.com|eitaa\.me)/', '', 'i'),
             '/', -1))) = v_un
       and c.eitaa_verified = true
  ) or exists (
    select 1 from public.channel_submissions s
     where lower(btrim(split_part(
             regexp_replace(s.link, '^https?://(eitaa\.com|eitaa\.me)/', '', 'i'),
             '/', -1))) = v_un
       and s.status = 'approved'
  );
end $fn$;
grant execute on function public.link_ownership_verified(text) to anon, authenticated;

-- ۵) my_submissions با ownership_verified (نوع خروجی عوض می‌شود؛ اول drop)
drop function if exists public.my_submissions(text);
create function public.my_submissions(p_token text)
returns table(id bigint, name text, kind text, category text, link text, description text, status text, verify_code text, ad_snapshot text, ownership_verified boolean, created_at timestamp with time zone)
language plpgsql
security definer
set search_path = public
as $fn$
declare v_user bigint;
begin
  select user_id into v_user from public.sessions
    where token = p_token and expires_at > now() limit 1;
  if v_user is null then return; end if;
  return query
    select s.id, s.name, s.kind, s.category, s.link,
           s.description, s.status, s.verify_code, s.ad_snapshot,
           s.ownership_verified, s.created_at
    from public.channel_submissions s
    where s.creator_user_id = v_user
    order by s.created_at desc limit 50;
end $fn$;

-- ۶) فهرست مدیر: فقط ثبت‌های واقعاً منتظر مدیر (بدون کد تأیید = لینک قبلاً
-- تأیید مالکیت شده، یا مالکیت تازه اثبات شده) + نشان مالکیت
create or replace function public.admin_pending_submissions(p_token text)
returns jsonb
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
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'kind', kind, 'category', category,
      'link', link, 'description', description, 'city', city,
      'contact', contact, 'photo', photo,
      'ownership_verified', ownership_verified, 'created_at', created_at
    ) order by created_at desc)
    from channel_submissions
    where status = 'pending'
      and (verify_code is null or ownership_verified = true)
  ), '[]'::jsonb);
end $fn$;

notify pgrst, 'reload schema';

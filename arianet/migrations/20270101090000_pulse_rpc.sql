-- ۱۰ دی ۱۴۰۵ — ریشهٔ تأییدنشدن کدهای مالکیت: جدول channel_submissions
-- RLS روشن دارد و هیچ سیاستی ندارد؛ پس کلید عمومی (anon) که نبض استفاده
-- می‌کند نمی‌توانست ثبت‌های در انتظار را بخواند یا وضعیتشان را تغییر دهد.
-- راه‌حل: دو RPC امن با SECURITY DEFINER برای نبض (خواندن در انتظارها و
-- تأیید) + ضربان نبض در جدول pulse_runs برای دیدن ران‌ها از پایگاه‌داده
-- + افزودن ad_snapshot به خروجی my_submissions (متن کامل در «ثبت‌های من»). 
-- قواعد پروژه: idempotent + notify pgrst در انتها

-- ۱) ثبت‌های من: ستون ad_snapshot (متن تبلیغ ثبت‌شده در لحظهٔ ثبت)
-- نوع خروجی عوض می‌شود؛ نسخهٔ قبلی اول حذف می‌شود
drop function if exists public.my_submissions(text);
create or replace function public.my_submissions(p_token text)
returns table(id bigint, name text, kind text, category text, link text,
              description text, status text, verify_code text,
              ad_snapshot text, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare v_user bigint;
begin
  select user_id into v_user from public.sessions
    where token = p_token and expires_at > now() limit 1;
  if v_user is null then return; end if;
  return query
    select s.id, s.name, s.kind, s.category, s.link,
           s.description, s.status, s.verify_code, s.ad_snapshot, s.created_at
    from public.channel_submissions s
    where s.creator_user_id = v_user
    order by s.created_at desc limit 50;
end $$;

-- ۲) جدول ضربان نبض (فقط RPC امن در آن می‌نویسد؛ RLS روشن، بدون سیاست)
create table if not exists public.pulse_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  note jsonb
);
alter table public.pulse_runs enable row level security;

create or replace function public.pulse_heartbeat(p_note jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.pulse_runs (note) values (p_note);
$$;

-- ۳) ثبت‌های در انتظار برای نبض (فقط ۴۸ ساعت اخیر؛ تبلیغ مؤثر هر ردیف
--    سمت پایگاه‌داده حساب می‌شود تا نبض به verify_ads دست نزند)
create or replace function public.pulse_pending_submissions()
returns table(id bigint, name text, kind text, category text, link text,
              description text, verify_code text, eff_ad text, created_at timestamptz)
language sql
security definer
set search_path = public
as $$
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
    and s.created_at > now() - interval '48 hours'
  order by s.id asc limit 50;
$$;

-- ۴) تأیید امن یک ثبت توسط نبض: ساخت کانال/کسب‌وکار اگر نباشد + approved
create or replace function public.pulse_approve_submission(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sb public.channel_submissions;
  v_dup bigint;
  v_made_ch boolean := false;
  v_made_bz boolean := false;
begin
  select * into v_sb from public.channel_submissions
   where id = p_id and status = 'pending' and verify_code is not null;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_pending');
  end if;
  if v_sb.kind = 'business' then
    select id into v_dup from public.businesses where link = v_sb.link limit 1;
    if v_dup is null then
      insert into public.businesses (name, text, icon, link, category, status)
      values (v_sb.name, coalesce(v_sb.description, ''), 'store', v_sb.link,
              v_sb.category, 'approved');
      v_made_bz := true;
    end if;
  else
    select id into v_dup from public.channels where link = v_sb.link limit 1;
    if v_dup is null then
      insert into public.channels (name, kind, category, link, description,
                                   avatar_char, status)
      values (v_sb.name, coalesce(v_sb.kind, 'channel'),
              coalesce(v_sb.category, 'local'), v_sb.link, v_sb.description,
              left(coalesce(v_sb.name, 'ک'), 1), 'approved');
      v_made_ch := true;
    end if;
  end if;
  update public.channel_submissions
     set status = 'approved', reviewed_at = now()
   where id = p_id;
  return jsonb_build_object('ok', true,
                            'channel_created', v_made_ch,
                            'business_created', v_made_bz);
end $$;

notify pgrst, 'reload schema';

-- مایگریشن ۲۰۲۷۰۱۰۱۱۷۰۰۰۰: کانال/کسب‌وکارِ ساخته‌شده از ثبتِ تأییدشدهٔ نبض،
-- تیک تأیید مالکیت (eitaa_verified) بگیرد؛ چون تأیید خودکار یعنی کد مالکیت
-- همراه تبلیغ در کانال دیده شده است. قواعد پروژه: idempotent + notify pgrst.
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
                                   avatar_char, status, eitaa_verified)
      values (v_sb.name, coalesce(v_sb.kind, 'channel'),
              coalesce(v_sb.category, 'local'), v_sb.link, v_sb.description,
              left(coalesce(v_sb.name, 'ک'), 1), 'approved', true);
      v_made_ch := true;
    end if;
  end if;
  update public.channel_submissions
     set status = 'approved', reviewed_at = now()
   where id = p_id;
  return jsonb_build_object('ok', true,
                            'channel_created', v_made_ch,
                            'business_created', v_made_bz);
end $fn$;

notify pgrst, 'reload schema';

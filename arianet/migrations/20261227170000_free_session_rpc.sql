-- ─────────────────────────────────────────────────────────────────────────────
-- حذف مصرف اینوکیشن از کارهای روزمرهٔ برنامک: این سه کار قبلاً تابع auth-otp
-- را صدا می‌زدند (هر بار ۱ اینوکیشن)؛ از این به بعد RPC امن و رایگان‌اند:
-- ۱) session_logout: خروج (حذف ردیف نشست)
-- ۲) need_create_rpc: ثبت نیاز (با توکن نشست؛ سازنده از نشست در می‌آید)
-- ۳) session_me: وارسی نشست و برگرداندن کاربر (جایگزین me تابع)
-- ورود خودکار با initData (ورودی ایتایار) همچنان تابع می‌ماند چون امضای
-- initData باید با توکن ربات وارسی شود و آن راز فقط در env تابع است؛
-- ولی هر بار فقط ۱ اینوکیشن است و با نشست کش‌شده تکرار نمی‌شود.
-- ─────────────────────────────────────────────────────────────────────────────

-- خروج: حذف نشست (رایگان)
create or replace function public.session_logout(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from sessions where token = p_token;
  return found;
end $$;

-- ثبت نیاز با توکن نشست (رایگان؛ جایگزین need_create تابع)
create or replace function public.need_create_rpc(
  p_token text, p_title text, p_description text,
  p_category text, p_location text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare v_uid bigint;
        v_id  bigint;
begin
  select user_id into v_uid from sessions
   where token = p_token and expires_at > now();
  if v_uid is null then
    raise exception 'bad_session';
  end if;
  if p_title is null or length(btrim(p_title)) < 3 then
    raise exception 'bad_title';
  end if;
  insert into needs (title, description, category, location, creator_user_id)
  values (btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
          nullif(btrim(coalesce(p_category, '')), ''),
          nullif(btrim(coalesce(p_location, '')), ''), v_uid)
  returning id into v_id;
  return v_id;
end $$;

-- وارسی نشست و برگرداندن کاربر (رایگان؛ جایگزین me تابع)
create or replace function public.session_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_row record;
begin
  select u.id, u.eitaa_user_id, u.display_name
    into v_row
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if not found then
    raise exception 'bad_session';
  end if;
  return jsonb_build_object(
    'id', v_row.id, 'eitaa_user_id', v_row.eitaa_user_id,
    'name', v_row.display_name
  );
end $$;

grant execute on function public.session_logout(text) to anon, authenticated;
grant execute on function public.need_create_rpc(text, text, text, text, text) to anon, authenticated;
grant execute on function public.session_me(text) to anon, authenticated;

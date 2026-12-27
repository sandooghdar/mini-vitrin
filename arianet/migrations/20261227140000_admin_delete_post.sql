-- ─────────────────────────────────────────────────────────────────────────────
-- حذف پست تازه‌ها (اکسپلور) توسط مدیر از داخل برنامک — RPC امن، صفر اینوکیشن تابع
-- مدیر با حساب خودش در ایتا وارد می‌شود؛ توکن نشستش وارسی می‌شود و اگر در
-- admin_users بود، پست حذف می‌شود (آمار post_stats با cascade پاک می‌شود).
-- فهرست مدیرها: جدول admin_users (برای anon چیزی باز نیست؛ فقط تابع می‌خواندش)
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.admin_users (
  eitaa_user_id bigint primary key,
  added_at      timestamptz not null default now()
);

alter table public.admin_users enable row level security;
-- عمداً هیچ سیاستی برای anon/authenticated روی admin_users نمی‌دهیم.

-- آیا این نشست مال مدیر است؟ (برای نشان دادن دکمهٔ حذف در برنامک)
create or replace function public.am_i_admin(p_token text)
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
  return v_eitaa is not null and exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  );
end $$;

-- حذف پست تازه‌ها با توکن نشست مدیر
create or replace function public.admin_delete_post(p_post_id bigint, p_token text)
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
  delete from channel_posts where id = p_post_id;
  return found;
end $$;

grant execute on function public.am_i_admin(text) to anon, authenticated;
grant execute on function public.admin_delete_post(bigint, text) to anon, authenticated;
revoke all on table public.admin_users from anon, authenticated;

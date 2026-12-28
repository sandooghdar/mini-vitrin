-- ─────────────────────────────────────────────────────────────────────────────────────
-- رفع یافته‌های Advisors پنل آریانت:
-- ۱) ERROR «RLS disabled in an exposed schema» → جدول featured_picks
--    (فقط تابع featured_channels با security definer در آن می‌نویسد؛
--    هیچ دسترسی مستقیمی برای anon لازم نیست، پس RLS روشن و بدون سیاست)
-- ۲) WARN «mutable search_path» → سه تابع admin_load، bump_usage، usage_snapshot
-- ۳) WARN «Duplicate indexes» → ایندکس تکراری app_users_eitaa_idx حذف می‌شود
--    (مثل ایندکس یکتای app_users_eitaa_user_id_key است)
-- ۴) WARN «Policy that always allows writes» → سیاست حذف bookmarks که با
--    using (true) اجازهٔ حذف ذخیره‌شدهٔ هر بازدیدکننده را می‌داد؛ حالا فقط
--    وقتی هدر x-visitor با ستون visitor سطر برابر است حذف مجاز است.
-- ۵) بازخورد تکراری: admin_review_submission حالا متن برمی‌گرداند:
--    'created' | 'duplicate' | 'rejected' | 'denied'
-- ─────────────────────────────────────────────────────────────────────────────────────

alter table public.featured_picks enable row level security;

alter function public.admin_load() set search_path = public;
alter function public.bump_usage(text) set search_path = public;
alter function public.usage_snapshot(text) set search_path = public;

drop index if exists public.app_users_eitaa_idx;

drop policy if exists bookmarks_anon_delete on public.bookmarks;
create policy bookmarks_anon_delete on public.bookmarks
  for delete to anon
  using (visitor = coalesce(current_setting('request.headers', true)::jsonb->>'x-visitor', ''));

-- بازگشتِ گویای نتیجهٔ تأیید (تکراری بودن لینک دیگر بی‌صدا نیست)
drop function if exists public.admin_review_submission(bigint, boolean, text);
create function public.admin_review_submission(
  p_sub_id bigint, p_approve boolean, p_token text
)
returns text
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
    return 'denied';
  end if;
  select * into v_sub from channel_submissions where id = p_sub_id;
  if not found then return 'denied'; end if;

  if not p_approve then
    update channel_submissions
       set status = 'rejected', review_note = null, reviewed_at = now()
     where id = p_sub_id;
    return 'rejected';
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
  return case when v_dup = 0 then 'created' else 'duplicate' end;
end $$;

grant execute on function public.admin_review_submission(bigint, boolean, text) to anon, authenticated;

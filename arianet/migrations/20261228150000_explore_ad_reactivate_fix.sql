-- رفع باگ فعال‌سازی مجدد تبلیغ جایگاه ویژهٔ اکسپلور:
-- شمارندهٔ بازدید و گزارشِ دورهٔ قبلی پاک نمی‌شد (مثلاً بازدید ۵ از سقف ۵
-- باقی می‌ماند) و تابع چرخش خودکار بلافاصله تبلیغ را دوباره «پایان‌یافته»
-- می‌کرد؛ نتیجه: فعال‌سازی در تازه‌ها هیچ چیزی نشان نمی‌داد و دکمهٔ پنل
-- هم بعد از بازگشت به حالت پایان‌یافته برمی‌گشت.
-- اصلاح: با فعال‌سازی، بازدید صفر و گزارش خالی می‌شود تا دورهٔ تازه از صفر شروع شود.
create or replace function public.admin_set_explore_ad_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_row jsonb;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('queued', 'active', 'done') then raise exception 'وضعیت نامعتبر است'; end if;
  update explore_ads
     set status = p_status,
         started_at = case when p_status = 'active' then now() else started_at end,
         views = case when p_status = 'active' then 0 else views end,
         report = case when p_status = 'active' then null
                       when p_status = 'done'
            then jsonb_build_object('reason', 'manual', 'ended_at', now())
            else report end
   where id = p_id;
  select to_jsonb(explore_ads.*) into v_row from explore_ads where id = p_id;
  return jsonb_build_object('ok', true, 'row', v_row);
end $$;

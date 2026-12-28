-- گارد جایگاه تبلیغ جایگاه ویژهٔ اکسپلور:
-- در هر جایگاه فقط یک تبلیغ فعال. اگر ادمین تبلیغی را فعال کند که جایگاهش
-- از قبل اشغال است، تبلیغ به‌جای فعال‌سازی به نوبت می‌رود و پیام روشن
-- برمی‌گردد؛ چرخش خودکار هم بعد از پایان تبلیغ فعلی، نوبت را فعال می‌کند.
create or replace function public.admin_set_explore_ad_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_slot int;
  v_occupied explore_ads%rowtype;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('queued', 'active', 'done') then raise exception 'وضعیت نامعتبر است'; end if;

  if p_status = 'active' then
    select slot into v_slot from explore_ads where id = p_id;
    if v_slot is null then raise exception 'تبلیغ پیدا نشد'; end if;
    -- جایگاه اشغال؟ تبلیغ به نوبت می‌رود (نه فعال‌سازی روی تبلیغ فعال فعلی)
    select * into v_occupied
      from explore_ads
     where slot = v_slot and status = 'active' and id <> p_id
     limit 1;
    if found then
      update explore_ads set status = 'queued' where id = p_id;
      select to_jsonb(explore_ads.*) into v_row from explore_ads where id = p_id;
      return jsonb_build_object(
        'ok', true, 'queued', true,
        'message', 'جایگاه ' || v_slot || ' در حال حاضر اشغال است («' ||
                   coalesce(v_occupied.title, '') || '» فعال است)؛ این تبلیغ به نوبت رفت و پس از پایان تبلیغ فعلی همان جایگاه خودکار فعال می‌شود.',
        'row', v_row
      );
    end if;
  end if;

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

-- وضعیت فعلی: دو تبلیغ هم‌زمان فعال در جایگاه ۱. طبق همان قاعده، اولی
-- (زودتر فعال‌شده) فعال می‌ماند و بقیه به نوبت می‌روند.
update explore_ads e
   set status = 'queued'
  where e.status = 'active'
    and e.started_at < (
      select max(x.started_at) from explore_ads x
       where x.status = 'active' and x.slot = e.slot
    );

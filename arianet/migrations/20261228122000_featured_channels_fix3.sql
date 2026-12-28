-- ادامهٔ اصلاح: views_avg هم در جدول channels از نوع bigint است ولی خروجی
-- تابع numeric اعلام شده بود (42804 در ستون دهم). تبدیل صریح به numeric.
-- ادامهٔ اصلاح: channels.votes از نوع bigint است ولی خروجی تابع integer اعلام شده بود
-- (42804 در ستون نهم). تبدیل صریح به integer در انتخاب نهایی.
-- اصلاح featured_channels: ارجاع‌های بدون پیشوند به ستون‌های جدول channels
-- با متغیرهای خروجی RETURNS TABLE تضاد می‌گرفتند (42702) و پستگریست ۴۰۰ می‌داد.
-- فقط سه پرس‌وجوی نرمال‌سازی امتیازها پیشوند می‌گیرند؛ بقیهٔ بدنه دست‌نخورده است.
create or replace function public.featured_channels()
returns table (id bigint, name text, kind text, category text, link text, description text,
               avatar_char text, member_count bigint, votes integer, views_avg numeric,
               avatar_url text, eitaa_verified boolean)
language plpgsql security definer set search_path = public as $$
declare
  max_votes  numeric;
  max_growth numeric;
  max_views  numeric;
  prev_ids   bigint[];
  top5       bigint[];
  final5     bigint[];
  v_slot     int;
  v_lock_id  bigint;
begin
  -- ۱) نوبت‌ها: شروع و پایان‌های رسیده را وضعیت‌گذاری کن
  update featured_queue set status = 'active'
   where status = 'waiting' and start_at <= now();
  -- نوبت موقت که تمام شد: کانال قفل‌شده به‌خودی‌خود برمی‌گردد
  update featured_queue set status = 'done'
   where mode = 'temp' and status = 'active' and end_at <= now();
  -- نوبت «جایگزینی دائمی»: با پایان نوبت، قفل جایگاه به کانال نوبتی منتقل می‌شود
  with newly as (
    update featured_queue set status = 'done'
     where mode = 'replace' and status in ('waiting','active') and end_at <= now()
     returning slot, channel_id
  ),
  pick as (
    select distinct on (slot) slot, channel_id from newly order by slot, channel_id desc
  )
  insert into featured_locks (slot, channel_id, lock_type, unlock_at)
  select slot, channel_id, 'manual', null::timestamptz from pick
  on conflict (slot) do update set channel_id = excluded.channel_id,
    lock_type = 'manual', unlock_at = null, created_at = now();

  -- ۲) نرمال‌سازی امتیازها (با پیشوند جدول تا با متغیرهای خروجی تضاد نگیرد)
  select coalesce(max(ch.votes), 0) into max_votes from channels ch where ch.status = 'approved';
  select coalesce(max(greatest(ch.member_count - coalesce(ch.member_count_prev, ch.member_count), 0)), 0)
    into max_growth from channels ch where ch.status = 'approved';
  select coalesce(max(ch.views_avg), 0) into max_views from channels ch where ch.status = 'approved';
  select channel_ids into prev_ids
    from featured_picks
    where week <> to_char(now(), 'IYYY-"W"IW')
    order by picked_at desc
    limit 1;

  -- ۳) کانال‌های قفل‌شده و نوبتی از رتبه‌بندی آزاد کنار می‌روند
  with base as (
    select c.id,
      ( 0.30 * coalesce(nullif(c.votes, 0)::numeric / nullif(max_votes, 0), 0)
      + 0.30 * coalesce(greatest(c.member_count - coalesce(c.member_count_prev, c.member_count), 0)::numeric / nullif(max_growth, 0), 0)
      + 0.25 * coalesce(c.views_avg::numeric / nullif(max_views, 0), 0)
      + 0.15 * case when c.last_post_at is null then 0
                    when c.last_post_at > now() - interval '2 days'  then 1.0
                    when c.last_post_at > now() - interval '7 days'  then 0.6
                    when c.last_post_at > now() - interval '30 days' then 0.3
                    else 0 end
      ) * case when c.id = any(prev_ids) then 0.5 else 1 end as fscore
    from channels c
    where c.status = 'approved'
      and c.id not in (select channel_id from featured_locks
                        where lock_type = 'manual' or unlock_at > now())
      and c.id not in (select channel_id from featured_queue
                        where status in ('waiting','active'))
  )
  select array_agg(b.id order by b.fscore desc, b.id desc) into top5
  from (select b.id, b.fscore from base b order by b.fscore desc limit 5) b;

  if top5 is null then top5 := array[]::bigint[]; end if;

  -- ۴) چیدن جایگاه‌ها: قفل → نوبت فعال → الگوریتم
  final5 := array[]::bigint[];
  for v_slot in 1..5 loop
    select channel_id into v_lock_id from featured_locks
     where slot = v_slot and (lock_type = 'manual' or unlock_at > now()) limit 1;
    if v_lock_id is not null then
      final5 := array_append(final5, v_lock_id);
    else
      select channel_id into v_lock_id from featured_queue
       where slot = v_slot and status in ('waiting','active')
         and start_at <= now() and end_at > now()
       order by start_at limit 1;
      if v_lock_id is not null then
        final5 := array_append(final5, v_lock_id);
      elsif top5 is not null and array_length(top5, 1) >= v_slot then
        final5 := array_append(final5, top5[v_slot]);
      end if;
    end if;
  end loop;

  if final5 is null or array_length(final5, 1) = 0 then
    return;
  end if;

  insert into featured_picks (week, channel_ids)
  values (to_char(now(), 'IYYY-"W"IW'), final5)
  on conflict (week) do update set channel_ids = excluded.channel_ids, picked_at = now();

  return query
  select c.id, c.name, c.kind, c.category, c.link, c.description, c.avatar_char,
         c.member_count, c.votes::integer as votes, c.views_avg::numeric as views_avg, c.avatar_url, c.eitaa_verified
  from unnest(final5) with ordinality as u(cid, ord)
  join channels c on c.id = u.cid
  order by u.ord;
end $$;

grant execute on function public.featured_channels() to anon, authenticated;

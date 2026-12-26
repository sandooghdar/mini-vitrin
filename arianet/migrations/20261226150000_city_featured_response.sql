-- گام ۴/۵/۷ نقشهٔ راه: شهر کسب‌وکار، برترین‌های هفته (RPC امتیاز ترکیبی)، آمار پاسخ‌دهی

-- ۱) شهر برای کسب‌وکارها (فیلد استان/شهر — پایلوت اصفهان/کاشان)
alter table public.businesses add column if not exists city text;

-- ۲) برترین‌های این هفته: امتیاز ترکیبی
--    رأی ۳۰٪ + رشد عضو هفتگی ۳۰٪ + میانگین بازدید ۲۵٪ + تازگی پست ۱۵٪
--    کانالی که هفتهٔ قبل منتخب بود، امتیازش نصف می‌شود تا چرخش واقعی بیفتد.
create table if not exists public.featured_picks (
  week        text primary key,
  channel_ids bigint[] not null,
  picked_at   timestamptz not null default now()
);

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
begin
  select coalesce(max(votes), 0) into max_votes from channels where status = 'approved';
  select coalesce(max(greatest(member_count - coalesce(member_count_prev, member_count), 0)), 0)
    into max_growth from channels where status = 'approved';
  select coalesce(max(views_avg), 0) into max_views from channels where status = 'approved';
  -- انتخاب هفتهٔ قبل (نه هفتهٔ جاری) برای کاهش امتیاز
  select channel_ids into prev_ids
    from featured_picks
    where week <> to_char(now(), 'IYYY-"W"IW')
    order by picked_at desc
    limit 1;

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
  )
  select array_agg(b.id order by b.fscore desc, b.id desc) into top5
  from (select b.id, b.fscore from base b order by b.fscore desc limit 5) b;

  if top5 is null or array_length(top5, 1) = 0 then
    return;
  end if;

  insert into featured_picks (week, channel_ids)
  values (to_char(now(), 'IYYY-"W"IW'), top5)
  on conflict (week) do update set channel_ids = excluded.channel_ids, picked_at = now();

  return query
  select c.id, c.name, c.kind, c.category, c.link, c.description, c.avatar_char,
         c.member_count, c.votes, c.views_avg, c.avatar_url, c.eitaa_verified
  from unnest(top5) with ordinality as u(cid, ord)
  join channels c on c.id = u.cid
  order by u.ord;
end $$;

grant execute on function public.featured_channels() to anon;

-- ۳) نشان پاسخ‌دهی: تعداد پاسخ هر کانال به نیازها در ۱۴ روز گذشته
create or replace function public.channel_response_stats()
returns table (channel_id bigint, answers_14d bigint)
language sql security definer set search_path = public as $$
  select a.channel_id, count(*)::bigint
  from need_answers a
  where a.channel_id is not null
    and a.created_at > now() - interval '14 days'
  group by a.channel_id
$$;

grant execute on function public.channel_response_stats() to anon;

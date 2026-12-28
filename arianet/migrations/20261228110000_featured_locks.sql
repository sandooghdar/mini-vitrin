-- قفل و نوبت کانال‌های منتخب (برترین‌های این هفته)
-- قفل: دستی (تا آزادسازی) یا زمان‌دار (تا تاریخ/ساعت شمسی که کاربر انتخاب می‌کند)
-- نوبت: جایگزینی موقت یا دائمی یک جایگاه در بازهٔ زمانی مشخص، مثل نوبت تبلیغ‌ها
-- قوانین: کانال قفل‌شده با الگوریتم عوض نمی‌شود؛ فقط جایگاه‌های آزاد می‌چرخند.

create table if not exists public.featured_locks (
  slot       int primary key check (slot between 1 and 5),
  channel_id bigint not null,
  lock_type  text not null default 'manual' check (lock_type in ('manual','timed')),
  unlock_at  timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.featured_queue (
  id         bigint generated always as identity primary key,
  slot       int not null check (slot between 1 and 5),
  channel_id bigint not null,
  start_at   timestamptz not null,
  end_at     timestamptz not null,
  mode       text not null default 'temp' check (mode in ('temp','replace')),
  status     text not null default 'waiting' check (status in ('waiting','active','done','cancelled')),
  created_at timestamptz not null default now(),
  check (end_at > start_at)
);

alter table public.featured_locks enable row level security;
alter table public.featured_queue enable row level security;
-- خواندن عمومی (پنل ادمین داخل برنامک با کلید anon می‌خواند)؛ نوشتن فقط با RPC امن
create policy featured_locks_read on public.featured_locks for select using (true);
create policy featured_queue_read on public.featured_queue for select using (true);

-- ─── وارسی توکن ادمین (الگوی مشترک) ──────────────────────────────
create or replace function public.admin_is_admin(p_token text)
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
  return v_eitaa is not null and exists (select 1 from admin_users where eitaa_user_id = v_eitaa);
end $$;

-- ─── قفل‌گذاری یک جایگاه ─────────────────────────────────────────
create or replace function public.admin_lock_featured(p_slot int, p_channel_id bigint, p_token text, p_unlock_at timestamptz default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then return false; end if;
  if p_slot < 1 or p_slot > 5 then return false; end if;
  if not exists (select 1 from channels where id = p_channel_id and status = 'approved') then return false; end if;
  insert into featured_locks (slot, channel_id, lock_type, unlock_at)
  values (p_slot, p_channel_id, case when p_unlock_at is null then 'manual' else 'timed' end, p_unlock_at)
  on conflict (slot) do update set channel_id = excluded.channel_id,
    lock_type = excluded.lock_type, unlock_at = excluded.unlock_at, created_at = now();
  return true;
end $$;

-- ─── آزادسازی یک جایگاه ──────────────────────────────────────────
create or replace function public.admin_unlock_featured(p_slot int, p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then return false; end if;
  delete from featured_locks where slot = p_slot;
  return true;
end $$;

-- ─── ثبت نوبت برای یک جایگاه ─────────────────────────────────────
create or replace function public.admin_queue_featured(p_slot int, p_channel_id bigint, p_start_at timestamptz, p_end_at timestamptz, p_token text, p_mode text default 'temp')
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare v_id bigint;
begin
  if not admin_is_admin(p_token) then return -1; end if;
  if p_slot < 1 or p_slot > 5 or p_end_at <= p_start_at then return -1; end if;
  if p_mode not in ('temp','replace') then return -1; end if;
  if not exists (select 1 from channels where id = p_channel_id and status = 'approved') then return -1; end if;
  insert into featured_queue (slot, channel_id, start_at, end_at, mode)
  values (p_slot, p_channel_id, p_start_at, p_end_at, p_mode)
  returning id into v_id;
  return v_id;
end $$;

-- ─── لغو یک نوبت ─────────────────────────────────────────────────
create or replace function public.admin_queue_cancel(p_id bigint, p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then return false; end if;
  update featured_queue set status = 'cancelled' where id = p_id and status in ('waiting','active');
  return found;
end $$;

-- ─── گزارش کامل منتخب‌ها برای ادمین ──────────────────────────────
create or replace function public.admin_featured_overview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then return null; end if;
  return jsonb_build_object(
    'locks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', l.slot, 'channel_id', l.channel_id, 'channel_name', c.name,
        'lock_type', l.lock_type, 'unlock_at', l.unlock_at, 'created_at', l.created_at) order by l.slot)
      from featured_locks l join channels c on c.id = l.channel_id), '[]'::jsonb),
    'queue', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'slot', q.slot, 'channel_id', q.channel_id, 'channel_name', c.name,
        'start_at', q.start_at, 'end_at', q.end_at, 'mode', q.mode, 'status', q.status) order by q.start_at)
      from featured_queue q join channels c on c.id = q.channel_id
      where q.status in ('waiting','active')), '[]'::jsonb)
  );
end $$;

grant execute on function public.admin_is_admin(text) to anon, authenticated;
grant execute on function public.admin_lock_featured(int, bigint, text, timestamptz) to anon, authenticated;
grant execute on function public.admin_unlock_featured(int, text) to anon, authenticated;
grant execute on function public.admin_queue_featured(int, bigint, timestamptz, timestamptz, text, text) to anon, authenticated;
grant execute on function public.admin_queue_cancel(bigint, text) to anon, authenticated;
grant execute on function public.admin_featured_overview(text) to anon, authenticated;

-- ─── انتخاب برترین‌ها با احترام به قفل و نوبت ────────────────────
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
  v_q_id     bigint;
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

  -- ۲) نرمال‌سازی امتیازها (همان الگوریتم قبلی)
  select coalesce(max(votes), 0) into max_votes from channels where status = 'approved';
  select coalesce(max(greatest(member_count - coalesce(member_count_prev, member_count), 0)), 0)
    into max_growth from channels where status = 'approved';
  select coalesce(max(views_avg), 0) into max_views from channels where status = 'approved';
  select channel_ids into prev_ids
    from featured_picks
    where week <> to_char(now(), 'IYYY-"W"IW')
    order by picked_at desc
    limit 1;

  -- ۳) قفل‌های منقضی‌شده (زمان‌دار) دیگر معتبر نیستند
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
         c.member_count, c.votes, c.views_avg, c.avatar_url, c.eitaa_verified
  from unnest(final5) with ordinality as u(cid, ord)
  join channels c on c.id = u.cid
  order by u.ord;
end $$;

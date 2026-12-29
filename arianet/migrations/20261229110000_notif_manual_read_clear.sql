-- ۲۹ دی ۱۴۰۵ — زنگولهٔ اعلان‌ها: خوانده‌شدن فقط دستی + پاک‌کردن خوانده‌شده‌ها
-- پنهان‌سازی به‌جای حذف رکورد: اعلان‌های خوانده‌شده از فهرست کاربر خارج می‌شوند
-- ولی رکوردشان (همگانی و شخصی) در دیتابیس می‌ماند.

create table if not exists public.notification_hides (
  notification_id  bigint not null references public.notifications(id) on delete cascade,
  user_id          bigint not null references public.app_users(id) on delete cascade,
  hidden_at        timestamptz not null default now(),
  primary key (notification_id, user_id)
);

alter table public.notification_hides enable row level security;
create index if not exists notification_hides_user_idx on public.notification_hides (user_id);

-- ── my_notifications: همان امضای قبلی + فیلتر پنهان‌شده‌ها ──
create or replace function public.my_notifications(p_token text)
returns table (id bigint, title text, body text, kind text, created_at timestamptz, unread boolean)
language plpgsql
security definer
set search_path = public
as $$
declare v_user bigint;
begin
  select user_id into v_user
    from sessions
   where token = p_token and expires_at > now();
  if v_user is null then
    return;
  end if;
  return query
    select n.id, n.title, n.body, n.kind, n.created_at,
           not exists (
             select 1 from notification_reads r
              where r.notification_id = n.id and r.user_id = v_user
           ) as unread
      from notifications n
     where (n.user_id = v_user or n.user_id is null)
       and not exists (
             select 1 from notification_hides h
              where h.notification_id = n.id and h.user_id = v_user
           )
     order by n.created_at desc
     limit 50;
end $$;

-- ── پاک‌کردن خوانده‌شده‌ها: پنهان‌سازی همهٔ اعلان‌های خوانده‌شدهٔ کاربر ──
create or replace function public.notif_clear_read(p_token text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_user bigint; v_cnt int;
begin
  select user_id into v_user
    from sessions
   where token = p_token and expires_at > now();
  if v_user is null then
    return 0;
  end if;
  insert into notification_hides (notification_id, user_id)
  select n.id, v_user
    from notifications n
   where (n.user_id = v_user or n.user_id is null)
     and exists (
           select 1 from notification_reads r
            where r.notification_id = n.id and r.user_id = v_user
         )
     and not exists (
           select 1 from notification_hides h
            where h.notification_id = n.id and h.user_id = v_user
         )
  on conflict do nothing;
  get diagnostics v_cnt = row_count;
  return v_cnt;
end $$;

grant execute on function public.my_notifications(text) to anon;
grant execute on function public.notif_clear_read(text) to anon;

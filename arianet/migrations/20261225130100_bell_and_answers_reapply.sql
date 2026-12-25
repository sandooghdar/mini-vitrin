-- ویترین مینی — زنگولهٔ اعلان‌ها + پاسخ به نیاز (همه با REST، صفر invocation)
-- الگوی ویترینم: اعلان همگانی REST مستقیم؛ اعلان شخصی با RPC امن (توکن نشست)

-- ── ۱) تریگر: پاسخ تازه به نیاز → اعلان شخصی برای سازندهٔ نیاز ──
create or replace function public.notify_need_answered()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_creator bigint;
begin
  select creator_user_id into v_creator from needs where id = new.need_id;
  if v_creator is not null then
    insert into notifications (user_id, title, body, kind)
    select v_creator,
           'پاسخ تازه به نیاز شما',
           'نیاز «' || n.title || '» شما یک پاسخ تازه گرفت.',
           'need_answer'
      from needs n where n.id = new.need_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_need_answered on public.need_answers;
create trigger trg_need_answered
  after insert on public.need_answers
  for each row execute function public.notify_need_answered();

-- ── ۲) تریگر: تأیید نیاز (pending → open) → اعلان شخصی برای سازنده ──
create or replace function public.notify_need_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'open' and new.creator_user_id is not null then
    insert into notifications (user_id, title, body, kind)
    values (new.creator_user_id,
            'نیاز شما تأیید شد',
            'نیاز «' || new.title || '» در بازار نیاز منتشر شد.',
            'system');
  end if;
  return new;
end $$;

drop trigger if exists trg_need_approved on public.needs;
create trigger trg_need_approved
  after update of status on public.needs
  for each row execute function public.notify_need_approved();

-- ── ۳) RPC: اعلان‌های من (همگانی + شخصی) با توکن نشست — خواندن REST رایگان ──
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
     where n.user_id = v_user or n.user_id is null
     order by n.created_at desc
     limit 50;
end $$;

-- ── ۴) RPC: علامت‌گذاری خوانده‌شدن ──
create or replace function public.notif_mark_read(p_token text, p_ids bigint[])
returns void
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
  insert into notification_reads (notification_id, user_id)
  select unnest(p_ids), v_user
  on conflict do nothing;
end $$;

grant execute on function public.my_notifications(text) to anon;
grant execute on function public.notif_mark_read(text, bigint[]) to anon;

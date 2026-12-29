-- گزارش پست‌های روزانهٔ کانال @vitrinam (ارسال با GitHub Actions)
-- هدف: چرخش بدون تکرار — کانال/کسب‌وکاری که این چند روز معرفی شده دوباره انتخاب نشود.
-- خواندن برای همه (عمومی)، درج فقط از طریق تابع daily_post_pick.

create table if not exists public.post_log (
  id bigint generated always as identity primary key,
  slot text not null,            -- morning | needs | noon | business | stats | weekly | night
  kind text not null,            -- channel | business | needs | stats | weekly | invite
  ref_id bigint,                 -- شناسهٔ کانال یا کسب‌وکار معرفی‌شده
  day date not null default (now() at time zone 'Asia/Tehran')::date,
  posted_at timestamptz not null default now()
);

alter table public.post_log enable row level security;

drop policy if exists "post_log_public_read" on public.post_log;
create policy "post_log_public_read" on public.post_log
  for select using (true);

-- انتخاب چرخشی + ثبت هم‌زمان در گزارش (اتمیک): کانال یا کسب‌وکار تأییدشده‌ای که
-- در p_days روز گذشته معرفی نشده باشد. اگر همه تکراری بودند، کم‌معرفی‌ترین برمی‌گردد.
create or replace function public.daily_post_pick(p_kind text, p_slot text, p_days int default 6)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_days int := greatest(coalesce(p_days, 6), 0);
begin
  if p_kind not in ('channel', 'business') then
    raise exception 'kind نامعتبر: %', p_kind;
  end if;

  for v_days in reverse greatest(coalesce(p_days, 6), 0) .. 0 loop
    if p_kind = 'channel' then
      select c.* into v_row
      from channels c
      where c.status = 'approved'
        and not exists (
          select 1 from post_log l
          where l.kind = 'channel' and l.ref_id = c.id
            and l.posted_at > now() - make_interval(days => v_days)
        )
      order by c.member_count desc nulls last, random()
      limit 1;
    else
      select b.* into v_row
      from businesses b
      where b.status = 'approved'
        and not exists (
          select 1 from post_log l
          where l.kind = 'business' and l.ref_id = b.id
            and l.posted_at > now() - make_interval(days => v_days)
        )
      order by random()
      limit 1;
    end if;
    if v_row.id is not null then
      exit;
    end if;
  end loop;

  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;

  insert into post_log (slot, kind, ref_id) values (p_slot, p_kind, v_row.id);
  return to_jsonb(v_row);
end;
$$;

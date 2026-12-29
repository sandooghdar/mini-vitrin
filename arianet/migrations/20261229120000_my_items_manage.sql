-- ۲۹ دی ۱۴۰۵ — ماژول «آگهی‌های من»: حذف و ویرایش ماهانه با تأیید مدیر
-- حذف = نرم (status='deleted') تا رکورد و تاریخچه حفظ شود و در فهرست عمومی نیاید.
-- ویرایش = درخواست در edit_requests؛ فقط یک‌بار در ماه برای هر آگهی؛
--          پس از تأیید مدیر روی ردیف زنده اعمال می‌شود و به کاربر اعلان می‌رود.

create table if not exists public.edit_requests (
  id          bigint generated always as identity primary key,
  user_id     bigint not null references public.app_users(id) on delete cascade,
  kind        text not null,                 -- need | business | product
  target_id   bigint not null,               -- شناسهٔ ردیف زنده در needs/businesses/channels
  payload     jsonb not null default '{}',
  status      text not null default 'pending', -- pending | approved | rejected
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.edit_requests enable row level security;
create index if not exists edit_requests_target_idx on public.edit_requests (kind, target_id);
create index if not exists edit_requests_user_idx   on public.edit_requests (user_id);

-- ── ۱) آگهی‌های من: نیازها + ثبت‌های تأییدشده (کانال/گروه/کسب‌وکار/محصول) ──
create or replace function public.my_items(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user bigint;
  v_items jsonb := '[]'::jsonb;
  v_live bigint;
  v_live_status text;
  v_last timestamptz;
  v_desc text;
  r record;
begin
  select user_id into v_user from sessions
   where token = p_token and expires_at > now() limit 1;
  if v_user is null then return v_items; end if;

  -- نیازها (ویرایش‌پذیر)
  for r in
    select n.id, n.title, n.description, n.category, n.location, n.status, n.created_at,
           (select max(e.created_at) from edit_requests e
             where e.kind = 'need' and e.target_id = n.id) as le
      from needs n
     where n.creator_user_id = v_user
     order by n.id desc limit 50
  loop
    v_items := v_items || jsonb_build_object(
      'kind','need','id',r.id,'sub_id',null::bigint,'name',r.title,
      'category',r.category,'status',r.status,'editable',true,
      'description',r.description,'location',r.location,
      'created_at',r.created_at,'last_edit_at',r.le);
  end loop;

  -- ثبت‌های تأییدشده: کسب‌وکار در businesses، بقیه در channels
  for r in
    select s.id as sub_id, s.kind, s.name, s.category, s.link, s.city, s.contact, s.created_at
      from channel_submissions s
     where s.creator_user_id = v_user and s.status = 'approved'
     order by s.id desc limit 50
  loop
    if r.kind = 'business' then
      select b.id, b.status, b.text into v_live, v_live_status, v_desc
        from businesses b where b.link = r.link order by b.id limit 1;
      if v_live is not null then
        select max(e.created_at) into v_last from edit_requests e
         where e.kind = 'business' and e.target_id = v_live;
        v_items := v_items || jsonb_build_object(
          'kind','business','id',v_live,'sub_id',r.sub_id,'name',r.name,
          'category',r.category,'status',v_live_status,'editable',true,
          'text',v_desc,'city',r.city,'contact',r.contact,
          'created_at',r.created_at,'last_edit_at',v_last);
      end if;
    elsif r.kind in ('channel','group','product') then
      select c.id, c.status, c.description into v_live, v_live_status, v_desc
        from channels c where c.link = r.link and c.kind = r.kind order by c.id limit 1;
      if v_live is not null then
        select max(e.created_at) into v_last from edit_requests e
         where e.kind = 'product' and e.target_id = v_live;
        v_items := v_items || jsonb_build_object(
          'kind',r.kind,'id',v_live,'sub_id',r.sub_id,'name',r.name,
          'category',r.category,'status',v_live_status,
          'editable',(r.kind = 'product'),
          'description',v_desc,
          'created_at',r.created_at,'last_edit_at',v_last);
      end if;
    end if;
    v_live := null;
  end loop;

  return v_items;
end $$;

-- ── ۲) حذف آگهی خودی (نرم) ──
create or replace function public.my_item_delete(p_token text, p_kind text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_user bigint; v_link text;
begin
  select user_id into v_user from sessions
   where token = p_token and expires_at > now() limit 1;
  if v_user is null then
    return jsonb_build_object('ok',false,'reason','denied');
  end if;

  if p_kind = 'need' then
    update needs set status = 'deleted'
     where id = p_id and creator_user_id = v_user and status <> 'deleted';
    if not found then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_kind = 'business' then
    select b.link into v_link from businesses b
     where b.id = p_id and b.status <> 'deleted'
       and exists (select 1 from channel_submissions s
                    where s.creator_user_id = v_user and s.status = 'approved'
                      and s.kind = 'business' and s.link = b.link);
    if v_link is null then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
    update businesses set status = 'deleted' where id = p_id;
    update channel_submissions set status = 'deleted'
     where creator_user_id = v_user and kind = 'business' and link = v_link;
    return jsonb_build_object('ok',true);
  end if;

  if p_kind in ('channel','group','product') then
    select c.link into v_link from channels c
     where c.id = p_id and c.kind = p_kind and c.status <> 'deleted'
       and exists (select 1 from channel_submissions s
                    where s.creator_user_id = v_user and s.status = 'approved'
                      and s.kind = p_kind and s.link = c.link);
    if v_link is null then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
    update channels set status = 'deleted' where id = p_id;
    update channel_submissions set status = 'deleted'
     where creator_user_id = v_user and kind = p_kind and link = v_link;
    return jsonb_build_object('ok',true);
  end if;

  return jsonb_build_object('ok',false,'reason','badkind');
end $$;

-- ── ۳) درخواست ویرایش (فقط نیاز/کسب‌وکار/محصول؛ یک‌بار در ماه) ──
create or replace function public.my_item_edit(p_token text, p_kind text, p_id bigint, p_fields jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user bigint;
  v_last timestamptz;
  v_payload jsonb := '{}'::jsonb;
  v_cat text;
begin
  select user_id into v_user from sessions
   where token = p_token and expires_at > now() limit 1;
  if v_user is null then
    return jsonb_build_object('ok',false,'reason','denied');
  end if;

  if p_kind not in ('need','business','product') then
    return jsonb_build_object('ok',false,'reason','badkind');
  end if;

  -- مالکیت
  if p_kind = 'need' then
    if not exists (select 1 from needs where id = p_id and creator_user_id = v_user) then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
  elsif p_kind = 'business' then
    if not exists (
      select 1 from businesses b
       where b.id = p_id and b.status <> 'deleted'
         and exists (select 1 from channel_submissions s
                      where s.creator_user_id = v_user and s.status = 'approved'
                        and s.kind = 'business' and s.link = b.link)) then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
  else
    if not exists (
      select 1 from channels c
       where c.id = p_id and c.kind = 'product' and c.status <> 'deleted'
         and exists (select 1 from channel_submissions s
                      where s.creator_user_id = v_user and s.status = 'approved'
                        and s.kind = 'product' and s.link = c.link)) then
      return jsonb_build_object('ok',false,'reason','notfound');
    end if;
  end if;

  -- قانون یک‌بار در ماه
  select max(created_at) into v_last from edit_requests
   where kind = p_kind and target_id = p_id;
  if v_last is not null and v_last > now() - interval '29 days' then
    return jsonb_build_object('ok',false,'reason','monthly',
      'next_at', v_last + interval '30 days');
  end if;

  -- پالایش فیلدها (فقط فیلدهای مجاز هر نوع، با سقف طول)
  if p_fields ? 'category' and p_fields->>'category' in
     ('shopping','service','education','entertainment','news','local') then
    v_cat := p_fields->>'category';
  end if;

  if p_kind = 'need' then
    if p_fields ? 'title' and btrim(coalesce(p_fields->>'title','')) <> '' then
      v_payload := v_payload || jsonb_build_object('title', left(btrim(p_fields->>'title'), 120));
    end if;
    if p_fields ? 'description' then
      v_payload := v_payload || jsonb_build_object('description', left(btrim(coalesce(p_fields->>'description','')), 1000));
    end if;
    if p_fields ? 'location' then
      v_payload := v_payload || jsonb_build_object('location', left(btrim(coalesce(p_fields->>'location','')), 80));
    end if;
    if v_cat is not null then
      v_payload := v_payload || jsonb_build_object('category', v_cat);
    end if;
  elsif p_kind = 'business' then
    if p_fields ? 'name' and btrim(coalesce(p_fields->>'name','')) <> '' then
      v_payload := v_payload || jsonb_build_object('name', left(btrim(p_fields->>'name'), 80));
    end if;
    if p_fields ? 'text' then
      v_payload := v_payload || jsonb_build_object('text', left(btrim(coalesce(p_fields->>'text','')), 600));
    end if;
    if p_fields ? 'city' then
      v_payload := v_payload || jsonb_build_object('city', left(btrim(coalesce(p_fields->>'city','')), 40));
    end if;
    if p_fields ? 'contact' then
      v_payload := v_payload || jsonb_build_object('contact', left(btrim(coalesce(p_fields->>'contact','')), 80));
    end if;
    if v_cat is not null then
      v_payload := v_payload || jsonb_build_object('category', v_cat);
    end if;
  else -- product
    if p_fields ? 'name' and btrim(coalesce(p_fields->>'name','')) <> '' then
      v_payload := v_payload || jsonb_build_object('name', left(btrim(p_fields->>'name'), 80));
    end if;
    if p_fields ? 'description' then
      v_payload := v_payload || jsonb_build_object('description', left(btrim(coalesce(p_fields->>'description','')), 600));
    end if;
    if p_fields ? 'link' and p_fields->>'link' like '%eitaa.com/%' then
      v_payload := v_payload || jsonb_build_object('link', left(btrim(p_fields->>'link'), 200));
    end if;
    if v_cat is not null then
      v_payload := v_payload || jsonb_build_object('category', v_cat);
    end if;
  end if;

  if v_payload = '{}'::jsonb then
    return jsonb_build_object('ok',false,'reason','empty');
  end if;

  insert into edit_requests (user_id, kind, target_id, payload)
  values (v_user, p_kind, p_id, v_payload);

  return jsonb_build_object('ok',true);
end $$;

-- ── ۴) فهرست درخواست‌های ویرایش در انتظار (فقط مدیر) ──
create or replace function public.admin_edit_requests(p_token text)
returns jsonb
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
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'target_id', e.target_id,
      'payload', e.payload, 'created_at', e.created_at,
      'target_name', case e.kind
        when 'need'     then (select n.title from needs n where n.id = e.target_id)
        when 'business' then (select b.name  from businesses b where b.id = e.target_id)
        else (select c.name from channels c where c.id = e.target_id)
      end
    ) order by e.created_at desc)
    from edit_requests e where e.status = 'pending' limit 50
  ), '[]'::jsonb);
end $$;

-- ── ۵) تأیید/رد درخواست ویرایش (فقط مدیر) + اعلان به کاربر ──
create or replace function public.admin_review_edit(p_req_id bigint, p_approve boolean, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eitaa bigint;
  v_req public.edit_requests;
  v_name text;
begin
  select u.eitaa_user_id into v_eitaa
    from sessions s join app_users u on u.id = s.user_id
   where s.token = p_token and s.expires_at > now();
  if v_eitaa is null or not exists (
    select 1 from admin_users where eitaa_user_id = v_eitaa
  ) then
    return jsonb_build_object('ok',false,'reason','denied');
  end if;

  select * into v_req from edit_requests
   where id = p_req_id and status = 'pending';
  if not found then
    return jsonb_build_object('ok',false,'reason','notfound');
  end if;

  v_name := case v_req.kind
    when 'need'     then (select n.title from needs n where n.id = v_req.target_id)
    when 'business' then (select b.name  from businesses b where b.id = v_req.target_id)
    else (select c.name from channels c where c.id = v_req.target_id)
  end;

  if p_approve then
    if v_req.kind = 'need' then
      update needs set
        title       = coalesce(v_req.payload->>'title', title),
        description = coalesce(v_req.payload->>'description', description),
        category    = coalesce(v_req.payload->>'category', category),
        location    = coalesce(v_req.payload->>'location', location)
       where id = v_req.target_id;
    elsif v_req.kind = 'business' then
      update businesses set
        name     = coalesce(v_req.payload->>'name', name),
        text     = coalesce(v_req.payload->>'text', text),
        city     = coalesce(v_req.payload->>'city', city),
        contact  = coalesce(v_req.payload->>'contact', contact),
        category = coalesce(v_req.payload->>'category', category)
       where id = v_req.target_id;
    else
      update channels set
        name        = coalesce(v_req.payload->>'name', name),
        description = coalesce(v_req.payload->>'description', description),
        category    = coalesce(v_req.payload->>'category', category),
        link        = coalesce(v_req.payload->>'link', link)
       where id = v_req.target_id;
    end if;
    update edit_requests set status = 'approved', reviewed_at = now() where id = p_req_id;
    insert into notifications (user_id, title, body, kind)
    values (v_req.user_id, 'ویرایش شما تأیید شد',
            'ویرایش «' || coalesce(v_name,'آگهی') || '» اعمال شد.', 'system');
    return jsonb_build_object('ok',true,'result','applied');
  else
    update edit_requests set status = 'rejected', reviewed_at = now() where id = p_req_id;
    insert into notifications (user_id, title, body, kind)
    values (v_req.user_id, 'ویرایش شما رد شد',
            'ویرایش «' || coalesce(v_name,'آگهی') || '» توسط مدیر رد شد و بدون تغییر ماند.', 'system');
    return jsonb_build_object('ok',true,'result','rejected');
  end if;
end $$;

grant execute on function public.my_items(text) to anon;
grant execute on function public.my_item_delete(text, text, bigint) to anon;
grant execute on function public.my_item_edit(text, text, bigint, jsonb) to anon;
grant execute on function public.admin_edit_requests(text) to anon;
grant execute on function public.admin_review_edit(bigint, boolean, text) to anon;

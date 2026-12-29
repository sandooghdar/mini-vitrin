-- ۲۹ دی ۱۴۰۵ — قانون عمر آگهی: کسب‌وکار، محصول و نیاز بیشتر از ۳۰ روز نمی‌مانند
-- پس از ۳۰ روز status='expired' می‌شود (از برنامک و سایت محو می‌شود، رکورد می‌ماند)
-- و به مالک اعلان می‌رود. کانال و گروه مشمول انقضا نیستند.
-- فراخوانی روزانه: ورک‌فلو گیت‌هاب expire-ads.yml → RPC expire_old_ads

create or replace function public.expire_old_ads()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_biz int := 0;
  v_prod int := 0;
  v_need int := 0;
begin
  -- کسب‌وکارها: اعلان اول، بعد تغییر وضعیت
  insert into notifications (user_id, title, body, kind)
  select o.uid, 'آگهی شما منقضی شد',
         'آگهی «' || o.name || '» پس از ۳۰ روز از ویترین حذف شد؛ اگر درست است، دوباره ثبتش کن.',
         'system'
  from (
    select b.id, b.name,
           (select s.creator_user_id from channel_submissions s
             where s.status = 'approved' and s.kind = 'business' and s.link = b.link
             order by s.id desc limit 1) as uid
    from businesses b
    where b.status = 'approved' and b.created_at < now() - interval '30 days'
  ) o
  where o.uid is not null;

  with old as (
    select b.id from businesses b
    where b.status = 'approved' and b.created_at < now() - interval '30 days'
  )
  update businesses b set status = 'expired' from old where b.id = old.id;
  get diagnostics v_biz = row_count;

  -- محصولات (channels با kind='product')
  insert into notifications (user_id, title, body, kind)
  select o.uid, 'آگهی شما منقضی شد',
         'آگهی «' || o.name || '» پس از ۳۰ روز از ویترین حذف شد؛ اگر درست است، دوباره ثبتش کن.',
         'system'
  from (
    select c.id, c.name,
           (select s.creator_user_id from channel_submissions s
             where s.status = 'approved' and s.kind = 'product' and s.link = c.link
             order by s.id desc limit 1) as uid
    from channels c
    where c.kind = 'product' and c.status = 'approved'
      and c.created_at < now() - interval '30 days'
  ) o
  where o.uid is not null;

  with old as (
    select c.id from channels c
    where c.kind = 'product' and c.status = 'approved'
      and c.created_at < now() - interval '30 days'
  )
  update channels c set status = 'expired' from old where c.id = old.id;
  get diagnostics v_prod = row_count;

  -- نیازهای باز
  insert into notifications (user_id, title, body, kind)
  select n.creator_user_id, 'نیاز شما منقضی شد',
         'نیاز «' || n.title || '» پس از ۳۰ روز بسته شد؛ اگر هنوز لازم است، دوباره ثبتش کن.',
         'system'
  from needs n
  where n.status = 'open' and n.created_at < now() - interval '30 days'
    and n.creator_user_id is not null;

  with old as (
    select n.id from needs n
    where n.status = 'open' and n.created_at < now() - interval '30 days'
  )
  update needs n set status = 'expired' from old where n.id = old.id;
  get diagnostics v_need = row_count;

  return jsonb_build_object('businesses', v_biz, 'products', v_prod, 'needs', v_need);
end $$;

grant execute on function public.expire_old_ads() to anon;

-- my_items: تاریخ انقضا برای نمایش «X روز مانده» در برنامک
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
  v_created timestamptz;
  r record;
begin
  select user_id into v_user from sessions
   where token = p_token and expires_at > now() limit 1;
  if v_user is null then return v_items; end if;

  -- نیازها (ویرایش‌پذیر؛ عمر ۳۰ روزه)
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
      'created_at',r.created_at,'last_edit_at',r.le,
      'expires_at', r.created_at + interval '30 days');
  end loop;

  -- ثبت‌های تأییدشده: کسب‌وکار در businesses، بقیه در channels
  for r in
    select s.id as sub_id, s.kind, s.name, s.category, s.link, s.city, s.contact, s.created_at
      from channel_submissions s
     where s.creator_user_id = v_user and s.status = 'approved'
     order by s.id desc limit 50
  loop
    if r.kind = 'business' then
      select b.id, b.status, b.text, b.created_at into v_live, v_live_status, v_desc, v_created
        from businesses b where b.link = r.link order by b.id limit 1;
      if v_live is not null then
        select max(e.created_at) into v_last from edit_requests e
         where e.kind = 'business' and e.target_id = v_live;
        v_items := v_items || jsonb_build_object(
          'kind','business','id',v_live,'sub_id',r.sub_id,'name',r.name,
          'category',r.category,'status',v_live_status,'editable',true,
          'text',v_desc,'city',r.city,'contact',r.contact,
          'created_at',r.created_at,'last_edit_at',v_last,
          'expires_at', v_created + interval '30 days');
      end if;
    elsif r.kind in ('channel','group','product') then
      select c.id, c.status, c.description, c.created_at into v_live, v_live_status, v_desc, v_created
        from channels c where c.link = r.link and c.kind = r.kind order by c.id limit 1;
      if v_live is not null then
        select max(e.created_at) into v_last from edit_requests e
         where e.kind = 'product' and e.target_id = v_live;
        v_items := v_items || jsonb_build_object(
          'kind',r.kind,'id',v_live,'sub_id',r.sub_id,'name',r.name,
          'category',r.category,'status',v_live_status,
          'editable',(r.kind = 'product'),
          'description',v_desc,
          'created_at',r.created_at,'last_edit_at',v_last,
          'expires_at', case when r.kind = 'product' then v_created + interval '30 days' else null end);
      end if;
    end if;
    v_live := null;
  end loop;

  return v_items;
end $$;

grant execute on function public.my_items(text) to anon;

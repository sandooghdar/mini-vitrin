-- ─────────────────────────────────────────────────────────────────────────────
-- پنل /admin به الگوی RPC — صفر اینوکیشن تابع برای همهٔ عملیات
-- ورود پنل: اکشن rpcLogin تابع لبهٔ admin (۱ اینوکیشن در هر نشست) توکن ۷ روزهٔ
-- نشست می‌سازد برای کاربر سینتتیک eitaa_user_id = -1 (پنل وب) که در admin_users
-- است؛ از آن پس همهٔ عملیات با همین توکن و از راه RPC امن انجام می‌شود.
-- شکل پاسخ هر تابع همان چیزی است که admin.html از اکشن‌های تابع لبه می‌گرفت،
-- تا لایهٔ api پنل فقط نام‌ها و آرگومان‌ها را عوض کند.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── بارگذاری کامل پنل (جایگزین admin_load بدون توکن) ───
create or replace function public.admin_load_panel(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then
    raise exception 'نشست ادمین نامعتبر است';
  end if;
  return jsonb_build_object(
    'submissions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (select * from channel_submissions order by id desc limit 100) s),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
      from (select * from channels order by id desc limit 100) c),
    'needs', (select coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb)
      from (select * from needs order by id desc limit 100) n),
    'businesses', (select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
      from (select * from businesses order by id desc limit 100) b),
    'ads', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
      from (select * from ads order by id desc limit 50) a),
    'explore_ads', (select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb)
      from (select * from explore_ads order by id desc limit 60) e)
  );
end $$;

-- ─── تغییر وضعیت یک ثبت (تأیید/رد/بستن) با ساخت ردیف نهایی ───
create or replace function public.admin_set_submission_status(
  p_id bigint, p_status text, p_note text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_sub channel_submissions;
        v_created jsonb := null;
begin
  if not admin_is_admin(p_token) then
    raise exception 'نشست ادمین نامعتبر است';
  end if;
  if p_status not in ('approved', 'rejected', 'closed') then
    raise exception 'وضعیت نامعتبر است';
  end if;
  select * into v_sub from channel_submissions where id = p_id;
  if not found then raise exception 'ثبت پیدا نشد'; end if;

  update channel_submissions
     set status = p_status, review_note = p_note, reviewed_at = now()
   where id = p_id;

  if p_status = 'approved' then
    if v_sub.kind = 'business' then
      if not exists (select 1 from businesses where link = v_sub.link) then
        with r as (
          insert into businesses (name, text, icon, link, category, city, contact, photo, status)
          values (v_sub.name, coalesce(v_sub.description, ''), 'store', v_sub.link,
                  v_sub.category, v_sub.city, v_sub.contact, v_sub.photo, 'approved')
          returning to_jsonb(businesses.*) as row
        )
        select jsonb_build_object('table', 'businesses', 'row', row) into v_created from r;
      end if;
    else
      if not exists (select 1 from channels where link = v_sub.link) then
        with r as (
          insert into channels (name, kind, category, link, description, avatar_char, status)
          values (v_sub.name, coalesce(v_sub.kind, 'channel'), coalesce(v_sub.category, 'local'),
                  v_sub.link, v_sub.description, left(coalesce(v_sub.name, 'ک'), 1), 'approved')
          returning to_jsonb(channels.*) as row
        )
        select jsonb_build_object('table', 'channels', 'row', row) into v_created from r;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'submission', jsonb_build_object('id', p_id, 'status', p_status,
      'review_note', p_note, 'reviewed_at', now()),
    'created', v_created
  );
end $$;

-- ─── تأیید/رد/بستن گروهی ───
create or replace function public.admin_bulk_review(
  p_ids bigint[], p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_id bigint;
        v_created jsonb := '[]'::jsonb;
        v_one jsonb;
begin
  if not admin_is_admin(p_token) then
    raise exception 'نشست ادمین نامعتبر است';
  end if;
  if p_status not in ('approved', 'rejected', 'closed') then
    raise exception 'وضعیت نامعتبر است';
  end if;
  foreach v_id in array p_ids loop
    begin
      select * into v_one from admin_set_submission_status(v_id, p_status, null, p_token);
      if v_one ? 'created' and v_one->'created' is not null then
        v_created := v_created || jsonb_build_array(v_one->'created');
      end if;
    exception when others then
      null; -- یکی شکست خورد، بقیه ادامه می‌یابند (مثل تابع لبه)
    end;
  end loop;
  update channel_submissions
     set status = p_status, review_note = null, reviewed_at = now()
   where id = any(p_ids);
  return jsonb_build_object('ok', true, 'created', v_created);
end $$;

-- ─── وضعیت کانال / کسب‌وکار / نیاز ───
create or replace function public.admin_set_channel_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('approved', 'hidden') then raise exception 'وضعیت نامعتبر است'; end if;
  update channels set status = p_status where id = p_id;
  return jsonb_build_object('ok', true, 'row', jsonb_build_object('id', p_id, 'status', p_status));
end $$;

create or replace function public.admin_set_business_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('approved', 'hidden') then raise exception 'وضعیت نامعتبر است'; end if;
  update businesses set status = p_status where id = p_id;
  return jsonb_build_object('ok', true, 'row', jsonb_build_object('id', p_id, 'status', p_status));
end $$;

create or replace function public.admin_set_need_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('open', 'closed', 'rejected') then raise exception 'وضعیت نامعتبر است'; end if;
  update needs set status = p_status where id = p_id;
  return jsonb_build_object('ok', true, 'row', jsonb_build_object('id', p_id, 'status', p_status));
end $$;

-- ─── ویرایش یک ردیف (ستون‌های مجاز بسته‌اند) ───
create or replace function public.admin_edit_row(
  p_table text, p_id bigint, p_fields jsonb, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_allowed text[];
        v_sets  text := '';
        v_k     text;
        v_v     jsonb;
        v_dt    text;
        v_row   jsonb;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  v_allowed := case p_table
    when 'channels' then array['name','description']
    when 'needs' then array['title','description']
    when 'businesses' then array['name','text','city','contact','photo']
    when 'channel_submissions' then array['name','description']
    when 'ads' then array['title','contact','text']
    when 'explore_ads' then array['title','link','banner_url','avatar_url','target_views','end_at','slot']
    else null end;
  if v_allowed is null or p_id is null then raise exception 'پارامتر نامعتبر'; end if;
  if p_fields is null or p_fields = '{}'::jsonb then
    raise exception 'چیزی برای ویرایش نیست';
  end if;
  for v_k, v_v in select * from jsonb_each(p_fields) loop
    if not (v_k = any (v_allowed)) then raise exception 'ستون مجاز نیست: %', v_k; end if;
    select data_type into v_dt from information_schema.columns
     where table_schema = 'public' and table_name = p_table and column_name = v_k;
    if v_dt is null then raise exception 'ستون پیدا نشد: %', v_k; end if;
    v_sets := v_sets || format(', %I = %s::%s', v_k,
      coalesce(quote_literal(v_v #>> '{}'), 'null'), v_dt);
  end loop;
  execute format('update public.%I as t set %s where t.id = %s returning to_jsonb(t.*) as row',
    p_table, substr(v_sets, 3), p_id) into v_row;
  if v_row is null then raise exception 'ردیف پیدا نشد'; end if;
  return jsonb_build_object('ok', true, 'row', v_row);
end $$;

-- ─── حذف تکی و گروهی (جدول‌های مجاز بسته‌اند) ───
create or replace function public.admin_delete_row(
  p_table text, p_id bigint, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_table not in ('channels','needs','businesses','channel_submissions','ads','explore_ads')
     or p_id is null then
    raise exception 'پارامتر نامعتبر';
  end if;
  execute format('delete from public.%I where id = $1', p_table) using p_id;
  return jsonb_build_object('ok', true, 'id', p_id);
end $$;

create or replace function public.admin_bulk_delete(
  p_table text, p_ids bigint[], p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_table not in ('channels','needs','businesses','channel_submissions','ads','explore_ads')
     or p_ids is null or array_length(p_ids, 1) = 0 then
    raise exception 'پارامتر نامعتبر';
  end if;
  execute format('delete from public.%I where id = any($1)', p_table) using p_ids;
  return jsonb_build_object('ok', true, 'ids', to_jsonb(p_ids));
end $$;

-- ─── تبلیغات تکی: سفارش تازه و تغییر وضعیت ───
create or replace function public.admin_add_ad(
  p_title text, p_contact text, p_text text, p_price numeric, p_days int, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_row jsonb;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if coalesce(p_title, '') = '' then raise exception 'نام آگهی‌دهنده لازم است'; end if;
  insert into ads (title, contact, text, price, days, status)
  values (p_title, nullif(p_contact, ''), nullif(p_text, ''), p_price, p_days, 'pending')
  returning to_jsonb(ads.*) as row into v_row;
  return jsonb_build_object('ok', true, 'row', v_row);
end $$;

create or replace function public.admin_set_ad_status(
  p_id bigint, p_status text, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_prev jsonb := '[]'::jsonb;
        v_row  jsonb;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_status not in ('pending', 'active', 'done') then raise exception 'وضعیت نامعتبر است'; end if;
  if p_status = 'active' then
    update ads set status = 'done', ended_at = now() where status = 'active';
    v_prev := coalesce((select jsonb_agg(to_jsonb(a)) from ads a where status = 'done'
      and ended_at = (select max(ended_at) from ads where status = 'done')), '[]'::jsonb);
  end if;
  update ads set status = p_status where id = p_id;
  select to_jsonb(ads.*) into v_row from ads where id = p_id;
  return jsonb_build_object('ok', true, 'row', v_row, 'prev', v_prev);
end $$;

-- ─── جایگاه ویژهٔ اکسپلور: ثبت تازه (با پرکردن خودکار نام/لوگو از کانال) ───
create or replace function public.admin_add_explore_ad(
  p_slot int, p_title text, p_link text, p_avatar_url text, p_banner_url text,
  p_target_views bigint, p_end_at timestamptz, p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_link text;
        v_title text := coalesce(trim(p_title), '');
        v_av text := p_avatar_url;
        v_slug text;
        v_row jsonb;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  if p_slot not in (1, 2, 3) then raise exception 'جایگاه باید ۱ تا ۳ باشد'; end if;
  v_link := coalesce(trim(p_link), '');
  if v_link <> '' and v_link !~* '^https?://' then v_link := 'https://' || v_link; end if;
  if v_link !~* '^https?://' then raise exception 'لینک ایتا لازم است (مثل eitaa.com/name)'; end if;
  v_slug := regexp_replace(rtrim(v_link, '/'), '^.*/', '');
  if v_slug <> '' then
    select c.name, c.avatar_url into v_title, v_av
      from channels c where c.link ilike '%' || '/' || v_slug || '%'
      order by c.id desc limit 1;
    if coalesce(v_title, '') = '' then v_title := coalesce(trim(p_title), ''); end if;
  end if;
  if coalesce(v_title, '') = '' then
    raise exception 'عنوان لازم است (یا لینک یک کانال ثبت‌شده بدهید تا خودکار پر شود)';
  end if;
  insert into explore_ads (slot, title, link, avatar_url, banner_url, target_views, end_at, status)
  values (p_slot, v_title, v_link, nullif(v_av, ''), nullif(p_banner_url, ''),
          p_target_views, p_end_at, 'queued')
  returning to_jsonb(explore_ads.*) as row into v_row;
  return jsonb_build_object('ok', true, 'row', v_row);
end $$;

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
         report = case when p_status = 'done'
            then jsonb_build_object('reason', 'manual', 'ended_at', now())
            else report end
   where id = p_id;
  select to_jsonb(explore_ads.*) into v_row from explore_ads where id = p_id;
  return jsonb_build_object('ok', true, 'row', v_row);
end $$;

-- ─── ترمیم ردیف‌های جاافتادهٔ کسب‌وکار ───
create or replace function public.admin_sync_business_rows(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_sub record;
        v_created int := 0;
begin
  if not admin_is_admin(p_token) then raise exception 'نشست ادمین نامعتبر است'; end if;
  for v_sub in
    select * from channel_submissions
     where kind = 'business' and status = 'approved' and coalesce(link, '') <> ''
     order by id desc limit 100
  loop
    if not exists (select 1 from businesses where link = v_sub.link) then
      insert into businesses (name, text, icon, link, category, city, contact, photo, status)
      values (v_sub.name, coalesce(v_sub.description, ''), 'store', v_sub.link,
              v_sub.category, v_sub.city, v_sub.contact, v_sub.photo, 'approved');
      v_created := v_created + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'created', v_created);
end $$;

-- ─── نمای کامل منتخب‌ها: اضافه شدن picks به نسخهٔ قبلی ───
create or replace function public.admin_featured_overview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not admin_is_admin(p_token) then return null; end if;
  return jsonb_build_object(
    'picks', coalesce((select jsonb_agg(to_jsonb(p)) from featured_channels() p), '[]'::jsonb),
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

grant execute on function
  public.admin_load_panel(text),
  public.admin_set_submission_status(bigint, text, text, text),
  public.admin_bulk_review(bigint[], text, text),
  public.admin_set_channel_status(bigint, text, text),
  public.admin_set_business_status(bigint, text, text),
  public.admin_set_need_status(bigint, text, text),
  public.admin_edit_row(text, bigint, jsonb, text),
  public.admin_delete_row(text, bigint, text),
  public.admin_bulk_delete(text, bigint[], text),
  public.admin_add_ad(text, text, text, numeric, int, text),
  public.admin_set_ad_status(bigint, text, text),
  public.admin_add_explore_ad(int, text, text, text, text, bigint, timestamptz, text),
  public.admin_set_explore_ad_status(bigint, text, text),
  public.admin_sync_business_rows(text),
  public.admin_featured_overview(text)
to anon, authenticated;

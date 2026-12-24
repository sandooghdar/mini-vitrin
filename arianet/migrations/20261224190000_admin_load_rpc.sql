-- کاهش مصرف: «بارگذاری پنل» قبلاً ۵ فراخوانی REST جدا (submissions/channels/
-- needs/businesses/ads) درون تابع admin می‌ساخت؛ حالا همه در یک فراخوانی RPC
-- برمی‌گردند. سرویس‌رول آریانت RLS را دور می‌زند، پس تابع ساده کافی است.
create or replace function public.admin_load() returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'submissions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (select * from public.channel_submissions order by id desc limit 100) s),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
      from (select * from public.channels order by id desc limit 100) c),
    'needs', (select coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb)
      from (select * from public.needs order by id desc limit 100) n),
    'businesses', (select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
      from (select * from public.businesses order by id desc limit 100) b),
    'ads', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
      from (select * from public.ads order by id desc limit 50) a)
  );
$$;

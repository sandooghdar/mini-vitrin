-- ترمیم: ثبت‌های کسب‌وکاریِ تأییدشده که به دلیل باگ ۵۰۰ نسخهٔ ۷ ردیف
-- businesses نگرفتند (تأیید ذخیره شده بود ولی گام بعدی شکست خورده بود).
insert into public.businesses (name, text, icon, link, category, status)
select s.name, coalesce(s.description, ''), 'store', s.link, coalesce(s.category, 'local'), 'approved'
from public.channel_submissions s
where s.kind = 'business' and s.status = 'approved'
  and not exists (select 1 from public.businesses b where b.link = s.link);

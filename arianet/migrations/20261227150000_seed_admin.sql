-- ثبت مدیر اصلی مینی‌ویترین (مالک @vitrinam و دیوار مشکات) در فهرست مدیرها
insert into public.admin_users (eitaa_user_id) values (2638921) on conflict (eitaa_user_id) do nothing;

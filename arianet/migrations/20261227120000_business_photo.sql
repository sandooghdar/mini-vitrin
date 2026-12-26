-- عکس کسب‌وکار: ستون در جدول ثبت‌ها (درس خطای ۴۰۰: هر فیلد فرم باید در جدول ثبت‌ها هم باشد) و جدول کسب‌وکارها
alter table public.channel_submissions add column if not exists photo text;
alter table public.businesses add column if not exists photo text;

-- باکت عمومی عکس کسب‌وکارها (محدود به تصویر و ۲ مگابایت)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('biz-photos', 'biz-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- سیاست‌ها: خواندن عمومی؛ نوشتن فقط تصویر در همین باکت
drop policy if exists "biz_photos_read" on storage.objects;
create policy "biz_photos_read" on storage.objects for select using (bucket_id = 'biz-photos');
drop policy if exists "biz_photos_write" on storage.objects;
create policy "biz_photos_write" on storage.objects for insert to anon, authenticated with check (bucket_id = 'biz-photos');

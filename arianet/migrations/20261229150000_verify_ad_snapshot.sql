-- ۲۹ دی ۱۴۰۵ — ضدتقلب کد تأیید مالکیت
-- عکسِ تبلیغِ لحظهٔ تولید کد در رکورد ثبت ذخیره می‌شود تا نبض، متن کامل
-- (نام + کد + تبلیغ) را در کانال جست‌وجو کند و قرار دادن فقط کد تأیید نشود.
-- قواعد پروژه: idempotent + notify pgrst در انتها

alter table channel_submissions add column if not exists ad_snapshot text;

notify pgrst, 'reload schema';

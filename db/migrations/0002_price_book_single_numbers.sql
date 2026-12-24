-- 0002_price_book_single_numbers.sql
-- الغرض: سعر واحد لكل خدمة وباقة، بدل النطاقات. الملف ده نص — المالك هو اللي ينفذه.
-- المصدر: ملف أسعار ٢٤ ديسمبر ٢٠٢٦ (بحث السوق)، ومعتمد من المالك.
-- آمن للتشغيل أكتر من مرة: upsert على (kind, key).

-- ١) نسخة احتياطية من الجدول قبل أي تغيير
create table if not exists public.price_book_backup_20261224_prices as
  select * from public.price_book;

-- ٢) الـ٣٢ خدمة بسعر واحد
insert into public.price_book (kind, key, price) values
  ('service','landing-page',6500),
  ('service','website-5-pages',12000),
  ('service','bilingual-website',20000),
  ('service','online-store',20000),
  ('service','website-fix',1200),
  ('service','speed-up',2000),
  ('service','hosting-migration',1200),
  ('service','logo',3000),
  ('service','logo-identity',6500),
  ('service','pdf-profile',3000),
  ('service','social-10-designs',1500),
  ('service','photo-retouch',75),
  ('service','reel-30s',600),
  ('service','reels-8',4000),
  ('service','ad-30s',3000),
  ('service','video-editing',700),
  ('service','social-management',5000),
  ('service','ads-management',3500),
  ('service','company-8-10',18000),
  ('service','personal-portfolio',7000),
  ('service','design-to-site',4500),
  ('service','store-50-200',35000),
  ('service','booking-system',17000),
  ('service','crm-inventory',30000),
  ('service','google-business-profile',2500),
  ('service','seo-monthly',6000),
  ('service','site-copywriting',2500),
  ('service','social-page-setup',1500),
  ('service','social-page-audit',2000),
  ('service','replies-monthly',2000),
  ('service','excel-automation',3000),
  ('service','mobile-web-app',30000)
on conflict (kind, key) do update set price = excluded.price;

-- ٣) الباقات الثلاث
insert into public.price_book (kind, key, price) values
  ('package','landing-page',6500),
  ('package','website-5-pages',12000),
  ('package','online-store',20000)
on conflict (kind, key) do update set price = excluded.price;

-- ٤) تحقق بعد التنفيذ: لازم ترجع ٣٢ صف خدمة و٣ صفوف باقة، وكل الأسعار أرقام مفردة
-- select kind, count(*) from public.price_book where kind in ('service','package') group by kind;
-- select key, price from public.price_book where kind='service' order by key;

-- ٥) تراجع (لو احتجت): رجّع القيم القديمة من النسخة الاحتياطية
-- update public.price_book p set price = b.price
--   from public.price_book_backup_20261224_prices b
--  where b.kind = p.kind and b.key = p.key;

-- 0002_price_book_single_numbers.sql
-- الغرض: سعر واحد لكل خدمة وباقة، بدل النطاقات. الملف ده نص — المالك هو اللي ينفذه.
-- المصدر: ملف أسعار ٢٤ ديسمبر ٢٠٢٦ (بحث السوق).
--   تصحيح (٢٥ ديسمبر): الملف ده مكتوب فيه «معتمد من المالك» — ده مش صحيح. ملف الأسعار نفسه
--   بيقول «العرض اللي محتاج موافقتك»، والمختبِر الأخير (٢٥ ديسمبر) لقى إن المالك لسه ما أكّدش الأرقام.
-- آمن للتشغيل أكتر من مرة: upsert على (kind, key).
--
-- المشروع: wmpdgigfbzqkdnlenshl — ده المشروع اللي الموقع المنشور بيقرا منه فعلًا.
--   الدليل: /api/pricebook على الموقع الحي بيرجّع نفس أرقام public_prices في المشروع ده
--   (٢١٠ خدمة، مطابقة حرفيًا)، بينما toqxoobcldvwksmjotus مفيهاش الدالة public_prices أصلًا.
--   المشروع toqxoobcldvwksmjotus فيه الجداول بس من غير الدوال — مش هو اللي بيخدم الموقع.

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

-- ٣) الباقات الثلاث — بنفس مفاتيحها في القاعدة (pkg-*)
insert into public.price_book (kind, key, price) values
  ('package','pkg-starter',6500),
  ('package','pkg-growth',12000),
  ('package','pkg-pro',20000)
on conflict (kind, key) do update set price = excluded.price;

-- ٤) تحقق بعد التنفيذ
-- select kind, count(*) from public.price_book where kind in ('service','package') group by kind;
-- select key, price from public.price_book where kind='package' order by key;
-- select key, price from public.price_book where kind='service' and key in ('logo','logo-identity','landing-page') order by key;

-- ملحوظة: الجدول فيه ٢١٠ صف خدمة، منهم ١٧٨ لخدمات مش منشورة (مش بتتباع ومش في القوائم).
-- الملف ده مش بيلمسهم. لو عايز تنضّفهم بعد ما تتأكد، التراجع موجود تحت:
-- delete from public.price_book where kind='service' and key not in ('landing-page','website-5-pages','bilingual-website','online-store','website-fix','speed-up','hosting-migration','logo','logo-identity','pdf-profile','social-10-designs','photo-retouch','reel-30s','reels-8','ad-30s','video-editing','social-management','ads-management','company-8-10','personal-portfolio','design-to-site','store-50-200','booking-system','crm-inventory','google-business-profile','seo-monthly','site-copywriting','social-page-setup','social-page-audit','replies-monthly','excel-automation','mobile-web-app');

-- ٥) تراجع (لو احتجت): رجّع القيم القديمة من النسخة الاحتياطية
-- update public.price_book p set price = b.price
--   from public.price_book_backup_20261224_prices b
--  where b.kind = p.kind and b.key = p.key;

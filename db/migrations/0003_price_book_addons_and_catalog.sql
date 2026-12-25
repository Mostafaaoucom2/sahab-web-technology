-- 0003_price_book_addons_and_catalog.sql
-- الغرض: سعر واحد لكل إضافة (٢٢٩) ولكل بند كتالوج (١١٣) في price_book — بدل النطاقات.
-- الملف ده نص: المالك هو اللي ينفذه. مش بيتنفذ على الإنتاج من الوكيل.
-- آمن للتشغيل أكتر من مرة: upsert على (kind, key).
--
-- المصدر: «اسعار-سحاب-كل-الخدمات.md» — ٢٤ ديسمبر ٢٠٢٦ (بحث سوق + تقدير).
--   ملف الأسعار نفسه بيقول إنه «العرض اللي محتاج موافقتك»: الأرقام دي مقترحة،
--   ومحصلتش على تأكيد المالك. ٩٥ بند من الـ١١٣ الجداد تقدير، مش سعر سوق منشور.
--   0002 شغّل الـ٣٢ خدمة والـ٣ باقات بس. الملف ده بيكمّل الباقي.
--   أسعار الـ٣٢ خدمة هنا مطابقة حرفيًا لـ0002 (اتأكدت بالسكربت) — مش بتتغير.
--
-- المشروع: wmpdgigfbzqkdnlenshl — المشروع اللي الموقع المنشور بيقرا منه فعلًا
--   (public_prices بيرجّع نفس أرقام /api/pricebook على sahab-design-d.pages.dev).
--   ملاحظة: في ٢٤ ديسمبر المالك قال إن «الإنتاج toqxoobcldvwksmjotus والمعاينة wmpdg».
--   ده بيتعارض مع اللي الموقع بيعمله فعلًا. لو المشروع اتغيّر، غيّر الهدف قبل التشغيل —
--   الملف نفسه مش بيفترض مشروع جوه الكود، بيشتغل على القاعدة اللي بتشغّله فيها.
--
-- تحذير محتوى (اقرأه قبل التشغيل): أسماء الإضافات اللي اتسعرت جاية من data/addons.json،
--   والموقع بيعرض أسماء تانية من assets/js/addons.js مربوطة بالترتيب مش بالمعرّف.
--   في ٣ خدمات القايمتين مختلفين في النوع (photo-retouch، google-business-profile،
--   excel-automation): مثلاً excel-automation-7 اتسعّر ٨٠٠٠ جنيه (اسمه في addons.json
--   «تطبيق موبايل (PWA)») بينما الموقع بيعرض عليه «تصدير PDF تلقائي». راجع القايمة قبل النشر.

--
-- أكبر ١٠ فروق في الإضافات (القديم ← الجديد) — للمراجعة السريعة قبل التشغيل:
--   excel-automation-7: 800 ← 8000
--   crm-inventory-7: 6000 ← 12000
--   booking-system-7: 3250 ← 8000
--   store-50-200-7: 10000 ← 14000
--   crm-inventory-2: 5000 ← 9000
--   booking-system-2: 2750 ← 5800
--   crm-inventory-3: 4500 ← 7500
--   booking-system-3: 2500 ← 5100
--   booking-system-8: 2500 ← 5100
--   crm-inventory-1: 3000 ← 5000
-- إجمالي اللي بيتغير: ٢٠٧ إضافة من ٢٢٩ (١٨٨ زيادة، ١٩ نقص)، و١١٣ بند كتالوج من سعر فاضي لسعر.

begin;

-- ١) نسخة احتياطية إلزامية قبل أي تغيير
create table if not exists public.price_book_backup_20261225 as
  select * from public.price_book;

-- تحقق: لازم يساوي عدد صفوف price_book
-- select (select count(*) from public.price_book_backup_20261225) as backup,
--        (select count(*) from public.price_book) as current;

-- ٢) الإضافات: ٢٢٩ إضافة، مفاتيحها زي ما هي في القاعدة (kind='addon')
-- landing-page (8)
insert into public.price_book (kind, key, price) values
  ('addon','landing-page-1',1200),
  ('addon','landing-page-2',1400),
  ('addon','landing-page-3',1900),
  ('addon','landing-page-4',2000),
  ('addon','landing-page-5',1800),
  ('addon','landing-page-6',1300),
  ('addon','landing-page-7',1700),
  ('addon','landing-page-8',900)
on conflict (kind, key) do update set price = excluded.price;

-- website-5-pages (8)
insert into public.price_book (kind, key, price) values
  ('addon','website-5-pages-1',2200),
  ('addon','website-5-pages-2',2500),
  ('addon','website-5-pages-3',3500),
  ('addon','website-5-pages-4',3600),
  ('addon','website-5-pages-5',3000),
  ('addon','website-5-pages-6',2400),
  ('addon','website-5-pages-7',3100),
  ('addon','website-5-pages-8',1700)
on conflict (kind, key) do update set price = excluded.price;

-- bilingual-website (8)
insert into public.price_book (kind, key, price) values
  ('addon','bilingual-website-1',2500),
  ('addon','bilingual-website-2',3000),
  ('addon','bilingual-website-3',5000),
  ('addon','bilingual-website-4',6000),
  ('addon','bilingual-website-5',3000),
  ('addon','bilingual-website-6',3000),
  ('addon','bilingual-website-7',4000),
  ('addon','bilingual-website-8',2000)
on conflict (kind, key) do update set price = excluded.price;

-- online-store (8)
insert into public.price_book (kind, key, price) values
  ('addon','online-store-1',3800),
  ('addon','online-store-2',6800),
  ('addon','online-store-3',6000),
  ('addon','online-store-4',2400),
  ('addon','online-store-5',2200),
  ('addon','online-store-6',3000),
  ('addon','online-store-7',8000),
  ('addon','online-store-8',6000)
on conflict (kind, key) do update set price = excluded.price;

-- website-fix (6)
insert into public.price_book (kind, key, price) values
  ('addon','website-fix-1',900),
  ('addon','website-fix-2',1200),
  ('addon','website-fix-3',1200),
  ('addon','website-fix-4',1200),
  ('addon','website-fix-5',800),
  ('addon','website-fix-6',1200)
on conflict (kind, key) do update set price = excluded.price;

-- speed-up (6)
insert into public.price_book (kind, key, price) values
  ('addon','speed-up-1',900),
  ('addon','speed-up-2',1200),
  ('addon','speed-up-3',1200),
  ('addon','speed-up-4',1200),
  ('addon','speed-up-5',800),
  ('addon','speed-up-6',1200)
on conflict (kind, key) do update set price = excluded.price;

-- hosting-migration (6)
insert into public.price_book (kind, key, price) values
  ('addon','hosting-migration-1',900),
  ('addon','hosting-migration-2',1200),
  ('addon','hosting-migration-3',1200),
  ('addon','hosting-migration-4',1200),
  ('addon','hosting-migration-5',800),
  ('addon','hosting-migration-6',1200)
on conflict (kind, key) do update set price = excluded.price;

-- logo (6)
insert into public.price_book (kind, key, price) values
  ('addon','logo-1',800),
  ('addon','logo-2',1000),
  ('addon','logo-3',900),
  ('addon','logo-4',1500),
  ('addon','logo-5',500),
  ('addon','logo-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- logo-identity (6)
insert into public.price_book (kind, key, price) values
  ('addon','logo-identity-1',800),
  ('addon','logo-identity-2',1000),
  ('addon','logo-identity-3',900),
  ('addon','logo-identity-4',1500),
  ('addon','logo-identity-5',500),
  ('addon','logo-identity-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- pdf-profile (6)
insert into public.price_book (kind, key, price) values
  ('addon','pdf-profile-1',800),
  ('addon','pdf-profile-2',1000),
  ('addon','pdf-profile-3',900),
  ('addon','pdf-profile-4',1500),
  ('addon','pdf-profile-5',500),
  ('addon','pdf-profile-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- social-10-designs (6)
insert into public.price_book (kind, key, price) values
  ('addon','social-10-designs-1',800),
  ('addon','social-10-designs-2',1000),
  ('addon','social-10-designs-3',900),
  ('addon','social-10-designs-4',1500),
  ('addon','social-10-designs-5',500),
  ('addon','social-10-designs-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- photo-retouch (6)
insert into public.price_book (kind, key, price) values
  ('addon','photo-retouch-1',800),
  ('addon','photo-retouch-2',1000),
  ('addon','photo-retouch-3',900),
  ('addon','photo-retouch-4',1500),
  ('addon','photo-retouch-5',500),
  ('addon','photo-retouch-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- reel-30s (7)
insert into public.price_book (kind, key, price) values
  ('addon','reel-30s-1',200),
  ('addon','reel-30s-2',150),
  ('addon','reel-30s-3',200),
  ('addon','reel-30s-4',500),
  ('addon','reel-30s-5',150),
  ('addon','reel-30s-6',100),
  ('addon','reel-30s-7',150)
on conflict (kind, key) do update set price = excluded.price;

-- reels-8 (7)
insert into public.price_book (kind, key, price) values
  ('addon','reels-8-1',1200),
  ('addon','reels-8-2',800),
  ('addon','reels-8-3',900),
  ('addon','reels-8-4',1700),
  ('addon','reels-8-5',450),
  ('addon','reels-8-6',500),
  ('addon','reels-8-7',400)
on conflict (kind, key) do update set price = excluded.price;

-- ad-30s (7)
insert into public.price_book (kind, key, price) values
  ('addon','ad-30s-1',900),
  ('addon','ad-30s-2',600),
  ('addon','ad-30s-3',650),
  ('addon','ad-30s-4',1300),
  ('addon','ad-30s-5',350),
  ('addon','ad-30s-6',400),
  ('addon','ad-30s-7',300)
on conflict (kind, key) do update set price = excluded.price;

-- video-editing (7)
insert into public.price_book (kind, key, price) values
  ('addon','video-editing-1',200),
  ('addon','video-editing-2',150),
  ('addon','video-editing-3',200),
  ('addon','video-editing-4',500),
  ('addon','video-editing-5',150),
  ('addon','video-editing-6',100),
  ('addon','video-editing-7',150)
on conflict (kind, key) do update set price = excluded.price;

-- social-management (7)
insert into public.price_book (kind, key, price) values
  ('addon','social-management-1',1200),
  ('addon','social-management-2',800),
  ('addon','social-management-3',1000),
  ('addon','social-management-4',1800),
  ('addon','social-management-5',500),
  ('addon','social-management-6',600),
  ('addon','social-management-7',400)
on conflict (kind, key) do update set price = excluded.price;

-- ads-management (7)
insert into public.price_book (kind, key, price) values
  ('addon','ads-management-1',1000),
  ('addon','ads-management-2',700),
  ('addon','ads-management-3',750),
  ('addon','ads-management-4',1500),
  ('addon','ads-management-5',400),
  ('addon','ads-management-6',450),
  ('addon','ads-management-7',350)
on conflict (kind, key) do update set price = excluded.price;

-- company-8-10 (8)
insert into public.price_book (kind, key, price) values
  ('addon','company-8-10-1',2500),
  ('addon','company-8-10-2',3000),
  ('addon','company-8-10-3',5000),
  ('addon','company-8-10-4',5400),
  ('addon','company-8-10-5',3000),
  ('addon','company-8-10-6',3000),
  ('addon','company-8-10-7',4000),
  ('addon','company-8-10-8',2000)
on conflict (kind, key) do update set price = excluded.price;

-- personal-portfolio (8)
insert into public.price_book (kind, key, price) values
  ('addon','personal-portfolio-1',1300),
  ('addon','personal-portfolio-2',1500),
  ('addon','personal-portfolio-3',2000),
  ('addon','personal-portfolio-4',2100),
  ('addon','personal-portfolio-5',1900),
  ('addon','personal-portfolio-6',1400),
  ('addon','personal-portfolio-7',1800),
  ('addon','personal-portfolio-8',1000)
on conflict (kind, key) do update set price = excluded.price;

-- design-to-site (8)
insert into public.price_book (kind, key, price) values
  ('addon','design-to-site-1',800),
  ('addon','design-to-site-2',1000),
  ('addon','design-to-site-3',1500),
  ('addon','design-to-site-4',1500),
  ('addon','design-to-site-5',1200),
  ('addon','design-to-site-6',900),
  ('addon','design-to-site-7',1200),
  ('addon','design-to-site-8',650)
on conflict (kind, key) do update set price = excluded.price;

-- store-50-200 (8)
insert into public.price_book (kind, key, price) values
  ('addon','store-50-200-1',5000),
  ('addon','store-50-200-2',9000),
  ('addon','store-50-200-3',7500),
  ('addon','store-50-200-4',3000),
  ('addon','store-50-200-5',2500),
  ('addon','store-50-200-6',3000),
  ('addon','store-50-200-7',14000),
  ('addon','store-50-200-8',6000)
on conflict (kind, key) do update set price = excluded.price;

-- booking-system (8)
insert into public.price_book (kind, key, price) values
  ('addon','booking-system-1',3200),
  ('addon','booking-system-2',5800),
  ('addon','booking-system-3',5100),
  ('addon','booking-system-4',2000),
  ('addon','booking-system-5',1900),
  ('addon','booking-system-6',2600),
  ('addon','booking-system-7',8000),
  ('addon','booking-system-8',5100)
on conflict (kind, key) do update set price = excluded.price;

-- crm-inventory (8)
insert into public.price_book (kind, key, price) values
  ('addon','crm-inventory-1',5000),
  ('addon','crm-inventory-2',9000),
  ('addon','crm-inventory-3',7500),
  ('addon','crm-inventory-4',3000),
  ('addon','crm-inventory-5',2500),
  ('addon','crm-inventory-6',3000),
  ('addon','crm-inventory-7',12000),
  ('addon','crm-inventory-8',6000)
on conflict (kind, key) do update set price = excluded.price;

-- google-business-profile (6)
insert into public.price_book (kind, key, price) values
  ('addon','google-business-profile-1',800),
  ('addon','google-business-profile-2',1000),
  ('addon','google-business-profile-3',900),
  ('addon','google-business-profile-4',1500),
  ('addon','google-business-profile-5',500),
  ('addon','google-business-profile-6',300)
on conflict (kind, key) do update set price = excluded.price;

-- seo-monthly (8)
insert into public.price_book (kind, key, price) values
  ('addon','seo-monthly-1',1100),
  ('addon','seo-monthly-2',1300),
  ('addon','seo-monthly-3',1700),
  ('addon','seo-monthly-4',1800),
  ('addon','seo-monthly-5',1600),
  ('addon','seo-monthly-6',1200),
  ('addon','seo-monthly-7',1600),
  ('addon','seo-monthly-8',850)
on conflict (kind, key) do update set price = excluded.price;

-- site-copywriting (8)
insert into public.price_book (kind, key, price) values
  ('addon','site-copywriting-1',700),
  ('addon','site-copywriting-2',1000),
  ('addon','site-copywriting-3',1500),
  ('addon','site-copywriting-4',1500),
  ('addon','site-copywriting-5',1200),
  ('addon','site-copywriting-6',800),
  ('addon','site-copywriting-7',800),
  ('addon','site-copywriting-8',500)
on conflict (kind, key) do update set price = excluded.price;

-- social-page-setup (7)
insert into public.price_book (kind, key, price) values
  ('addon','social-page-setup-1',450),
  ('addon','social-page-setup-2',300),
  ('addon','social-page-setup-3',350),
  ('addon','social-page-setup-4',650),
  ('addon','social-page-setup-5',150),
  ('addon','social-page-setup-6',200),
  ('addon','social-page-setup-7',150)
on conflict (kind, key) do update set price = excluded.price;

-- social-page-audit (7)
insert into public.price_book (kind, key, price) values
  ('addon','social-page-audit-1',600),
  ('addon','social-page-audit-2',400),
  ('addon','social-page-audit-3',450),
  ('addon','social-page-audit-4',850),
  ('addon','social-page-audit-5',200),
  ('addon','social-page-audit-6',250),
  ('addon','social-page-audit-7',200)
on conflict (kind, key) do update set price = excluded.price;

-- replies-monthly (7)
insert into public.price_book (kind, key, price) values
  ('addon','replies-monthly-1',600),
  ('addon','replies-monthly-2',400),
  ('addon','replies-monthly-3',450),
  ('addon','replies-monthly-4',850),
  ('addon','replies-monthly-5',200),
  ('addon','replies-monthly-6',250),
  ('addon','replies-monthly-7',200)
on conflict (kind, key) do update set price = excluded.price;

-- excel-automation (8)
insert into public.price_book (kind, key, price) values
  ('addon','excel-automation-1',1500),
  ('addon','excel-automation-2',2000),
  ('addon','excel-automation-3',2000),
  ('addon','excel-automation-4',600),
  ('addon','excel-automation-5',500),
  ('addon','excel-automation-6',800),
  ('addon','excel-automation-7',8000),
  ('addon','excel-automation-8',1500)
on conflict (kind, key) do update set price = excluded.price;

-- mobile-web-app (8)
insert into public.price_book (kind, key, price) values
  ('addon','mobile-web-app-1',2500),
  ('addon','mobile-web-app-2',3000),
  ('addon','mobile-web-app-3',5000),
  ('addon','mobile-web-app-4',6000),
  ('addon','mobile-web-app-5',3000),
  ('addon','mobile-web-app-6',3000),
  ('addon','mobile-web-app-7',4000),
  ('addon','mobile-web-app-8',2000)
on conflict (kind, key) do update set price = excluded.price;

-- ٣) بنود الكتالوج الجديدة: ١١٣ بند (kind='service'، نفس مفاتيح الخدمات الموجودة)
--    دول مش منشورين على الموقع: الـ٣٢ المعتمدة بس هي اللي بتظهر (data/services-approved.json).
--    وجودهم في price_book بسعر واحد مش بيعرضهم في البيلد.

-- 1. المواقع والمتاجر — 22 بند
insert into public.price_book (kind, key, price) values ('service','cash-on-delivery',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','inventory-sync',4500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','product-variants',3500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','product-reviews',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','back-in-stock-alert',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','related-products',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','abandoned-cart-recovery',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','product-filters',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','popular-sorting',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','restaurant-template',7000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','clinic-template',7000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','real-estate-template',8000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','course-template',7000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','law-firm-template',7000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','school-template',7000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','shipping-label-print',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','student-enrollment-form',4500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','ai-product-descriptions',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','product-photo-bg-removal',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','bulk-product-import',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','coming-soon-page',2000)
on conflict (kind, key) do update set price = excluded.price;

-- 2. الهوية والتصميم — 8 بند
insert into public.price_book (kind, key, price) values ('service','business-card-design',800)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','letterhead-invoice-design',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','brand-pattern',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','icon-set',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','branded-deck-template',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','social-profile-kit',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','social-image-sizes',1000)
on conflict (kind, key) do update set price = excluded.price;

-- 3. التسويق والإعلانات — 13 بند
insert into public.price_book (kind, key, price) values ('service','newsletter-signup',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','blog-section',4500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','google-search-ads',3500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','hero-video',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','personalized-offers',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','ad-copywriting',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','service-infographic',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','pdf-catalog',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','qr-code',500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','review-stars-schema',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','search-console-report',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','digital-business-card',700)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','local-service-pages',2000)
on conflict (kind, key) do update set price = excluded.price;

-- 4. الأتمتة والربط — 12 بند
insert into public.price_book (kind, key, price) values ('service','message-to-order',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','crm-sync',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','auto-welcome-message',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','team-order-notification',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','auto-social-posting',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','quote-follow-up-reminder',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','inbox-auto-sorting',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','late-order-alert',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','auto-follow-up',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','message-auto-translate',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','accounting-integration',4500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','whatsapp-integration',3500)
on conflict (kind, key) do update set price = excluded.price;

-- 5. الحجز والمطاعم — 3 بند
insert into public.price_book (kind, key, price) values ('service','consultation-booking',2500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','qr-table-ordering',4500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','kitchen-display',4500)
on conflict (kind, key) do update set price = excluded.price;

-- 6. الدفع والتحصيل — 11 بند
insert into public.price_book (kind, key, price) values ('service','fawry-payment',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','payment-links',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','auto-invoices',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','order-review-before-pay',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','e-contract-signature',2500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','price-with-vat-toggle',1000)
on conflict (kind, key) do update set price = excluded.price;

-- 7. الحساب واللوحات — 8 بند
insert into public.price_book (kind, key, price) values ('service','self-service-cms',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','customer-profiles',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','multi-step-quote-form',2500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','quote-tracking',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','staff-permissions',3000)
on conflict (kind, key) do update set price = excluded.price;

-- 8. الأمان والصيانة — 24 بند
insert into public.price_book (kind, key, price) values ('service','phone-verification',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','ssl-certificate',700)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','security-updates',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','spam-protection',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','uptime-alert',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','monthly-maintenance',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','two-factor-auth',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','stable-hosting',2400)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','digital-document-seal',700)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','otp-login',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','social-login',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','cdn-image-delivery',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','domain-registration',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','business-email',800)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','server-space-monitoring',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','version-upgrades',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','page-caching',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','cookie-consent',700)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','account-deletion',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','data-encryption',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','audit-log',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','failed-login-alerts',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','content-rights',700)
on conflict (kind, key) do update set price = excluded.price;

-- 9. التحليلات والقياس — 10 بند
insert into public.price_book (kind, key, price) values ('service','ads-tracking',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','click-tracking',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','monthly-report',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','customer-journey',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','ad-profit-measurement',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','heatmap',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','ab-test-headline',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','site-health-score',3000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','weekly-report',1500)
on conflict (kind, key) do update set price = excluded.price;

-- 10. الدعم والتواصل — 10 بند
insert into public.price_book (kind, key, price) values ('service','testimonials',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','live-chat',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','canned-replies',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','help-center',2000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','service-rating',1000)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','faq-chatbot',4500)
on conflict (kind, key) do update set price = excluded.price;

-- 11. تفاعل وتجربة الموقع — 8 بند
insert into public.price_book (kind, key, price) values ('service','responsive-typography',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','subtle-scroll-reveal',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','search-autocomplete',2200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','before-after-slider',1500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','text-contrast',1200)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','staging-preview-link',800)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','price-calculator',2500)
on conflict (kind, key) do update set price = excluded.price;
insert into public.price_book (kind, key, price) values ('service','package-builder',3000)
on conflict (kind, key) do update set price = excluded.price;

-- ٤) تحقق بعد التنفيذ (SELECT فقط)
-- select kind, count(*) from public.price_book group by 1 order by 1;
--   المتوقع: service = ٢١٠ (٣٢ منشورة + ١٧٨ غير منشورة)، package = ٣، addon = ٢٢٩
-- select key, price from public.price_book where kind='addon' and key in ('landing-page-1','excel-automation-7') order by key;
--   المتوقع: landing-page-1 = ١٢٠٠، excel-automation-7 = ٨٠٠٠
-- select key, price from public.price_book where kind='service' and key in ('blog-section','team-order-notification','fawry-payment') order by key;
-- select * from public.public_prices();   -- لازم يرجع ٢١٠ خدمة و٣ باقات

commit;

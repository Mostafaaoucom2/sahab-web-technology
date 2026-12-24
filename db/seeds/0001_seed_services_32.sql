-- seed الـ٣٢ خدمة المعتمدة — مولّد من db/seeds/gen_services_seed.py، متعدّلوش بإيدك.
-- المصدر: data/services-approved.json + data/promises.json
-- مفتاح price_book هو 'service' (مش 'svc').
begin;

-- ١) price_book: الخدمات المعتمدة بس
insert into public.price_book(kind, key, price) values
  ('service', 'ad-30s', 2000),
  ('service', 'ads-management', 2500),
  ('service', 'bilingual-website', 12000),
  ('service', 'booking-system', 8000),
  ('service', 'company-8-10', 15000),
  ('service', 'crm-inventory', 15000),
  ('service', 'design-to-site', 4000),
  ('service', 'excel-automation', 2000),
  ('service', 'google-business-profile', 2000),
  ('service', 'hosting-migration', 700),
  ('service', 'landing-page', 5000),
  ('service', 'logo-identity', 2000),
  ('service', 'logo', 2000),
  ('service', 'mobile-web-app', 15000),
  ('service', 'online-store', 19000),
  ('service', 'pdf-profile', 1500),
  ('service', 'personal-portfolio', 6000),
  ('service', 'photo-retouch', 50),
  ('service', 'reel-30s', 450),
  ('service', 'reels-8', 3200),
  ('service', 'replies-monthly', 1500),
  ('service', 'seo-monthly', 3500),
  ('service', 'site-copywriting', 1500),
  ('service', 'social-10-designs', 1500),
  ('service', 'social-management', 4000),
  ('service', 'social-page-audit', 2000),
  ('service', 'social-page-setup', 1500),
  ('service', 'speed-up', 800),
  ('service', 'store-50-200', 25000),
  ('service', 'video-editing', 500),
  ('service', 'website-5-pages', 9000),
  ('service', 'website-fix', 500)
on conflict (kind, key) do update set price = excluded.price;

-- ٢) service_meta: العنوان والمدة والملاحظات
insert into public.service_meta(slug, visible, sort, delivery_days, title_ar, delivery_text, note) values
  ('ad-30s', true, 1, null, 'إعلان 30 ثانية', 'من 5 إلى 7 أيام', null),
  ('ads-management', true, 2, null, 'إدارة إعلانات ممولة', 'شهر كامل', 'ميزانية الإعلان منفصلة عن أجر الإدارة · اشتراك شهري'),
  ('bilingual-website', true, 3, null, 'موقع بلغتين', 'من 12 إلى 15 يوم', null),
  ('booking-system', true, 4, null, 'نظام حجز مواعيد', 'من 10 إلى 14 يوم', null),
  ('company-8-10', true, 5, null, 'موقع شركة 8–10 صفحات', 'من 12 إلى 18 يوم', null),
  ('crm-inventory', true, 6, null, 'نظام إدارة عملاء ومخزون', 'من 18 إلى 25 يوم', null),
  ('design-to-site', true, 7, null, 'تحويل تصميم إلى موقع', 'من 5 إلى 8 أيام', null),
  ('excel-automation', true, 8, null, 'أتمتة إكسل وتقارير', 'من 5 إلى 8 أيام', null),
  ('google-business-profile', true, 9, null, 'تهيئة ملف جوجل التجاري', 'من 3 إلى 5 أيام', null),
  ('hosting-migration', true, 10, null, 'نقل استضافة', 'من 1 إلى 2 يوم', null),
  ('landing-page', true, 11, null, 'صفحة هبوط', 'من 3 إلى 5 أيام', null),
  ('logo-identity', true, 12, null, 'لوجو + هوية كاملة', 'من 10 إلى 14 يوم', null),
  ('logo', true, 13, null, 'لوجو', 'من 3 إلى 5 أيام', null),
  ('mobile-web-app', true, 14, null, 'تطبيق ويب للموبايل', 'من 15 إلى 20 يوم', null),
  ('online-store', true, 15, null, 'متجر لحد 50 منتج', 'من 15 إلى 20 يوم', null),
  ('pdf-profile', true, 16, null, 'بروفايل PDF', 'من 4 إلى 6 أيام', null),
  ('personal-portfolio', true, 17, null, 'موقع شخصي / بورتفوليو', 'من 5 إلى 7 أيام', null),
  ('photo-retouch', true, 18, null, 'تحسين صور', '24 ساعة لكل 20 صورة', 'الوحدة: ٥٠ جنيه للصورة — لحد ٢٠ صورة في ٢٤ ساعة'),
  ('reel-30s', true, 19, null, 'ريل 30 ثانية', 'من 2 إلى 3 أيام', null),
  ('reels-8', true, 20, null, '8 ريلز', 'من 10 إلى 14 يوم', null),
  ('replies-monthly', true, 21, null, 'رد على الرسائل والتعليقات شهريًا', 'شغل شهري', 'اشتراك شهري'),
  ('seo-monthly', true, 22, null, 'تحسين محركات البحث (SEO)', 'شغل شهري، أول تقرير بعد 30 يوم', 'اشتراك شهري'),
  ('site-copywriting', true, 23, null, 'كتابة نصوص الموقع', 'من 4 إلى 6 أيام', null),
  ('social-10-designs', true, 24, null, '10 تصاميم سوشيال', 'من 5 إلى 7 أيام', null),
  ('social-management', true, 25, null, 'إدارة سوشيال ميديا شهرية', 'شهر كامل', 'اشتراك شهري'),
  ('social-page-audit', true, 26, null, 'تدقيق وتحسين صفحة موجودة', 'من 4 إلى 6 أيام', null),
  ('social-page-setup', true, 27, null, 'تجهيز صفحة سوشيال جديدة', 'من 3 إلى 5 أيام', null),
  ('speed-up', true, 28, null, 'تحسين سرعة', 'من 2 إلى 3 أيام', null),
  ('store-50-200', true, 29, null, 'متجر من 50 لـ200 منتج', 'من 20 إلى 28 يوم', null),
  ('video-editing', true, 30, null, 'مونتاج', 'من 2 إلى 4 أيام', null),
  ('website-5-pages', true, 31, null, 'موقع 5 صفحات', 'من 7 إلى 10 أيام', null),
  ('website-fix', true, 32, null, 'إصلاح موقع', 'من 1 إلى 3 أيام', null)
on conflict (slug) do update set visible = excluded.visible, sort = excluded.sort, title_ar = excluded.title_ar, delivery_text = excluded.delivery_text, note = excluded.note;

-- ٣) تحقق
-- select kind, count(*) from public.price_book group by 1;
-- select count(*) from public.service_meta;
commit;

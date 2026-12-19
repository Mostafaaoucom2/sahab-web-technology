-- ============================================================
-- مسح بيانات الاختبار من orders_v2 — مسودة، **متنفّذتش**
-- القاعدة: مفيش حذف نهائي. بنعمل نسخة احتياطية الأول، وبعدين نمسح.
-- ============================================================
-- (١) نسخة احتياطية كاملة — تتشغّل لوحدها الأول، لازم تنجح قبل أي حذف
create table if not exists orders_v2_backup_purge_20261219 as
select * from orders_v2;
-- بعدها: select count(*) from orders_v2_backup_purge_20261219;   -- لازم يساوي عدد orders_v2

-- ============================================================
-- (٢) إزاي بنفرّق بين طلب اختبار وطلب حقيقي؟
-- علامة واحدة كافية للحكم بـ«اختبار»، وكل صف بيطلع جنبه السبب.
-- الأعمدة دي مش موجودة في الطلبات الحقيقية:
--   • رقم موبايل من أرقام الاختبار المعروفة
--   • إيميل على دومين تجريبي (@example.com)
--   • كلمة «اختبار» في وصف الطلب
--   • اسم من أسماء الاختبار المستخدمة أثناء البناء
-- اللي مش مطابق لأي علامة بيتسجّل «راجع يدوي» ومش بيتلمس أوتوماتيك.
-- ============================================================
create or replace view orders_v2_purge_candidates as
select
  id, created_at, customer_name, phone, customer_email,
  left(coalesce(details,''), 60) as details,
  estimate_total, status,
  concat_ws(' + ',
    case when coalesce(phone,'') in ('01099887766','01098765432') then 'رقم اختبار' end,
    case when coalesce(customer_email,'') ilike '%@example.com' then 'ايميل تجريبي' end,
    case when coalesce(details,'') ilike '%اختبار%' then 'كلمة اختبار' end,
    case when coalesce(customer_name,'') in ('منى عبد الرحمن','سارة محمود') then 'اسم تجريبي' end
  ) as reason
from orders_v2;

-- ============================================================
-- (٣) معاينة قبل أي تنفيذ — الأرقام والصفوف
-- ============================================================
select
  (select count(*) from orders_v2)                              as إجمالي_الطلبات,
  (select count(*) from orders_v2_purge_candidates where reason <> '') as هتتمسح,
  (select count(*) from orders_v2_purge_candidates where reason = '')  as هتفضل_مراجعة_يدوية;

-- تفصيل الصفوف اللي هتتمسح وسبب كل واحد
select created_at, customer_name, phone, customer_email, details, reason
from orders_v2_purge_candidates
where reason <> ''
order by created_at;

-- ============================================================
-- (٤) الحذف — **معلّق**. يتشغّل بس بعد موافقة المستخدم على الأرقام فوق
-- ============================================================
-- delete from orders_v2
-- where id in (select id from orders_v2_purge_candidates where reason <> '');
-- select count(*) from orders_v2;   -- لازم يساوي «هتفضل_مراجعة_يدوية»

-- ============================================================
-- (٥) خطة التراجع
-- كل الصفوف موجودة في orders_v2_backup_purge_20261219 بنفس الأعمد��، فاسترجاعها:
--   insert into orders_v2 select * from orders_v2_backup_purge_20261219
--   where id not in (select id from orders_v2);
-- لو الحذف اتنفّذ بالغلط: نفس الأمر بيرجّع كل اللي اتشال، ومفيش فقدان.
-- الجدول الاحتياطي ميتشالش غير بعد موافقة المستخدم.
-- ============================================================

-- 0003_price_book_addons_and_catalog_rollback.sql
-- تراجع عن 0003: يرجّع كل سعر للي كان قبل التشغيل من النسخة الاحتياطية.
-- لو 0003 اشتغل أكتر من مرة، النسخة الاحتياطية بتتكتب أول مرة بس (create table if not exists)،
-- فالقيم اللي بترجع هي قيم ما قبل أول تشغيل — ده المقصود.
begin;
-- ١) الأسعار اللي كانت موجودة أصلًا
update public.price_book p set price = b.price
  from public.price_book_backup_20261225 b
 where b.kind = p.kind and b.key = p.key
   and p.price is distinct from b.price;

-- ٢) أي صف جديد (مش موجود في النسخة الاحتياطية) يتشال
delete from public.price_book p
 where not exists (select 1 from public.price_book_backup_20261225 b
                    where b.kind = p.kind and b.key = p.key);

-- تحقق: لازم يرجع صفر
-- select count(*) from public.price_book p join public.price_book_backup_20261225 b
--   on b.kind=p.kind and b.key=p.key where p.price is distinct from b.price;
commit;

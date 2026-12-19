# حزمة الإنتاج — خطوات مرتبة بالنسخ واللصق (هو اللي ينفذها)

> كل خطوة ليها **تراجع**. مفيش خطوة هنا اتنفذت. اقرأ الخطوة كاملة قبل تنفيذها.

## ٠) قبل أي حاجة
- خد **نسخة احتياطية**: Supabase → Database → Backups → Backup now (أو `pg_dump`).
- سجّل التعريفات الحالية: `select pg_get_functiondef('public.api_order_create'::regproc);` واحفظها في ملف.

## ١) إصلاح ثغرة السعر
```sql
-- نفّذ db/price-integrity.sql كامل (ينشئ price_book لو مش موجودة + ٣ دوال سعر)
```
بعدين عدّل `api_order_create` بالقالب في `db/price-integrity-PATCH-template.sql`:
- شيل أي سعر جاي من المتصفح.
- `v_total := public.order_price(p_service_slug, p_addons);`
- رجّع `grant execute on function public.api_order_create(...) to anon, authenticated;` زي ما كان.

**تحقق:**
```sql
select public.order_price('pkg-growth', null);                 -- 12000
select public.order_price('pkg-starter', array['pkg-a1']);      -- 6500 + سعر a1
select public.order_price('made-up', null);                     -- لازم يرمي unknown_service
```
**تراجع:** `drop function if exists public.order_price(text,text[]);` … إلخ (آخر ملف price-integrity.sql) + إعادة لزق تعريف `api_order_create` القديم.

## ٢) مسار إنشاء الطلب (بعد ما يوصل Turnstile)
1. انشر الـPages Function والـPages **في نفس النشر**.
2. بعد ما تتأكد إن الموقع بيستخدم المسار الجديد فعليًا:
```sql
revoke execute on function public.api_order_create(...) from anon, authenticated;
```
**تراجع:** `grant execute ... to anon, authenticated;` فورًا + رجّع الصفحة القديمة من آخر نشر.

## ٣) تنظيف بيانات الاختبار (اختياري، بعد موافقته)
```sql
-- شوف الأول
select count(*) from public.orders_v2 where customer_name = 'اختبار';
-- احذف (سجّل الـids الأول)
delete from public.orders_v2 where customer_name = 'اختبار';
```
**تراجع:** استرجاع من النسخة الاحتياطية، أو إعادة إدخال الصفوف من الـids المسجلة.

## ٤) Cloudflare / GitHub
- **Build command** في Pages فاضي — يعني أي بناء لازم يتكومّت قبل الـpush. لو عايز البناء على السيرفر: `node _src/build/build.mjs && node _src/build/skin-v2.mjs && node _src/build/minify.mjs && node _src/build/env-config.mjs && node _src/build/site-origin.mjs && node _src/build/csp.mjs` + متغيرات البيئة على تبويب Production.
- **متغيرات الإنتاج المطلوبة:** `SAHAB_SUPABASE_URL`, `SAHAB_SUPABASE_KEY`, `SAHAB_SITE_ORIGIN`, `ADMIN_RPC_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- **الريبو خاص:** GitHub → Settings → General → Danger zone → Change visibility.

# حزمة الإنتاج — v3 (بعد مراجعة المراجع الخارجي)

> **مفيش خطوة هنا اتنفذت على الإنتاج.** كل خطوة ليها تحقق وتراجع.
> التصحيحات ١–٦ و٨ من مراجعتك مطبقة، وكل واحدة معلَّمة بـ`[تصحيح N]`.
> **مفيش أي رقم موبايل أو بيانات شخصية في الملف ده** `[تصحيح 8]`.

---

## الترتيب الإلزامي (اتغير بالكامل) `[تصحيح 3]`
**تصدير + تعريفات الدوال → أعمدة جديدة → الأسرار → الدوال → النشر → طلب تجريبي كامل → سحب القديمة (حذف بعد أسبوع) → لوحة الأدمن → تنظيف بيانات الاختبار بالـid.**
السبب: الأعمدة والأسرار والدوال لازم تكون موجودة **قبل** النشر، وإلا الكود الجديد بينشر على مخطط ناقص.

---

## ٠) تصدير وحفظ — قبل أي لمس
1. **CSV** لكل جدول متأثر: `orders_v2` · `orders` · `orders_v2_messages` · `price_book` · `order_events` · `app_secrets` (الأسماء بس).
2. **تعريفات الدوال** كنص:
```sql
select p.proname, pg_get_function_identity_arguments(p.oid) as args, pg_get_functiondef(p.oid) as def
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'api_order%' or p.proname in ('rl_hit','track_attempts','admin_guard'))
order by p.proname;
```
احفظه `functions-before.sql` — **ده التراجع الحقيقي**.
3. سجّل **Deployment ID** الحالي من Cloudflare Pages.

---

## ١) الأسرار — تتولد **جوه القاعدة** والـhash بس اللي يتخزن `[تصحيح 4]`
```sql
create extension if not exists pgcrypto;
-- السر الخام بيترجع مرة واحدة في نتيجة الاستعلام، وبعد كده مفيش طريقة ترجعه
select encode(gen_random_bytes(32), 'hex') as raw_secret_once;
```
بعد ما تاخد القيمة:
```sql
-- ١) سر مسار الطلب الجديد
insert into public.app_secrets(name, hash)
values ('order_rpc', digest('<الصق السر هنا>', 'sha256'))
on conflict (name) do update set hash = excluded.hash;

-- ٢) سر مسار الأدمن (لو مش موجود)
insert into public.app_secrets(name, hash)
values ('admin_rpc', digest('<الصق سر تاني مختلف>', 'sha256'))
on conflict (name) do update set hash = excluded.hash;

-- ٣) تحقق
select name, length(hash) as bytes from public.app_secrets order by name;
```
**بعد كده مباشرة:** حط السر الخام في Cloudflare → Secret (`ORDER_RPC_SECRET` و`ADMIN_RPC_SECRET`)، **وامسحه من أي ملف محلي**.
> **مهم:** السر الخام بيتشاف في نتيجة الاستعلام مرة واحدة. لو ضاع، ولّد واحد جديد وحدّث الـhash.

**أسرار البيئة كلها (Preview وProduction بقيم مختلفة):**

| المتغير | النوع | الاستخدام |
|---|---|---|
| `ORDER_RPC_SECRET` | Secret | سر مسار إنشاء الطلب |
| `ADMIN_RPC_SECRET` | Secret | سر مسارات الأدمن |
| `TOKEN_ENC_KEY` | Secret | تشفير توكن الجلسة وسر الـMFA (٣٢ بايت base64) |
| `IP_SALT` | Secret | ملح تشفير IP في حد المعدل |
| `TURNSTILE_SECRET` | Secret | التحقق من Turnstile في السيرفر |
| `RESEND_API_KEY` | Secret | إشعارات الطلبات والرسائل على إيميل المالك |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Secret | نداء القاعدة من الـFunction |
| `NOTIFY_TO` | متغير عادي | إيميل المالك |

**تراجع:** إرجاع الـhash القديم من `app_secrets` (لو محفوظ) + تغيير المتغير + إعادة نشر.

---

## ٢) الأعمدة الجديدة — إضافي أولًا `[تصحيح 3]`
```sql
alter table public.orders_v2 add column if not exists price_source text;
alter table public.orders_v2 add column if not exists estimate_total numeric;
alter table public.orders_v2 add column if not exists price_book_version text;
alter table public.orders_v2 add column if not exists discount_reason text;   -- الخصم بيتكتب من الأدمن بس
update public.orders_v2 set price_source = coalesce(price_source,'legacy') where price_source is null;
update public.orders_v2 set estimate_total = coalesce(estimate_total, total_price) where estimate_total is null;
```
**تراجع:** `alter table public.orders_v2 drop column if exists <name>;` لكل عمود (الأعمدة الجديدة مش بتكسر كود قديم).

---

## ٣) قرار مسجّل: `price_book` **مصدر الحقيقة** `[تصحيح 5]`
- `price_book` بيخزن **سعر البداية** لكل خدمة وإضافة.
- السيرفر هو اللي بيشتق **«التقدير»** منه — والمتصفح مايحددش مبلغ أبدًا.
- **أي خصم أو اتفاق خاص بيتعدّل من الأدمن فقط**، وبيتسجل في `order_events` بـ`actor` + `discount_reason`. العميل مايقدرش يطلبه ولا يعدّله.

**تحقق قبل التنفيذ:**
```sql
select kind, key, price from public.price_book order by kind, key;
```
قارنها بقايمة أسعار الموقع صف بصف، وسجّل الفروق.

---

## ٤) الدوال — `revoke all` من `public, anon, authenticated` `[تصحيح 1+2]`
> **القاعدة:** في Supabase الـ`anon` بياخد صلاحية صريحة على الدوال الجديدة، فـ`revoke ... from public` **لوحدها مش بتقفلها**. لازم الثلاثة مع بعض.

### ٤.١ دوال السعر (مساعدة — ممنوعة على anon تمامًا)
```sql
create or replace function public.price_of_service(p_slug text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind='pkg' and key=p_slug;
  if v is null then raise exception 'unknown_service:%', coalesce(p_slug,'(null)') using errcode='22023'; end if;
  return v;
end $$;

create or replace function public.price_of_addon(p_key text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind in ('pkg-addon','svc-addon') and key=p_key;
  if v is null then raise exception 'unknown_addon:%', coalesce(p_key,'(null)') using errcode='22023'; end if;
  return v;
end $$;

create or replace function public.order_price(p_service_slug text, p_addons text[]) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare v numeric := public.price_of_service(p_service_slug); a text;
begin
  foreach a in array coalesce(p_addons, array[]::text[]) loop
    v := v + public.price_of_addon(a);
  end loop;
  return v;
end $$;

revoke all on function public.price_of_service(text)          from public, anon, authenticated;
revoke all on function public.price_of_addon(text)            from public, anon, authenticated;
revoke all on function public.order_price(text, text[])       from public, anon, authenticated;
```

### ٤.٢ الدالة القديمة والجديدة — الانتقال `[تصحيح 1]`
```sql
-- (أ) الدالة القديمة: تتقفل عن anon فورًا، وتتحذف بعد أسبوع من نجاح التجربة
revoke all on function public.api_order_create(<نفس توقيعها الحالي>) from public, anon, authenticated;

-- (ب) الدالة الجديدة v2: هي الوحيدة اللي بتفضل anon=true، ومحمية بالسر كـparameter
revoke all on function public.api_order_create_v2(text, <باقي التوقيع>) from public;
grant execute on function public.api_order_create_v2(text, <باقي التوقيع>) to anon, authenticated;
```
> **عدد الدوال أثناء الانتقال = ٢** (`api_order_create` مقفولة + `api_order_create_v2` شغالة). ده مقصود ومؤقت.
> بعد أسبوع من نجاح التجربة: `drop function public.api_order_create(<توقيعها>);`

**تحقق إلزامي — لازم يطلع الصفوف دي بالظبط:**
```sql
select p.oid::regprocedure as signature,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
       p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public' and p.proname like 'api_order%'
order by 1;
```
| الدالة | `anon_can_execute` المطلوب |
|---|---|
| `api_order_create(...)` القديمة | **false** |
| `api_order_create_v2(...)` | **true** |
| `price_of_service` / `price_of_addon` / `order_price` | **false** |

**تراجع:** أعد لزق تعريف الدالة القديمة من `functions-before.sql` + `grant execute ... to anon, authenticated;`

---

## ٥) النشر — بعد ما كل اللي فوق خلص `[تصحيح 3]`
1. انشر الـFunctions والصفحات **في نفس النشر**.
2. **طلب تجريبي كامل** من الواجهة: لازم السعر المعروض = سعر `price_book`، وأي `p_total` في الجسم بيتجاهل.
3. اتأكد إن الإشعار وصل إيميل المالك.
4. **بعدها بس** نفّذ `revoke` القديمة (خطوة ٤.٢أ).
**تراجع:** Cloudflare → Deployments → النشر السابق → Rollback.

---

## ٦) لوحة الأدمن على الإنتاج
1. طبّق `db/admin-sessions.sql` بعدين `db/admin-orders-rpc.sql` (النص الكامل مرفق في نفس الرسالة للمراجعة).
2. حط `ADMIN_RPC_SECRET` على Production (قيمة مختلفة عن المعاينة).
3. **التحقق بخطوتين إجباري قبل الاستخدام:** سجّل دخول → تبويب «الأمان» → ابدأ التسجيل → امسح السر في تطبيق مصادقة → أكّد بالكود → **احفظ أكواد الاسترجاع** (١٠ أكواد، كل واحد مرة واحدة).
4. **خطة الاسترجاع:** التليفون ضاع؟ كود استرجاع في شاشة الدخول بدل الكود. الأكواد خلصت؟ الأدمن يعمل `delete from public.admin_mfa where user_id='<uuid>';` من SQL Editor ويسجّل من جديد.
5. قايمة تحقق: دخول · عرض طلبات · فتح طلب · رد · تغيير حالة · إيصال · خروج.

---

## ٧) تنظيف بيانات الاختبار — بالـid `[تصحيح 8]`
```sql
select id, customer_name, created_at from public.orders_v2
where customer_name = 'اختبار' order by created_at desc;   -- راجع القايمة بنفسك
delete from public.orders_v2 where id in ('<id1>','<id2>'); -- بالـids اللي راجعتها
```
**ممنوع الحذف بالاسم أو بالموبايل في أمر واحد.** التراجع: استرجاع من CSV خطوة ٠.

---

## ٨) الاختبارات السبعة — النتيجة على المعاينة
اتنفذت بـ`tests/security/check-orders.mjs` على مشروع المعاينة: السعر المتلاعب/الصفر/السالب خزّنوا سعر القاعدة · الخدمة والإضافة المجهولة اترفضوا ٤٠٠ · ١٢ طلب متوازي = ١٠ نجحوا و٢ اترفضوا · التوكن الغلط ٤٠٤. **٧/٧**.

---

## ٩) قايمة تحقق نهائية
- [ ] `anon_can_execute` = false للقديمة والدوال المساعدة، true للـv2 بس.
- [ ] عدد دوال `api_order%` = ٢ أثناء الانتقال، وبعد الحذف = ١.
- [ ] طلب تجريبي بـ`p_total=1` خزّن سعر القاعدة، واتمسح بالـid.
- [ ] `price_book` مطابقة لقايمة الموقع.
- [ ] MFA مفعّل، وأكواد الاسترجاع محفوظة برة النظام.
- [ ] CSV + `functions-before.sql` + Deployment ID محفوظين.
- [ ] مفيش رقم موبايل ولا بيانات شخصية في الريبو.

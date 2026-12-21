# حزمة الإنتاج — v2 (بعد مراجعة المستخدم)

> **مفيش خطوة هنا اتنفذت على الإنتاج.** كل خطوة ليها تحقق وتراجع. نفّذها بالترتيب.
> التصحيحات العشرة من مراجعتك مطبقة، وكل واحدة معلَّمة بـ`[تصحيح N]`.

---

## ٠) قبل أي حاجة — تصدير، مش "Backup now"  `[تصحيح 5]`
1. **تصدير CSV** للجداول المتأثرة (Supabase → Table Editor → Export CSV):
   `orders_v2` · `orders` · `price_book` (لو موجودة) · `orders_v2_messages` · `app_secrets` (بدون القيم — الأسماء بس).
   احفظهم بتاريخ في اليوم: `orders_v2_2026-12-20.csv` … إلخ.
2. **حفظ تعريفات الدوال** كنص:
   ```sql
   select p.proname, pg_get_function_identity_arguments(p.oid) as args, pg_get_functiondef(p.oid) as def
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('api_order_create','api_order_get','rl_hit','track_attempts','admin_guard')
   order by p.proname;
   ```
   احفظ الناتج كملف `functions-before.sql`. **ده هو التراجع الحقيقي** — من غيره مفيش رجوع.
3. سجّل الـcommit/deployment الحالي في Cloudflare Pages (Deployments → أهم نشر شغال → Deployment ID).

**تراجع:** مفيش تغيير لسه، فمفيش تراجع مطلوب.

---

## ١) معاينة `price_book` قبل أي تعديل  `[تصحيح 3]`
```sql
-- أ) الهيكل
select column_name, data_type, is_nullable, column_default
from information_schema.columns where table_schema='public' and table_name='price_book' order by ordinal_position;
-- ب) القيود والمفاتيح
select conname, pg_get_constraintdef(oid) from pg_constraint
where conrelid = 'public.price_book'::regclass;
-- ج) المحتوى كامل
select kind, key, price from public.price_book order by kind, key;
-- د) هل فيه أسعار مكررة أو ناقصة؟
select kind, count(*) from public.price_book group by kind order by 1;
```
**قارن الناتج بقايمة أسعار الموقع** (`_src/data/services.json` و`_src/data/offers.json`) صف بصف، وسجّل الفروق.

**قرار لازم يتاخد قبل التنفيذ:** `price_book` **مصدر الحقيقة** ولا **حد أدنى**؟
- **مصدر الحقيقة (التوصية):** السعر بيتحسب منها، وأي سعر مختلف في `orders_v2.total_price` يبقى قديم/خطأ.
- **حد أدنى:** لو حابب تسمح بسعر أعلى من المتصفح (خصم معتمد)، ده بيحتاج عمود `discount_source` وإلا الثغرة هترجع.
> **مفيش تنفيذ قبل ما تقول أنهي واحد.**

---

## ٢) الدوال — نفس التوقيع، والسر كـparameter، و`anon` **مش** بيتسحب  `[تصحيح 1]`
المبدأ: الـPages Function بتنادي القاعدة **بمفتاح anon**، فلو سحبنا `execute` من `anon` مسار الطلب كله بيقع.
الحماية بتيجي من **سر داخلي (hash)** كـparameter، زي مسار الأدمن بالظبط.

```sql
-- ٢.١ دالة السعر من الجدول
create or replace function public.price_of_service(p_slug text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind='pkg' and key=p_slug;
  if v is null then raise exception 'unknown_service:%', coalesce(p_slug,'(null)') using errcode='22023'; end if;
  return v;
end $$;

create or replace function public.price_of_addon(p_key text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind in ('pkg-addon','svc-addon') and key=p_key;
  if v is null then raise exception 'unknown_addon:%', coalesce(p_key,'(null)') using errcode='22023'; end if;
  return v;
end $$;

create or replace function public.order_price(p_service_slug text, p_addons text[])
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric := public.price_of_service(p_service_slug); a text;
begin
  foreach a in array coalesce(p_addons, array[]::text[]) loop
    v := v + public.price_of_addon(a);
  end loop;
  return v;
end $$;

revoke all on function public.price_of_service(text) from public;
revoke all on function public.price_of_addon(text) from public;
revoke all on function public.order_price(text,text[]) from public;
-- ملاحظة: مش بنسحب من anon هنا؛ اللي بيتنادى من الـFunction بس هو api_order_create
```

**٢.٢ `api_order_create` — نفس التوقيع بالظبط** `[تصحيح 2]`
- التوقيع الحالي **مايتغيرش** (لو زوّدنا parameter جديد، التوقيع بيتغير وده بيكسر كل نداء قديم).
- `p_total` **يفضل في التوقيع** و**يتجاهل جوه الدالة** — مش بيتشال من الـsignature.
- السر الداخلي بيتضاف كـ**parameter جديد بنفس الشكل المستخدم في مسار الأدمن** — لو التوقيع الحالي مفيهوش سر، بنعمل **نسخة v2 باسم مختلف** (`api_order_create_v2`) ونحوّل الـFunction عليها، وبعدين **نسحب/نحذف النسخة القديمة من PUBLIC**:
  ```sql
  revoke all on function public.api_order_create(<args القديمة>) from public;
  -- أو، بعد التأكد إن مفيش نداء ليها:
  -- drop function public.api_order_create(<args القديمة>);
  ```

**٢.٣ تأكيد إن فيه نسخة واحدة بس** `[تصحيح 2]`
```sql
select p.oid::regprocedure as signature, p.prosecdef as security_definer,
       coalesce(array_to_string(p.proconfig,','),'-') as cfg,
       position('p_total' in pg_get_function_arguments(p.oid)) > 0 as has_p_total
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname like 'api_order_create%'
order by 1;
```
**لازم** يطلع صف واحد، `security_definer = true`، و`cfg` فيه `search_path=public`.

**٢.٤ النص الكامل للدالة** — مستني منك تعريف `api_order_create` الحالي (نتيجة الاستعلام في خطوة ٠.٢). أول ما يوصل، هبعتلك الدالة كاملة بعد التعديل **قبل** أي تنفيذ، وجوّاها:
```sql
v_total := public.order_price(p_service_slug, p_addons);   -- السعر من القاعدة، p_total بيتجاهل
```
**تراجع:** أعد لزق تعريف الدالة القديم من `functions-before.sql`.

---

## ٣) الأعمدة الجديدة — إضافي أولًا، ومتوافق مع القديم  `[تصحيح 4]`
الترتيب الآمن: **عمود جديد nullable → تعبئة → كود جديد بيقرا منه → الكود القديم يفضل شغال → بعدين نمنع/nullable تتقفل لو حبينا.**
```sql
-- ٣.١ أعمدة جديدة فقط (بدون default إجباري، وبدون not null)
alter table public.orders_v2 add column if not exists price_source text;          -- 'server' | 'legacy'
alter table public.orders_v2 add column if not exists estimate_total numeric;     -- التقدير المبدئي وقت الإنشاء
alter table public.orders_v2 add column if not exists price_book_version text;    -- وسم قايمة الأسعار المستخدمة
-- ٣.٢ تعبئة الصفوف القديمة
update public.orders_v2 set price_source = coalesce(price_source,'legacy') where price_source is null;
update public.orders_v2 set estimate_total = coalesce(estimate_total, total_price) where estimate_total is null;
-- ٣.٣ الطلبات الجديدة بس هي اللي بتتكتب فيها 'server' (من الدالة المعدلة)
```
**تراجع:** `alter table public.orders_v2 drop column if exists price_book_version;` … وهكذا لكل عمود. (الأعمدة الجديدة مش بتكسر أي كود قديم، فحذفها آمن.)

---

## ٤) الأسرار الجديدة — كلها Secret بقيم منفصلة للمعاينة والإنتاج  `[تصحيح 7]`
| المتغير | النوع | فين | الاستخدام |
|---|---|---|---|
| `TURNSTILE_SECRET` | Secret | Cloudflare Pages (Preview + Production بقيم مختلفة) | التحقق من Turnstile في الـFunction |
| `TOKEN_ENC_KEY` | Secret | Cloudflare Pages | تشفير توكنات الجلسات AES-GCM (32 بايت) |
| `IP_SALT` | Secret | Cloudflare Pages | ملح تشفير IP في rate limit |
| `ADMIN_RPC_SECRET` | Secret | Cloudflare Pages | السر الداخلي لمسارات الأدمن (موجود للمعاينة) |
| `RESEND_API_KEY` | Secret | Cloudflare Pages | إشعارات الطلبات والرسائل على إيميل المالك |
| `NOTIFY_TO` | متغير عادي | Cloudflare Pages | `mustafaamer686@gmail.com` (افتراضي في الكود) |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Secret | Cloudflare Pages | نداء القاعدة من الـFunction |

**قواعد:** قيمة مختلفة لكل بيئة · تدوير كل ٩٠ يوم · **ممنوع** أي واحد فيهم في الريبو أو في بناء الصفحات.
**تراجع:** القيم القديمة تتحفظ في مدير أسرار خارجي قبل التدوير، وإرجاعها لحظي (تغيير المتغير + إعادة نشر).

---

## ٥) ترتيب النشر الآمن لمسار الطلب  `[تصحيح 1]`
1. انشر الـFunction **والصفحات في نفس النشر** (عشان مفيش لحظة الصفحة بتنادي مسار مش موجود).
2. اتأكد إن الصفحة بتستخدم المسار الجديد: طلب تجريبي كامل من الواجهة.
3. **بعدها بس** نسحب/نحذف النسخة القديمة من الدالة (خطوة ٢.٢).
4. متسحبش `execute` من `anon` **أبدًا** — الـFunction بتنادي بمفتاح anon.

**تراجع:** Cloudflare → Deployments → النشر السابق → **Rollback** (خطوة ٠.٣ سجّلت الـID)، + إعادة لزق تعريف الدالة القديم.

---

## ٦) لوحة الأدمن على الإنتاج  `[تصحيح 8]`
1. طبّق `db/admin-sessions.sql` بعدين `db/admin-orders-rpc.sql` (نفس ترتيب المعاينة).
2. حط `ADMIN_RPC_SECRET` على تبويب **Production** في Cloudflare (قيمة مختلفة عن المعاينة)، وحط الـhash في `app_secrets` باسم `admin_rpc`.
3. انشر، وبعدها **قايمة تحقق بعد النشر**:
   - دخول من `/admin-v2` بحساب أدمن حقيقي → تظهر الطلبات.
   - فتح طلب → تظهر الرسائل.
   - رد واحد على **طلب تجريبي** → يظهر في `orders_v2_messages` و`order_events` بـ`actor`.
   - تغيير حالة الطلب التجريبي → يترجع زي ما كان.
   - خروج → الكوكي بتتمسح والرجوع لشاشة الدخول.
4. **طلب تجريبي بـ`p_total = 1`**: اعمل طلب من الواجهة والمبلغ المعروض لازم يطلع سعر القاعدة، وبعدين **امسحه بالـid**:
   ```sql
   select id, total_price, estimate_total, price_source from public.orders_v2
   where created_at > now() - interval '10 minutes' order by created_at desc limit 5;
   -- راجع الـid بعينك، وبعدين:
   delete from public.orders_v2 where id = '<الصق الـid>';
   ```
**تراجع:** Rollback للنشر السابق + `delete` للطلب التجريبي بالـid.

---

## ٧) تنظيف بيانات الاختبار — بالـid، بعد CSV ومراجعة  `[تصحيح 6]`
```sql
-- ٧.١ القايمة للمراجعة (متسجلش IDs قبل كده)
select id, customer_name, phone, total_price, created_at
from public.orders_v2
where customer_name = 'اختبار' or phone in ('01099993055')
order by created_at desc;
-- ٧.٢ بعد ما تراجعها بنفسك وتوافق، امسح بالـid صف صف:
delete from public.orders_v2 where id in ('<id1>','<id2>');   -- بالـids اللي راجعتها
```
**ممنوع الحذف بالاسم أو بالموبايل في أمر واحد** — الاسم ممكن يتطابق مع عميل حقيقي.
**تراجع:** استرجاع من CSV اللي اتصدّر في خطوة ٠ (الـCSV فيه الصفوف كاملة).

---

## ٨) الاختبارات السبعة — النتيجة الفعلية على المعاينة  `[تصحيح 9]`
اتنفذت دلوقتي على مشروع المعاينة `wmpdgigfbzqkdnlenshl` عبر `tests/security/check-orders.mjs` (نداء حقيقي بمفتاح publishable):

| # | الاختبار | النتيجة | الدليل |
|---|---|---|---|
| ١ | `p_total = 1` متلاعب | **عدّى** | المخزّن = 12000 (سعر القاعدة) · HTTP 200 |
| ٢ | سعر صفر | **عدّى** | المخزّن = 12000 |
| ٣ | سعر سالب | **عدّى** | المخزّن = 12000 |
| ٤ | خدمة مجهولة | **عدّى** | HTTP 400 · `22023 unknown_service` |
| ٥ | إضافة مجهولة | **عدّى** | HTTP 400 · `22023 unknown_addon` |
| ٦ | ١٢ طلب متوازي على حد ١٠/ساعة | **عدّى** | نجح 10 · اترفض 2 |
| ٧ | توكن غلط | **عدّى** | HTTP 404 · `PT404 not_found` |

**الخلاصة:** سلوك المعاينة **صح بالفعل** — السعر بيتحسب في القاعدة و`p_total` بيتجاهل. المطلوب على الإنتاج هو **نقل نفس السلوك** مع إضافة السر الداخلي كـparameter.

---

## ٩) الـGitHub Action  `[تصحيح 10]`
الملف جاهز عندك كنص (`.github/workflows/tests.yml`) وهتضيفه بإيدك من واجهة GitHub. **التوكن سايبه زي ما هو من غير صلاحية Workflows** — مش هتلمسه.

---

## ١٠) قايمة تحقق نهائية بعد كل ده
- [ ] طلب تجريبي بـ`p_total=1` خزّن سعر القاعدة، واتمسح بالـid.
- [ ] `select count(*) from pg_proc where proname like 'api_order_create%'` = 1.
- [ ] `has_function_privilege('anon','public.api_order_create(<args>)','EXECUTE')` = true.
- [ ] `price_book` مطابقة لقايمة الموقع.
- [ ] لوحة الأدمن: دخول/عرض/رد/حالة/خروج — كله شغال.
- [ ] CSV محفوظ + `functions-before.sql` محفوظ + Deployment ID مسجّل.

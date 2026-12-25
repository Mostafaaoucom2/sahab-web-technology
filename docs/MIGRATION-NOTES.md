# ملاحظات هجرة الإنتاج 0001 (مراجعة سطر بسطر — أهم النقاط)

الملفات:
- `db/migrations/0001_prod_baseline.sql` — الهجرة (١٦ خطوة، ~١٠٦ كيلو بايت).
- `db/migrations/0001_prod_baseline_rollback.sql` — التراجع.
- `db/seeds/gen_services_seed.py` — مولّد seed الـ٣٢ (متكومّت).
- `db/seeds/0001_seed_services_32.sql` — الناتج.

## الخطوات الخطرة
1. **خطوة ١٦ (تعديل price_book من `svc` لـ`service`)** — الخطوة الوحيدة اللي بتعدّل بيانات موجودة.
   - بتعمل `update` للمفاتيح اللي مش متعارضة، و`delete` للمفاتيح المكررة اللي ليها نسخة `service`.
   - **النسخة بقت خطوة إلزامية جوه الهجرة (خطوة ١٥):** `create table if not exists price_book_backup_20261224 as select * from price_book;`
   - التراجع: `update price_book set kind='svc' where kind='service';` (أو رجّع من النسخة).
2. **دروب السياسات في أول الملف** — بيدروب ٥ سياسات (orders_v2 ×٢، profiles ×٢، service_meta) ويعيد إنشاءها. لو أي واحدة منهم مش موجودة، `if exists` بيمنع الخطأ.
3. **خطوة ١٢/١٤** — بينشئوا `service_meta` و`customer_meta` (مش بيلمسوا موجود).
4. **الملفات الأصلية فيها `create policy` مش idempotent** — عشان كده الدروب في الأول. أي سياسة جديدة تتضاف مستقبلاً لازم تتعامل بنفس الطريقة.
5. **الـseed** بيعمل `on conflict do update` — تشغيله مرتين آمن، لكنه **بيحدّث السعر** لأي خدمة موجودة. لو المستخدم غيّر سعر في الداشبورد، الـseed هيرجّعه لسعر promises.

## اللي الهجرة مش بتعمله
- مش بتعمل `grant` على الجداول الجديدة لأدوار Supabase (بيتعمل تلقائي في Supabase، لكن راجعه).
- مش بتعمل backup تلقائي — النسخة مسؤولية المنفّذ.
- مش بتلمس Storage buckets.

## تحقق بعد التنفيذ
```
select kind, count(*) from price_book group by 1;          -- service = 32+
select count(*) from service_meta;                          -- 32
select * from public_prices();                              -- 32 سعر
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and proname in ('public_prices','customer_is_blocked','admin_session_check','api_order_create_secure');
```


---

# 0003 — أسعار الإضافات وبنود الكتالوج (٢٥ ديسمبر ٢٠٢٦)

الملفات:
- `db/migrations/0003_price_book_addons_and_catalog.sql` — ٢٢٩ إضافة + ١١٣ بند كتالوج بسعر واحد.
- `db/migrations/0003_price_book_addons_and_catalog_rollback.sql` — التراجع.

- المصدر: ملف أسعار ٢٤ ديسمبر (`اسعار-سحاب-كل-الخدمات.md`). **الأرقام لسه محتاجة تأكيد المالك** — ملف الأسعار نفسه مكتوب فيه «العرض اللي محتاج موافقتك»، و٩٥ بند من الـ١١٣ تقدير مش سعر سوق منشور.
- 0002 غطّى الـ٣٢ خدمة والـ٣ باقات بس. 0003 بيكمّل: الإضافات (kind='addon') وبنود الكتالوج اللي كانت صفوفها في price_book بسعر فاضي (١٧٨ صف، منهم ١١٣ بيتسعّروا هنا).
- أسعار الـ٣٢ خدمة في ملف الأسعار مطابقة حرفيًا لـ0002 (اتأكدت برمجيًا) — 0003 مش بيلمسها.
- بيتشغّل مرتين بأمان (upsert على `(kind, key)`)، وبيعمل نسخة احتياطية `price_book_backup_20261225` قبل أي تعديل.
- التراجع بيرجّع كل سعر من النسخة الاحتياطية ويشيل أي صف جديد.
- تحقق: `select kind, count(*) from price_book group by 1;` → service = ٢١٠، package = ٣، addon = ٢٢٩.

## المشروع المستهدف

`wmpdgigfbzqkdnlenshl` — ده الإنتاج بالدليل: `/api/pricebook` على الموقع المنشور بيرجّع نفس الـ٢١٠ خدمة بنفس الأرقام اللي `public_prices` بترجّعها من المشروع ده، و`toqxoobcldvwksmjotus` مفيهاش الدالة أصلًا. اللي اتكتب في ٢٤ ديسمبر إن الإنتاج `toqxo` قديم ومتجاهَل.

## أسماء الإضافات

الأسعار مربوطة بالمعرّف، والأسماء على الموقع بقت بتتقرا من نفس الملف اللي الأرقام اتبنت منه (`data/addons.json` → `assets/js/addons.js`)، ومربوطة بالمعرّف مش بالترتيب (`SAH_ADDON_NAMES`). القايمة بتتكرر بين مجموعات الخدمات (نفس ٦–٨ إضافات لكل مجموعة)، فلو المالك عايز أسماء مخصوصة لكل خدمة ده تحرير محتوى لاحق، مش تسعير.

# حزمة الإنتاج v4 — بالترتيب، مع تراجع لكل خطوة

> كل خطوة هنا **ينفذها صاحب الموقع بإيده**. مفيش خطوة اتنفذت من أي agent على الإنتاج.
> الترتيب مقصود: نسخة احتياطية → إغلاق الملفات → قاعدة البيانات → النشر → تحقق.

## ٠) قبل أي حاجة (٥ دقايق)
1. **نسخة احتياطية:** Supabase → Database → Backups → **Backup now**. وانسخ تعريفات الدوال:
   ```sql
   select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname like 'api_%';
   ```
   **تراجع:** استرجاع النسخة من Backups، ولصق تعريفات الدوال اللي نسختها.
2. **تصدير الطلبات CSV:** Table editor → orders / orders_v2 → Export CSV.
   **تراجع:** الاستيراد من نفس الملف.

## ١) إغلاق الملفات الداخلية على الموقع (أعلى أولوية)
الريبو فيه `_redirects` بيمنع `db/`, `docs/`, `tests/`, `_src/`, `data/`, `functions/` وكل ملفات `.md`.
- **الخطوة:** دمج الفرع على `main` (Pages هيعيد النشر تلقائيًا).
- **التحقق:** `curl -I https://sahab-web-technology.pages.dev/SECURITY.md` لازم يرجّع **301**، ونفس الحاجة لـ`/db/orders-v2.sql` و`/HANDOFF.md`.
- **تراجع:** ارجع الكوميت اللي قبله على `main`.

## ٢) قاعدة البيانات — بلوك واحد
- **الملف:** `db/preview-all-in-one.sql` (٧٧٢ سطر، idempotent، جوه `begin/commit`).
- **الخطوة:** Supabase (الإنتاج) → SQL Editor → الصق الملف كامل → Run.
- **التحقق:** آخر استعلام بيطبع JSON. المطلوب:
  `has_token_hash=true` · `has_raw_token_column=false` · `anon_can_call_secure=true` · `fns≥9`.
- **تراجع:** `rollback;` لو لسه جوه المعاملة، أو استرجع النسخة الاحتياطية.

## ٣) أسرار Cloudflare (Settings → Environment variables → Production)
| الاسم | النوع | القيمة |
|---|---|---|
| `SUPABASE_URL` | Text | رابط مشروع الإنتاج |
| `SUPABASE_ANON_KEY` | Secret | مفتاح anon |
| `SUPABASE_SERVICE_KEY` | Secret | **جديد** — مفتاح service_role. دوال الأدمن بقت مسحوبة من anon وبتحتاج المفتاح ده |
| `ORDER_RPC_SECRET` | Secret | يتولد في القاعدة: `insert into app_config(key,value) values('order_rpc_secret', encode(gen_random_bytes(32),'hex')) on conflict (key) do update set value=excluded.value returning value;` |
| `IP_SALT` | Secret | `encode(gen_random_bytes(32),'hex')` |
| `TURNSTILE_SECRET` | Secret | من Cloudflare Turnstile |
| `TURNSTILE_SITE_KEY` | Text | الـSite Key العام (بيتحط في الصفحات) |
| `TOKEN_ENC_KEY` | Secret | ٣٢ بايت base64url |
| `ADMIN_RPC_SECRET` | Secret | `encode(gen_random_bytes(32),'hex')` |
| `RESEND_API_KEY` | Secret | اختياري |
| `NOTIFY_TO` | Text | `mustafaamer686+admin@gmail.com` |

- **ملاحظة مهمة:** الـFunction لازم تكون **متحضّرة على Pages**. الفحص الحالي بيقول `/api/admin/login` بيرجع 404 على النشرتين — يعني Functions مش متبنية. الحل: Pages → Settings → Build & deployments → **Build command** = `npx wrangler pages functions build --outdir=.functions-build` (أو Framework preset = None مع Functions directory = `functions`)، وبعدها أعد النشر. **التحقق:** `curl -X POST https://sahab-web-technology.pages.dev/api/admin/login -H 'Origin: https://sahab-web-technology.pages.dev'` لازم يرجّع 400/401 مش 404.
- **تراجع:** امسح المتغيرات وأعد النشر.

## ٤) إعدادات Supabase Auth (٥ ضغطات)
Authentication → Providers → Email:
- **Confirm email: ON** (ده بيقفل `mailer_autoconfirm=true`).
- **Allow new users to sign up: OFF** (لو الموقع مش بيعمل حسابات عملاء دلوقتي) أو سيبه ON مع تأكيد الإيميل.
- **التحقق:** `select * from auth.config;` أو من الواجهة: Confirm email = مفعّل.
- **تراجع:** رجّع القيمتين زي ما كانوا.

## ٥) النشر
1. ادمج `design-c` (نسخة واتساب بس) على `main` — Pages هتنشر.
2. **التحقق بعد النشر:**
   - `/` 200 وفيه زر واتساب.
   - `/order` و`/cart` → 302 على `/`.
   - `/SECURITY.md` و`/db/orders-v2.sql` → 301.
   - `/api/order` POST من أصل غريب → 403.
   - `X-Robots-Tag` مش موجود على الإنتاج (noindex للمعاينات بس).
3. **تراجع:** Revert من Cloudflare Deployments (زرار Rollback) على آخر نشر سليم.

## ٦) اختبار مسار الطلب بعد النشر
- من صفحة الطلب: اطلب طلب حقيقي ببياناتك.
- **المطلوب:** رقم `SAH-XXXXXX`، والتوكن يظهر مرة واحدة، والسعر يطابق `price_book` مش أي حاجة من المتصفح.
- **تراجع:** الطلب في القاعدة → `update orders_v2 set status='cancelled'`.

## ٧) اللي لسه محتاج قرار/إيد
- تشغيل بلوك SQL على **قاعدة المعاينة** عشان الاختبار الحقيقي لمسار الطلب.
- `api_order_get` و`message` و`receipt` و`pdf` لسه `anon` (بالتصميم — التوكن هو المفتاح)، لكن **مفيش rate limit على القراءة**؛ مسجل كبند متبقٍّ.
- `admin_mfa` لازم يتفعّل من لوحة الأدمن بعد النشر (Security → تفعيل MFA).

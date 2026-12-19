# تشغيل معاينة الفرع على مشروع Supabase منفصل

1. **المستخدم يعمل مشروع Supabase جديد** (مجاني) — نفس المنطقة.
2. يشغّل ملفات المخطط: `db/orders-v2.sql` ثم `db/orders-v2-deposit.sql` في SQL Editor (على أجزاء صغيرة).
3. ياخد من المشروع الجديد: `Project URL` و`publishable key`.
4. في Cloudflare Pages → المشروع → Settings → Environment variables → **Preview** (مش Production):
   - `SAHAB_SUPABASE_URL` = رابط المشروع الجديد
   - `SAHAB_SUPABASE_KEY` = المفتاح العام الجديد
5. يضيف خطوة البناء: `node _src/build/env-config.mjs` بعد `csp.mjs`.
6. أي معاينة فرع هتشتغل على المشروع الجديد؛ الإنتاج يفضل على المشروع الحالي.

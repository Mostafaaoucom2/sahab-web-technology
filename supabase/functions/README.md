# Edge Functions — جلسة الأدمن

## الأسرار المطلوبة (يدخلها المستخدم في لوحة Supabase → Edge Functions → Secrets)
- `ADMIN_COOKIE_SECRET` — نص عشوائي طويل (٣٢ حرف+).
- `SITE_URL` — https://sahab-web-technology.pages.dev
- `SUPABASE_URL` و`SUPABASE_ANON_KEY` بيوفرهم Supabase تلقائيًا.

## خطوات النشر (من لوحته)
1. Edge Functions → New function → الاسم `admin-login` → الصق `index.ts` → Deploy.
2. نفس الشيء لـ`admin-logout`.
3. Secrets → ضيف `ADMIN_COOKIE_SECRET`.
4. **مهم:** `verify_jwt = false` للدالتين (لأنها بتستقبل التوكن في الجسم وترجّع كوكي).

## اللي لسه محتاج كود (مش منفّذ)
- `admin-v2.html`: بعد نجاح `signInWithPassword` تبعته `POST /functions/v1/admin-login` بالـaccess_token، وتاخد `csrf`، وبعدها تمسح التوكن من الذاكرة.
- كل نداء لـ`api_admin_*` يتبعت من دالة وسيطة بتقرا الكوكي — وده محتاج دالة `api_admin_session_*` تقرا الكوكي وتتحقق من التوقيع جوه القاعدة. (محتاج موافقتك قبل التنفيذ.)
- CSRF: كل طلب كتابة لازم يبعت هيدر `x-csrf` مساوي للقيمة اللي رجعت من `admin-login`.

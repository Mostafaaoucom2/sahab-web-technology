# مراجعة أمان — سحاب (فرع design-c / design-c-full)

> آخر تحديث: ٢١ ديسمبر ٢٠٢٦. كل بند بحالته ودليله. الحالة: ✅ مؤمّن · ⚠️ مؤمّن بشرط · ❌ ثغرة مفتوحة.

## ١) التحقق من الأصل (CSRF / Origin)
- ✅ كل مسارات الكتابة بتتحقق من `Origin` عبر `sameOrigin()` قبل أي قراءة للجسم: `functions/api/order.ts:41`، `functions/api/admin/login.ts:17`، وكل مسارات `admin/orders/*`.
- ✅ الكوكي `__Host-sah_admin` + CSRF token مزدوج (`csrfCookie` في `_lib.ts`) لكل المسارات المحمية.
- الدليل: `tests/worker/order.test.mjs` («أصل غريب → 403») و`admin-login.test.mjs` (نفس الحالة).

## ٢) المصادقة والجلسات
- ✅ جلسة `HttpOnly` + `Secure` + `__Host-`، عمرها ١٨٠٠ ثانية (تحت سقف ٨ ساعات)، والتوكن مخزّن كـhash في القاعدة.
- ✅ توكن الجلسة مشفّر AES-GCM بمفتاح `TOKEN_ENC_KEY` (٣٢ بايت، base64url) — `_lib.ts:37-61`.
- ✅ MFA TOTP + أكواد استرجاع (`mfa.ts`، `mfa/enroll.ts`)، والتحدي موقّع بـnonce قصير العمر.
- ✅ حد محاولات على الدخول (`admin_login_check` بمفتاح `sha256(email|ip)`) — لا يخزّن الـIP الخام.
- ✅ **جديد:** Turnstile على الدخول من السيرفر (يشتغل لما `TURNSTILE_SECRET` مضبوط) + رد `bad_credentials` موحّد للاعتماد الغلط ولغير الأدمن (مفيش كشف حالة حساب).
- الدليل: `tests/worker/admin-login.test.mjs` ١٠ حالات · `admin-mfa.test.mjs` ١٦ · `admin-totp.test.mjs` ١٥ · `admin-mfa-enroll.test.mjs` ١٤.

## ٣) الصلاحيات (Authorization / IDOR)
- ✅ كل مسارات الأدمن بتتحقق من الجلسة **و** من `v2_is_admin()` في القاعدة نفسها (RLS + security definer).
- ✅ مسارات الطلب `admin/orders/[id]/*` بتتحقق من صيغة UUID (`_guard.ts:5`) وتنادي دالة محمية بـ`p_order uuid`.
- ✅ العميل بيوصل لطلبه بالتوكن فقط: `api_order_get(p_token text)` بتحوّل التوكن لـhash وتقارن. مفيش مسار بياخد id مباشرة من العميل.
- ✅ التوكن الخام مبيترجعش من أي دالة قراءة (`tests/worker/token.test.mjs`).

## ٤) تسريب البيانات
- ✅ الـIP الخام بيتبعت لـTurnstile بس (مطلوب منهم)، وبيتخزن hash بملح `IP_SALT` — `tests/worker/order.test.mjs`.
- ✅ رسائل الرفض موحّدة (`request_rejected`) — مفيش تفاصيل بتساعد المهاجم.
- ✅ مفيش أي مفتاح `service_role` في الريبو ولا في تاريخ git (فحص الأسرار تحت).
- ✅ المفاتيح اللي في الصفحات `sb_publishable_*` — دي عامة بطبيعتها (anon).
- ⚠️ الإيميل الشخصي لصاحب الموقع اتشال من ٩٨ ملف؛ إيميل الإشعار الافتراضي بقى `mustafaamer686+admin@gmail.com` وموجود في `functions/api/_notify.ts` (سيرفر فقط، مش في أي صفحة).

## ٥) الهيدرز
- ✅ `_headers`: HSTS (سنة + preload) · `X-Frame-Options: DENY` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: strict-origin-when-cross-origin` · `Permissions-Policy` مقفولة · `COOP`/`CORP` same-origin · `X-Permitted-Cross-Domain-Policies: none`.
- ✅ CSP مولّد لكل صفحة بـhash لكل سكربت inline (`_src/build/csp.mjs`: ١١٧ صفحة، ٦٦٤ hash).
- ✅ المعاينات: `X-Robots-Tag: noindex` + ميتا `noindex,nofollow` على ٩٨ صفحة.

## ٦) الحقن
- ✅ كل نداءات القاعدة عبر `rpc()` بمعاملات (`p_*`) — مفيش بناء SQL نصي في أي مكان في `functions/`.
- ✅ تحقق من المدخلات وحدود الطول في `order.ts` (`MAX` لكل حقل) وفي الدوال نفسها (`char_length` + `raise exception`).
- ✅ `price_book` هو مصدر السعر في الدالة الآمنة؛ أي خدمة/إضافة مش معروفة تترفض (`unknown_service` / `unknown_addon`).
- ✅ CSP بيمنع `unsafe-inline` للسكربتات.

## ٧) فحص الأسرار في تاريخ git
- gitleaks مش متاح في البيئة (مفيش Go ولا حزمة جاهزة)، فاتعمل فحص بديل بنفس الأنماط على **كل تاريخ git**:
  JWT كامل · `sb_secret_` · AWS `AKIA` · GitHub `ghp_` · Slack `xox` · Google `AIza` · Stripe `sk_live_` · كتل المفاتيح الخاصة · روابط قاعدة بباسورد · مفاتيح Resend `re_`.
- **النتيجة: صفر إصابة.** مفيش أي سر حقيقي في التاريخ.
- ⚠️ التوصية: تشغيل gitleaks في CI عند توفره (`gitleaks detect --source . --redact`).

## ٨) مسارات عامة تحتاج انتباه
- ⚠️ `api_order_get` متاحة لـanon بتوكن صحيح — ده التصميم (تتبع الطلب بدون حساب). المخاطرة محدودة: توكن ١٩٢ بت + مفيش تخمين. **الحد الأقصى للمحاولات على مستوى الـIP لسه مش مفعّل على القراءة** (موجود على الإنشاء والدخول). مسجّل كبند متبقٍّ.
- ⚠️ `api_order_create_secure` لازم `p_secret` مطابق لـ`app_config.order_rpc_secret`؛ لحد ما السر يتولد في القاعدة، الدالة بترفض كل الطلبات (fail-closed) — وده الوضع الآمن.
- ⚠️ رفع الإيصالات: سياسة التخزين بتتحقق من `path_prefix` (عشوائي ١٢٨ بت) بدل التوكن الخام. اللي معاه المسار بيقدر يرفع/يقرأ ملفات الطلب — مقبول لأن المسار عشوائي وغير قابل للتخمين، ومش بيدي وصول لبيانات الطلب عبر الـAPI.

## ٩) اللي مش قادر أتأكد منه بأداة
- تعريفات وصلاحيات دوال **الإنتاج** الفعلية (مستني نتيجة الاستعلام من صاحب الموقع).
- سلوك Turnstile الحقيقي على الإنتاج (محتاج Site Key + Secret من حسابه).
- أن قاعدة المعاينة اتشغّل عليها بلوك SQL (`db/preview-all-in-one.sql`) — لحد الآن **متعملهوش**.

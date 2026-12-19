# Orders v2 (staging) — signed PDF، شات، دفع بتحويل يدوي

الفرع: `staging/orders-v2`. مش متوصل من أي صفحة في الموقع الحقيقي، ومش منشور.
الموقع الإنتاجي وجدول `orders` بتاعه ما اتلمسوش.

## الملفات
| ملف | إيه ده |
| --- | --- |
| `db/orders-v2.sql` | كل قاعدة البيانات: جدولين، 9 دوال، مخزنين، سياسات. شغّله في SQL Editor (آمن للتكرار). |
| `order-v2.html` | العميل: بيانات → مراجعة → توقيع → PDF → حفظ الطلب. |
| `status-v2.html?t=<token>` | صفحة الحالة: الأرقام، رفع الإيصال، الخط الزمني، الشات. |
| `admin-v2.html` | لوحة الأدمن: قائمة، إيصال، رد، تأكيد استلام الفلوس. |
| `assets/js/v2-config.js` | الإضافات (نفس بتاعة الموقع) + أرقام التحويل (وهمية حاليًا). |
| `assets/js/vendor/html2canvas.min.js`, `jspdf.umd.min.js` | توليد الـ PDF في المتصفح. |

## البيانات
- `orders_v2`: الطلب + `token` (مفتاح العميل) + `pay_status` (`awaiting_transfer` → `review` → `paid`) + مسارات الـ PDF والإيصال.
- `orders_v2_messages`: `sender` = `customer` | `admin`.
- الدوال: `api_order_create`, `api_order_get`, `api_order_message`, `api_order_receipt`, `api_order_pdf`, `api_admin_orders`, `api_admin_reply`, `api_admin_confirm_payment`, `v2_is_admin`.
- المخازن: `receipts`, `signed` — خاصة. الرفع مسموح للزائر بس على مسار يبدأ بتوكن طلب موجود (`v2_token_exists`)، والقراءة للأدمن بس.

## قواعد الأمان
- مفيش أي صلاحية مباشرة على الجداول للزائر (`revoke all ... from anon`).
- كل حاجة بتمر من دالة SECURITY DEFINER بتتحقق من التوكن أو من `v2_is_admin()`.
- الإيصال ما بيتسجلش غير لو الملف موجود فعلًا في المخزن (`file_missing`).

## إزاي تختبر
شغّل سيرفر محلي من جذر الريبو: `python3 -m http.server 8123`، وافتح `/order-v2.html`.
الاختبارات اللي اتعملت (كورل على REST بنفس المفتاح العام) في آخر تشغيل:

| حالة | النتيجة |
| --- | --- |
| إنشاء طلب | 200 + توكن |
| قراءة بتوكن غلط | `not_found` |
| رسالة > 2000 حرف | `message_too_long` |
| موبايل فاضي | `phone_required` |
| تسجيل إيصال قبل رفع الملف | `file_missing` |
| مسار ملف مش بتاع التوكن | `bad_path` |
| رفع على مسار توكن تاني | RLS deny |
| قراءة ملف من غير تصريح | deny |
| زائر بينادي دوال الأدمن | `permission denied` |
| زائر يقرأ الجداول | `permission denied` |
| أدمن: قائمة، رد، تأكيد | نجح |

## الإيميل (متظبّط، مستني مفتاح بس)
- المستلم المعتمد: `mustafaamer686@gmail.com` — في `template.mjs` (الافتراضي) وفي `app_config.order_email`.
- القوالب: طلب جديد (بالـ PDF)، رسالة جديدة من العميل، وصلنا إيصالك، تم تأكيد الدفع.
- الدالة: `supabase/functions/notify-order/index.ts` — Resend أو Brevo حسب `EMAIL_PROVIDER` والمفتاح.
- `db/orders-v2-email.sql` (متشغّل): جدول `order_notifications` + `app_config` + تريجرات على الطلب/الرسالة/حالة الدفع. لحد ما `app_config.notify_url` يتحدد، كل إشعار بيتسجل `queued / no notify_url` ومفيش إرسال. التريجرات ملفوفة بـ exception فما بتوقفش الطلب أبدًا.
- **الحالة الحالية (19/12)**: حساب Resend اتعمل على `mustafaamer686@gmail.com` (الباقة المجانية)، المفتاح في الخزنة + في Supabase Secrets باسم `RESEND_API_KEY`، والدالة `notify-order` منشورة ومربوطة في `app_config.notify_url`.
- **اتأكد التسليم**: إيميل «طلب جديد SAH-B118F3» وصل فعلًا على Gmail بتاعه (من `Sahab <onboarding@resend.dev>`, الساعة 08:07).
- **الوصلة الأوتوماتيك شغالة** (اتصلحت 19/12): سبب المشكلة إن دوال pg_net في schema `net` مش `extensions`. دلوقتي `v2_notify` بتنادي `net.http_post`، واتأكدت: طلب جديد → إيميل وصل تلقائيًا في نفس الثانية (SAH-2A645E).
- لسه: `EMAIL_FROM` بدومين موثّق قبل ما العملاء يستقبلوا إيميلات.
- **قبل التشغيل للعملاء**: `EMAIL_FROM` بدومين موثّق (محتاج الدومين)، وإلا الإرسال من `onboarding@resend.dev` لصاحب الحساب بس.

## اللي لسه
1. **مفتاح مزود الإرسال** — من غير دومين موثّق، Resend بيسمح من `onboarding@resend.dev` لإيميل صاحب الحساب بس.
2. **دخول الأدمن من الشاشة** — الدوال متأكدة على مستوى قاعدة البيانات بجلسة الأدمن الحقيقي، لكن الشاشة نفسها محتاجة كلمة السر للتجربة الكاملة.
3. **النشر** — مشروع Cloudflare Pages منفصل (`sahab-staging`) بأمر `wrangler pages deploy` من نفس `build/deploy.py` بعد ما يتبني من الفرع. مش اتعمل.
4. **أرقام التحويل والنص القانوني** — من المستخدم.
5. **الوضع الفاتح** — الصفحات دي متجرّبة غامق بس لحد دلوقتي.

## تنظيف
طلبات الاختبار في `orders_v2` كلها بيانات وهمية. تتحذف بـ:
```sql
delete from public.orders_v2 where customer_email like '%example.com';
```

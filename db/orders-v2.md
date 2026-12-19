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

## اللي لسه
1. **إرسال الإيميل** — محتاج مزود (Resend/Brevo) ومفتاحه في الخزنة + إيميل المستلم. الدالة `api_order_create` بترجّع التوكن، فالإرسال يتضاف بعدها.
2. **دخول الأدمن من الشاشة** — الدوال متأكدة على مستوى قاعدة البيانات بجلسة الأدمن الحقيقي، لكن الشاشة نفسها محتاجة كلمة السر للتجربة الكاملة.
3. **النشر** — مشروع Cloudflare Pages منفصل (`sahab-staging`) بأمر `wrangler pages deploy` من نفس `build/deploy.py` بعد ما يتبني من الفرع. مش اتعمل.
4. **أرقام التحويل والنص القانوني** — من المستخدم.
5. **الوضع الفاتح** — الصفحات دي متجرّبة غامق بس لحد دلوقتي.

## تنظيف
طلبات الاختبار في `orders_v2` كلها بيانات وهمية. تتحذف بـ:
```sql
delete from public.orders_v2 where customer_email like '%example.com';
```

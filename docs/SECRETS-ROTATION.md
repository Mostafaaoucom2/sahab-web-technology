# تدوير أسرار سحاب

الغرض: لو أي سر اتسرّب أو اتنسى، يبقى عندنا خطوة واحدة معروفة بدل تخمين.

## الأسرار ودورها

| السر | فين | لو اتغير إيه اللي يبوظ |
|---|---|---|
| `ORDER_RPC_SECRET` | Cloudflare Pages (Preview + Production) + `app_config.order_rpc_secret` | كل `/api/order` هيرجع 503 لحد ما القيمتين يتطابقوا |
| `ADMIN_RPC_SECRET` | Cloudflare Pages + `app_secrets` (صف `admin_rpc`) | كل مسارات الأدمن ترفض، والـnonce بتاع MFA يبطل |
| `TOKEN_ENC_KEY` | Cloudflare Pages (Preview + Production) + vault | فك تشفير توكن الجلسة وأسرار الـMFA يفشل (fail-closed) — كل الجلسات الحالية تبوظ |
| `SUPABASE_SERVICE_KEY` | Cloudflare Pages (Preview + Production) | دوال الأدمن في القاعدة ترفض (service_role بس) |
| `TURNSTILE_SECRET` | Cloudflare Pages + لوحة Turnstile | الدخول والطلب يترفضوا (fail-closed) |
| `IP_SALT` | Cloudflare Pages | تغييره يصفّر عدّادات الحد (مش خطير، بس بيتلخبط التحليل) |
| Cloudflare API token | vault | مفيش وصول للـAPI، الحل: توكن جديد |

## الإيقاع

- كل ٩٠ يوم لـ`ORDER_RPC_SECRET` و`ADMIN_RPC_SECRET` و`TURNSTILE_SECRET` و`IP_SALT`.
- `TOKEN_ENC_KEY`: بيتغير بس لو اتسرّب (تدويره بيقطع جلسات كل الأدمنة فورًا).
- أي سر اتسرّب: تدوير فوري، مش استناه للجدول.

## خطوات التدوير

1. سجّل التاريخ في الجدول تحت.
2. ولّد القيمة الجديدة محليًا: `openssl rand -hex 32` للأسرار العادية. لـ`TOKEN_ENC_KEY` لازم ٣٢ بايت بـbase64url بدون padding (الكود بيفكها base64 مش hex، ولو الطول مش ٣٢ بايت بيرفض fail-closed).
3. حدّث القاعدة الأول لو السر ليه نسخة فيها (`app_config` أو `app_secrets`).
4. حدّث Cloudflare في Preview و Production في نفس الخطوة، واقرا بالـAPI بعد الكتابة (`GET /accounts/{id}/pages/projects/sahab-web-technology`) وتأكد إن الأسماء موجودة.
5. أعد النشر: Preview بيتحدث بأول deployment جديد، وProduction محتاج retry على آخر deployment (نفس الكوميت، صفر تغيير في الملفات).
6. افحص حيّ: طلب حقيقي على `/api/order` (رقم `SAH-…`) ودخول أدمن واحد. لو أي واحد فشل، رجّع القيمة القديمة فورًا من الـvault.
7. امسح أي ملف مؤقت، وحدّث الـvault بالقيمة الجديدة.

## سجل التدوير

| السر | آخر تدوير | ملاحظة |
|---|---|---|
| `TOKEN_ENC_KEY` | 2026-12-21 | تدوير أول (نسخة الـvault) |
| `SUPABASE_SERVICE_KEY` | 2026-12-21 | تركيب أول |
| `ORDER_RPC_SECRET` | — | لسه من الأول |
| `ADMIN_RPC_SECRET` | — | لسه من الأول |

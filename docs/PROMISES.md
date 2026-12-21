# الأرقام والوعود في موقع سحاب

> **كل رقم أو وعد بيظهر في الموقع لازم يكون في الملف ده.** المصدر الوحيد للأسعار ومدد التسليم هو `data/promises.json`، والملف ده بيتولد منه — متعدّلوش بإيدك.
> عمود **«مؤكد؟»** فاضي معناه **غير مؤكد**. والبوابة `node _src/build/promises.mjs --check` بتفشل والموقع مايتنشرش طالما فيه سطر فاضي.

- **الإجمالي:** 95 بند · **مؤكد:** 72 · **غير مؤكد:** 23
- **إزاي يتأكد:** في `data/promises.json` خلي `"confirmed": true` للسطر، وبعدها شغّل `--sync` (لو الرقم نفسه اتغير) و`--check`.

| المعرّف | النوع | النص زي ما هو في الموقع | فين بيظهر | مصدره | مؤكد؟ |
|---|---|---|---|---|---|
| `price-landing-page` | سعر | 5000 إلى 6500 جنيه | صفحة الخدمة landing-page + الأسعار | data/promises.json |  |
| `delivery-landing-page` | مدة | من 3 إلى 5 أيام | صفحة الخدمة landing-page + الأسعار | data/promises.json |  |
| `price-website-5-pages` | سعر | 9000 إلى 12000 جنيه | صفحة الخدمة website-5-pages + الأسعار | data/promises.json |  |
| `delivery-website-5-pages` | مدة | من 7 إلى 10 أيام | صفحة الخدمة website-5-pages + الأسعار | data/promises.json |  |
| `price-bilingual-website` | سعر | 12000 إلى 16000 جنيه | صفحة الخدمة bilingual-website + الأسعار | data/promises.json |  |
| `delivery-bilingual-website` | مدة | من 12 إلى 15 يوم | صفحة الخدمة bilingual-website + الأسعار | data/promises.json |  |
| `price-online-store` | سعر | 19000 إلى 25000 جنيه | صفحة الخدمة online-store + الأسعار | data/promises.json |  |
| `delivery-online-store` | مدة | من 15 إلى 20 يوم | صفحة الخدمة online-store + الأسعار | data/promises.json |  |
| `price-website-fix` | سعر | 500 جنيه | صفحة الخدمة website-fix + الأسعار | data/promises.json |  |
| `delivery-website-fix` | مدة | من 1 إلى 3 أيام | صفحة الخدمة website-fix + الأسعار | data/promises.json |  |
| `price-speed-up` | سعر | 800 جنيه | صفحة الخدمة speed-up + الأسعار | data/promises.json |  |
| `delivery-speed-up` | مدة | من 2 إلى 3 أيام | صفحة الخدمة speed-up + الأسعار | data/promises.json |  |
| `price-hosting-migration` | سعر | 700 جنيه | صفحة الخدمة hosting-migration + الأسعار | data/promises.json |  |
| `delivery-hosting-migration` | مدة | من 1 إلى 2 يوم | صفحة الخدمة hosting-migration + الأسعار | data/promises.json |  |
| `price-logo` | سعر | 2000 إلى 2500 جنيه | صفحة الخدمة logo + الأسعار | data/promises.json |  |
| `delivery-logo` | مدة | من 3 إلى 5 أيام | صفحة الخدمة logo + الأسعار | data/promises.json |  |
| `price-logo-identity` | سعر | 2000 إلى 3500 جنيه | صفحة الخدمة logo-identity + الأسعار | data/promises.json |  |
| `delivery-logo-identity` | مدة | من 10 إلى 14 يوم | صفحة الخدمة logo-identity + الأسعار | data/promises.json |  |
| `price-pdf-profile` | سعر | 1500 جنيه | صفحة الخدمة pdf-profile + الأسعار | data/promises.json |  |
| `delivery-pdf-profile` | مدة | من 4 إلى 6 أيام | صفحة الخدمة pdf-profile + الأسعار | data/promises.json |  |
| `price-social-10-designs` | سعر | 1500 جنيه | صفحة الخدمة social-10-designs + الأسعار | data/promises.json |  |
| `delivery-social-10-designs` | مدة | من 5 إلى 7 أيام | صفحة الخدمة social-10-designs + الأسعار | data/promises.json |  |
| `price-photo-retouch` | سعر | 50 جنيه | صفحة الخدمة photo-retouch + الأسعار | data/promises.json |  |
| `delivery-photo-retouch` | مدة | 24 ساعة لكل 20 صورة | صفحة الخدمة photo-retouch + الأسعار | data/promises.json |  |
| `price-reel-30s` | سعر | 450 جنيه | صفحة الخدمة reel-30s + الأسعار | data/promises.json |  |
| `delivery-reel-30s` | مدة | من 2 إلى 3 أيام | صفحة الخدمة reel-30s + الأسعار | data/promises.json |  |
| `price-reels-8` | سعر | 3200 جنيه | صفحة الخدمة reels-8 + الأسعار | data/promises.json |  |
| `delivery-reels-8` | مدة | من 10 إلى 14 يوم | صفحة الخدمة reels-8 + الأسعار | data/promises.json |  |
| `price-ad-30s` | سعر | 2000 جنيه | صفحة الخدمة ad-30s + الأسعار | data/promises.json |  |
| `delivery-ad-30s` | مدة | من 5 إلى 7 أيام | صفحة الخدمة ad-30s + الأسعار | data/promises.json |  |
| `price-video-editing` | سعر | 500 جنيه | صفحة الخدمة video-editing + الأسعار | data/promises.json |  |
| `delivery-video-editing` | مدة | من 2 إلى 4 أيام | صفحة الخدمة video-editing + الأسعار | data/promises.json |  |
| `price-social-management` | سعر | 4000 جنيه | صفحة الخدمة social-management + الأسعار | data/promises.json |  |
| `delivery-social-management` | مدة | شهر كامل | صفحة الخدمة social-management + الأسعار | data/promises.json |  |
| `price-ads-management` | سعر | 2500 جنيه | صفحة الخدمة ads-management + الأسعار | data/promises.json |  |
| `delivery-ads-management` | مدة | شهر كامل | صفحة الخدمة ads-management + الأسعار | data/promises.json |  |
| `price-company-8-10` | سعر | 15000 إلى 20000 جنيه | صفحة الخدمة company-8-10 + الأسعار | data/promises.json |  |
| `delivery-company-8-10` | مدة | من 12 إلى 18 يوم | صفحة الخدمة company-8-10 + الأسعار | data/promises.json |  |
| `price-personal-portfolio` | سعر | 6000 جنيه | صفحة الخدمة personal-portfolio + الأسعار | data/promises.json |  |
| `delivery-personal-portfolio` | مدة | من 5 إلى 7 أيام | صفحة الخدمة personal-portfolio + الأسعار | data/promises.json |  |
| `price-design-to-site` | سعر | 4000 جنيه | صفحة الخدمة design-to-site + الأسعار | data/promises.json |  |
| `delivery-design-to-site` | مدة | من 5 إلى 8 أيام | صفحة الخدمة design-to-site + الأسعار | data/promises.json |  |
| `price-store-50-200` | سعر | 25000 إلى 35000 جنيه | صفحة الخدمة store-50-200 + الأسعار | data/promises.json |  |
| `delivery-store-50-200` | مدة | من 20 إلى 28 يوم | صفحة الخدمة store-50-200 + الأسعار | data/promises.json |  |
| `price-booking-system` | سعر | 8000 جنيه | صفحة الخدمة booking-system + الأسعار | data/promises.json |  |
| `delivery-booking-system` | مدة | من 10 إلى 14 يوم | صفحة الخدمة booking-system + الأسعار | data/promises.json |  |
| `price-crm-inventory` | سعر | 15000 جنيه | صفحة الخدمة crm-inventory + الأسعار | data/promises.json |  |
| `delivery-crm-inventory` | مدة | من 18 إلى 25 يوم | صفحة الخدمة crm-inventory + الأسعار | data/promises.json |  |
| `price-google-business-profile` | سعر | 2000 جنيه | صفحة الخدمة google-business-profile + الأسعار | data/promises.json |  |
| `delivery-google-business-profile` | مدة | من 3 إلى 5 أيام | صفحة الخدمة google-business-profile + الأسعار | data/promises.json |  |
| `price-seo-monthly` | سعر | 3500 جنيه | صفحة الخدمة seo-monthly + الأسعار | data/promises.json |  |
| `delivery-seo-monthly` | مدة | شغل شهري، أول تقرير بعد 30 يوم | صفحة الخدمة seo-monthly + الأسعار | data/promises.json |  |
| `price-site-copywriting` | سعر | 1500 جنيه | صفحة الخدمة site-copywriting + الأسعار | data/promises.json |  |
| `delivery-site-copywriting` | مدة | من 4 إلى 6 أيام | صفحة الخدمة site-copywriting + الأسعار | data/promises.json |  |
| `price-social-page-setup` | سعر | 1500 جنيه | صفحة الخدمة social-page-setup + الأسعار | data/promises.json |  |
| `delivery-social-page-setup` | مدة | من 3 إلى 5 أيام | صفحة الخدمة social-page-setup + الأسعار | data/promises.json |  |
| `price-social-page-audit` | سعر | 2000 جنيه | صفحة الخدمة social-page-audit + الأسعار | data/promises.json |  |
| `delivery-social-page-audit` | مدة | من 4 إلى 6 أيام | صفحة الخدمة social-page-audit + الأسعار | data/promises.json |  |
| `price-replies-monthly` | سعر | 1500 جنيه | صفحة الخدمة replies-monthly + الأسعار | data/promises.json |  |
| `delivery-replies-monthly` | مدة | شغل شهري | صفحة الخدمة replies-monthly + الأسعار | data/promises.json |  |
| `price-excel-automation` | سعر | 2000 جنيه | صفحة الخدمة excel-automation + الأسعار | data/promises.json |  |
| `delivery-excel-automation` | مدة | من 5 إلى 8 أيام | صفحة الخدمة excel-automation + الأسعار | data/promises.json |  |
| `price-mobile-web-app` | سعر | 15000 إلى 25000 جنيه | صفحة الخدمة mobile-web-app + الأسعار | data/promises.json |  |
| `delivery-mobile-web-app` | مدة | من 15 إلى 20 يوم | صفحة الخدمة mobile-web-app + الأسعار | data/promises.json |  |
| `pkg-starter` | سعر | الباقة الأساسية 6,500 جنيه | الرئيسية + الأسعار + الطلب | _src/data/locales/ar.json |  |
| `pkg-growth` | سعر | باقة النمو 12,000 جنيه | الرئيسية + الأسعار + الطلب | _src/data/locales/ar.json |  |
| `pkg-pro` | سعر | الباقة الكاملة 20,000 جنيه | الرئيسية + الأسعار + الطلب | _src/data/locales/ar.json |  |
| `deposit` | دفع | مقدمة 50% والباقي عند التسليم | الأسعار + الأسئلة الشائعة + صفحة الطلب | _src/data/locales/ar.json |  |
| `payment-methods` | دفع | فودافون كاش · إنستاباي · اتصالات كاش | الفوتر + الطلب + الأسئلة | _src/data/locales/ar.json |  |
| `no-online-payment` | دفع | مفيش دفع أونلاين على الموقع | صفحة الطلب + الأسئلة | _src/data/locales/ar.json |  |
| `guarantee` | ضمان | ضمان 30 يوم على عيوب الشغل | الأسئلة الشائعة | _src/data/locales/ar.json |  |
| `free-revision` | تعديل | تعديل واحد مجاني بعد التسليم | خطوات العمل + الأسئلة | _src/data/locales/ar.json |  |
| `same-day-reply` | رد | الرد في ساعات العمل | تحت الهيرو + الأسئلة | _src/data/locales/ar.json |  |
| `agreement-signed` | إجراء | اتفاقية تنفيذ بتتوقع من الطرفين قبل بدء الشغل | خطوات العمل | _src/data/locales/ar.json |  |
| `ownership` | ملكية | الملفات والكود ملكك بعد آخر دفعة | الهيرو + الأسئلة | _src/data/locales/ar.json |  |
| `founding-offer` | عرض | عرض التأسيس (المذكور في صفحة العرض) | صفحة العرض + الرئيسية | _src/data/locales/ar.json |  |
| `followup-month` | مدة | شهر متابعة بعد التسليم (في صفحات الاتجاهات) | صفحات الاتجاهات ds/* | design/build.mjs |  |
| `support-3m` | مدة | دعم 3 شهور (في صفحات الاتجاهات) | صفحات الاتجاهات ds/* | design/build.mjs |  |
| `backup-before-edit` | إجراء | نسخة احتياطية قبل أي تعديل (في صفحات الاتجاهات) | صفحات الاتجاهات ds/* | design/build.mjs |  |
| `handover-video` | إجراء | شرح تسليم مسجّل بالفيديو (في صفحات الاتجاهات) | صفحات الاتجاهات ds/* | design/build.mjs |  |
| `two-revisions` | تعديل | جولتين تعديل (في صفحات الاتجاهات) | صفحات الاتجاهات ds/* | design/build.mjs |  |
| `bundle-start` | bundle | حزمة البداية: 2 خدمات بسعر مجمّع (لسه مش محدد) | صفحة الأسعار (لسه متعرضش) | data/promises.json |  |
| `bundle-growth` | bundle | حزمة النمو: 2 خدمات بسعر مجمّع (لسه مش محدد) | صفحة الأسعار (لسه متعرضش) | data/promises.json |  |
| `bundle-complete` | bundle | حزمة كاملة: 2 خدمات بسعر مجمّع (لسه مش محدد) | صفحة الأسعار (لسه متعرضش) | data/promises.json |  |
| `addon-pkg-a1` | سعر | رفع 50 منتج بالصور والأسعار — 3750 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a2` | سعر | ربط بوابة دفع إلكتروني — 6500 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a3` | سعر | ربط شركة شحن وتتبع الطلبات — 5500 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a4` | سعر | تصميم بانرات العروض الموسمية — 2250 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a5` | سعر | تقارير مبيعات شهرية — 2000 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a6` | سعر | تدريب فريقك على لوحة الإدارة — 2750 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a7` | سعر | تطبيق موبايل (PWA) — 7500 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `addon-pkg-a8` | سعر | نسخة إنجليزية كاملة — 5500 جنيه | الحاسبة (إضافات الباقات) | assets/js/v2-config.js (القيمة الحالية على الموقع، قبل قرار المستخدم) |  |
| `urgent-pct` | عرض | مستعجل +30% | الحاسبة (التسليم المستعجل) | assets/js/v2-config.js (القيمة الحالية على الموقع) |  |
| `urgent-normal-days` | مدة | تسليم عادي 5 أيام | الحاسبة | assets/js/v2-config.js (القيمة الحالية) |  |
| `urgent-urgent-days` | مدة | تسليم مستعجل 3 أيام | الحاسبة | assets/js/v2-config.js (القيمة الحالية) |  |

## ملاحظات
- أسعار ومدد الـ٣٢ خدمة مصدرها `data/promises.json` وبتتطبّق على `_src/data/services.json` بأمر `--sync`.
- أسعار الباقات وطرق الدفع والضمان والمقدمة لسه في `_src/data/locales/ar.json`، ومسجلة هنا لحد ما تتأكد — بعدها تتوحد في نفس الملف.
- بنود صفحات الاتجاهات (`ds/*`) مش في الموقع الحالي، ومسجلة هنا لأنها هتدخل مع الاتجاه المختار.

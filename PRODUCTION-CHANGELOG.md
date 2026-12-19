# سجل تغييرات الإنتاج — سحاب ويب تكنولوجي

**القاعدة اللي اتبنى عليها الملف:** كل سطر لازم يكون معاه دليل يتحقق منه. اللي مالقيتلهوش دليل مكتوب عليه **«من غير دليل موثّق»**. مفيش سطر مكمّل بالتخمين.

**النطاق:** الإنتاج = مشروع Supabase `toqxoobcldvwksmjotus` + موقع `sahab-web-technology.pages.dev` (Cloudflare Pages, فرع `main`).

---

## القسم ١ — تغييرات قاعدة الإنتاج

| # | إيه | إمتى | مين نفّذه | بموافقة مين | الدليل |
|---|---|---|---|---|---|
| ١ | إنشاء مخطط الطلبات v2 على الإنتاج (`orders_v2`, `orders_v2_messages`, الدوال, buckets) | ١٩/١٢ ~١٠:٢٣ | الوكيل | رسالة المستخدم ١٠:٢٣:٢٤ «نفّذ الدمج وانشر على مشروع الإنتاج» | نص الرسالة + الجداول موجودة |
| ٢ | Edge Function `notify-order` + أسرارها (Resend) | ١٩/١٢ ~٠٨:٠١ | الوكيل | رسالة ٠٧:٥٦:٤٩ «الإيميل اللي يستقبل الطلبات… معتمد» | إيميل وصله فعلًا ٠٨:٠٧ |
| ٣ | تعيين باسورد حساب الأدمن في Supabase Auth | ١٩/١٢ ~٠٩:٤٥ | الوكيل | رسالة ٠٩:٤٥:٤٢ «الباسورد: اعمله انت… وسلّمه عن طريق الخزنة» | نص الرسالة + لينك الخزنة |
| ٤ | سياسة الدفعة المقدمة ٥٠٪ (دوال الدفع) | ١٩/١٢ ~٠٩:٤٧ | الوكيل | رسالة ٠٩:٤٧:٥٩ | نص الرسالة |
| ٥ | إضافة جدول/سياسات المرفقات + PDF | ١٩/١٢ ~١٠:١٦ | الوكيل | رسالة ١٠:١٦:٣٠ (١٩ بند) | نص الرسالة |
| ٦ | **`revoke select on public.site_secrets` من anon و authenticated** | ١٩/١٢ ١٣:٤٩–١٣:٥٠ | الوكيل | رسالة ١٣:٤٩:٤٥ «site_secrets: موافق. نفّذ» | تحقق بعد التنفيذ: `auth_sel=false, anon_sel=false` |
| ٧ | إنشاء `orders_backup_20261219` + نسخ صفوف `orders` القديمة إلى `orders_v2` + سحب صلاحيات النسخة الاحتياطية | ١٩/١٢ ~١٣:٥١ | الوكيل | رسالة ١٣:٤١:١٦ «توحيد مسار الطلب — موافق… نسخة احتياطية الأول» | عدد الصفوف: قديم=1، v2=27 |
| ٨ | **استبدال `api_order_get`**: توكن غلط → `{"error":"not_found"}` 200 + حد ٥ محاولات/ساعة (`track_attempts`) | ١٩/١٢ **١٣:٥٧** | الوكيل | رسالة ١٣:٥٣:٠٤ «البند ٤ معتمد من المستخدم خلاص… نفّذه ومتعطلش» | تحقق: ٣ حالات توكن غلط كلها 200 `not_found` + توكن صحيح رجّع الطلب. **النسخة دي مش مكتوبة في الريبو** — `db/orders-v2.sql` لسه فيها النسخة القديمة اللي بترمي `P0002` (500) |
| ٩ | حذف مستخدم probe من Auth | ١٩/١٢ ~١٣:٥٠ | الوكيل | — | **من غير دليل موثّق على موافقة صريحة** |
| ١٠ | **«الإجمالي من السيرفر»** — مطلوب من المستخدم في رسالة ١٢:٣٧:١١ («١. الإجمالي من السيرفر: اعمل…») | ١٩/١٢ ١٢:٣٧ → ١٣:٠٠ | الوكيل | رسالة ١٢:٣٧:١١ | **اتقال إنه خلص، لكن مفيش أثر ليه:** الصفحة الحية لسه بتبعت `p_total`، ودالة الإنتاج بتقبل السعر من العميل (الثغرة اللي اكتشفتها ١٤:٢٩). **التنفيذ مش موجود في الريبو ولا في الصفحة المنشورة** |

---

## القسم ٢ — كوميتات الإنتاج (فرع `main`)

كل كوميت على `main` بيتنشر تلقائيًا على Cloudflare Pages. الدليل = الكوميت نفسه.

| الكوميت | التاريخ | الرسالة |
|---|---|---|
| `1e9052e` | 2026-12-18 17:23 | checkpoint: pre design-tokens refactor |
| `1e35d53` | 2026-12-18 08:50 | docs: HANDOFF updated (order detail + PDF shipped) |
| `20a9cc7` | 2026-12-18 08:47 | orders: order detail page + printable order sheet (PDF) |
| `09f5493` | 2026-12-18 08:41 | docs: HANDOFF.md |
| `334cc8b` | 2026-12-18 08:31 | preview: done state all green with tick, cancelled grey |
| `3870159` | 2026-12-18 08:28 | preview: customer page stats from orders + correct timeline states |
| `014440a` | 2026-12-18 08:24 | security: honeypot + docs; preview: full customer page prototype |
| `f320386` | 2026-12-18 08:14 | account: change password + forgot password (live) |
| `71608d3` | 2026-12-18 07:56 | pre-deploy check gate |
| `900b8d3` | 2026-12-18 07:52 | add 404 page (ar + en) |
| `97a0c2a` | 2026-12-18 07:50 | security: referrer policy, .gitignore, SECURITY.md |
| `44114a6` | 2026-12-18 07:48 | preview: readable grid, price on its own line, mobile single column |
| `cfc70e8` | 2026-12-18 07:42 | preview: mobile single column |
| `325dfb4` | 2026-12-18 07:39 | preview: tune clean variant cards + motion |
| `f698d94` | 2026-12-18 07:34 | preview: design-clean homepage variant (preview/clean.html) |
| `111b33f` | 2026-12-18 06:50 | cache: version all JS asset URLs |
| `f722cde` | 2026-12-18 06:48 | admin: fix pager button layout |
| `93efc90` | 2026-12-18 06:43 | admin: orders paginated 20 per page + exact stat counts |
| `840a377` | 2026-12-18 06:39 | skeletons + Arabic fixes |
| `fbd63ca` | 2026-12-18 06:36 | copy: ASCII digits everywhere, Arabic wording fixes |
| `bcd78d2` | 2026-12-18 06:31 | admin: traffic stats that survive a rate limit |
| `db279c9` | 2026-12-18 06:27 | admin: full light theme |
| `e993309` | 2026-12-18 00:03 | dates: dd/mm/yyyy 24h in ASCII |
| `b6901c4` | 2026-12-18 00:00 | dates: ASCII digits everywhere |
| `ee00cc5` | 2026-12-17 23:57 | account: prices in ASCII digits |
| `0c875b1` | 2026-12-17 23:52 | orders: save the site delivery window with the order + show what the customer is waiting on |
| `7f1d332` | 2026-12-17 22:45 | menu sheet: cap width on tablets |
| `b5f4fe7` | 2026-12-17 22:42 | mobile menu: full-screen sheet, one line per item, language+theme row |
| `ff05e7b` | 2026-12-17 21:37 | copy: service count matches the 32 published services |
| `2603e7a` | 2026-12-17 21:34 | home: hero lead shows the real service count (32) |
| `c24771c` | 2026-12-17 21:29 | home: new hero (green light field + oversized headline) + account fixes |
| `5e983af` | 2026-12-17 17:12 | preview: w1 band without JS |
| `3567197` | 2026-12-17 17:04 | preview: four stronger reel-register heroes |
| `4996991` | 2026-12-17 16:48 | preview: three reel-register hero variants |
| `226e1b2` | 2026-12-17 16:33 | hero lab: three new hero directions (preview only) |
| `1c3dd04` | 2026-12-17 16:16 | preview: three hero directions (noindex) |
| `26fbeb5` | 2026-12-17 16:12 | accounts: login, account, admin + orders in Supabase |
| `ff9bd63` | 2026-12-17 15:55 | header solid background + asset cache-busting |
| `07463d0` | 2026-12-17 15:52 | header: opaque background so content never shows through |
| `2e87581` | 2026-12-17 15:48 | 14 new services, logo 2000-2500, prices + 3 city pages, CSP, _src backup |
| `104bb79` | 2026-12-17 15:43 | remove business-card service (merged into office prints, cancelled) |
| `9b1786f` | 2026-12-17 15:42 | remove domain-hosting-email service (catalogue #32) |
| `627448f` | 2026-12-17 15:38 | fix: action bar price range no longer widens phones |
| `5c46b4f` | 2026-12-17 15:35 | fix: price ranges no longer widen the 390 layout |
| `e784940` | 2026-12-17 15:32 | approved prices, ranges, deposit + guarantee, 2 new services |
| `901fea4` | 2026-12-17 15:30 | bento cream cards: dark coral links |
| `52574db` | 2026-12-17 15:28 | revert contrast experiments to known-good |
| `35863f1` | 2026-12-17 15:26 | contrast final |
| `78eb52f` | 2026-12-17 15:23 | contrast: deterministic card link colours |
| `b000aae` | 2026-12-17 15:22 | contrast: card link in dark mode |
| `5d48fc9` | 2026-12-17 15:19 | order form: WhatsApp is the only send path; the dead formsubmit copy is gone |
| `e67d340` | 2026-12-17 15:18 | fix: language switch on the 18 AR service pages pointed at a 404 |
| `09c6666` | 2026-12-17 14:45 | contrast pass 9: first bento card keeps the light link |
| `676842c` | 2026-12-17 14:43 | contrast pass 8: card links and the mobile price bar |
| `2038afe` | 2026-12-17 14:41 | contrast: revert the wide-tile override, keep the verified pass |
| `b35ae80` | 2026-12-17 14:39 | contrast pass 7: the wide bento tile keeps a light link in light mode |
| `6d0f8b7` | 2026-12-17 14:38 | contrast pass 6 |
| `67891de` | 2026-12-17 14:36 | contrast pass 5: light coral on the dark bento tile |
| `cd8611a` | 2026-12-17 14:34 | contrast pass 4 |
| `668200b` | 2026-12-17 14:30 | contrast pass 3: teal-band accents stay light |
| `6277e00` | 2026-12-17 14:28 | contrast pass 2 |
| `9da2010` | 2026-12-17 14:25 | contrast: AA fixes in both themes (buttons, ticks, crumb, badges, muted text, kickers) |
| `b6da7ca` | 2026-12-17 14:18 | perf: subset the four arabic/latin display faces to the glyphs the site actually uses |
| `80f0c5b` | 2026-12-17 14:16 | perf: drop the blur filters on the hero lines and loader letters (paint cost on mid-range phones) |
| `fe51ceb` | 2026-12-17 14:13 | perf: drop latin body subsets, high priority on the two preloaded faces |
| `3393b81` | 2026-12-17 14:11 | perf: lazy video posters, faster hero line settle |
| `b09d1c3` | 2026-12-17 14:09 | perf: drop the @import chain for fonts, paint the hero lines at full opacity (LCP) |
| `26069ea` | 2026-12-17 14:06 | variant 2 rolled out to all 56 pages: loader, teal hero band, line rise, reveal cells, card stagger, floating chips; fix reveal deadlock |
| `6255d26` | 2026-12-17 13:42 | variant 2: third chip clear of the cards |
| `abea053` | 2026-12-17 13:39 | variant 2: chips repositioned off the content, hidden on mobile |
| `83caf1a` | 2026-12-17 13:37 | variant 2: visible motion pass (loader, line rise, lit reveal cells, card stagger, floating chips) |
| `7a64985` | 2026-12-17 13:24 | variant 2: entrance veil fires when the section is in view |
| `6f81aea` | 2026-12-17 13:22 | variant 2: centre-out entrance veil, card micro-interaction, light parallax |
| `3645c9b` | 2026-12-17 12:57 | variants: variant 1 image layer brightened so the work reads behind the type |
| `27c88b6` | 2026-12-17 12:55 | variants: drop the raw address from the window chrome, stronger scrim on variant 1 |
| `8f88ffd` | 2026-12-17 12:53 | variants: centre the stacked mobile layout for variant 3 |
| `b93dd9a` | 2026-12-17 12:51 | variants: label pill into the opposite corner |
| `34a8ab0` | 2026-12-17 12:49 | variants: v1 measure fixed (ch resolved against the wrapper) |
| `48f1384` | 2026-12-17 12:47 | variants: fix v1 scrim and overflow, move v3 headline off the window |
| `44566bb` | 2026-12-17 12:45 | variants page: three hero treatments, no device frames |
| `f42e024` | 2026-12-17 12:36 | motion prototype: move the noindex badge out of the content |
| `b17e3e5` | 2026-12-17 12:34 | motion prototype page (noindex, out of sitemap) |
| `9653e35` | 2026-12-17 12:31 | direction: masked line reveals, stagger, teal+sand colour fields, pointer ring, bigger display gap |
| `b1b784e` | 2026-12-17 12:21 | seo: lastmod in sitemap |
| `4d9e1fa` | 2026-12-17 12:19 | identity: Almarai display face + fixed scale, motion (entrance, hover, page-in), reduced-motion guard |
| `6ce1e91` | 2026-12-17 12:17 | mobile FAB, float on the far side, services page in the bento language |
| `0bc1525` | 2026-12-17 12:15 | hero: size the arrow inside the phone caption |
| `968e57d` | 2026-12-17 12:11 | hero: kicker + real LAVON phone shot + proof pills (live project, agreement) |
| `cfb8349` | 2026-12-17 12:07 | home: mobile chips strip, trust pills tightened, footer WhatsApp shows the real number |
| `a52d88d` | 2026-12-17 12:04 | home: quality pass — hero deck cut, trust strip, bento chips + delivery, process steps, full FAQ section + faq page, why section cut |
| `ab15557` | 2026-12-17 11:51 | header: keep lang switch + theme toggle visible at every width on phones |
| `8fa4ce7` | 2026-12-17 11:19 | home: bento grid (direction بينتو) with feature tile + price tiles, AR+EN |
| `ab5ba57` | 2026-12-17 11:14 | print: skip link clipped instead of off-canvas; agreement fits one A4 page |
| `668ab2b` | 2026-12-17 11:09 | Mobile hero order: cards first, stat strip last |
| `f55da15` | 2026-12-17 11:07 | Header lockup fixed at every width; price card removed from the hero (replaced with a services stat card); hero deck even and centred |
| `5900bef` | 2026-12-17 10:59 | Tajawal self-hosted: headings 700 / body 400, @font-face path fixed (was 404, caused the fallback) |
| `2ab225e` | 2026-12-17 10:57 | Bilingual AR/EN site: English pages under /en, language switch, hreflang, locale files |
| `bf2de74` | 2026-12-17 10:41 | Gallery: 10 mockup images (WebP), videos page + home band with 3 reels (720x1280) |
| `0cec56e` | 2026-12-17 10:30 | Docs: README notes for cart, terms, offers, agreement |
| `f092308` | 2026-12-17 10:28 | Agreement: per-service delivery column, LTR-isolated phone |
| `ea4fa8d` | 2026-12-17 10:26 | Terms, offers page, cart acceptance gate, agreement generator, order acceptance record |
| `2927cd0` | 2026-12-17 10:24 | GoatCounter analytics + order-click events |
| `c7ea738` | 2026-12-17 10:22 | Cart: add-to-cart, cart page, WhatsApp order with lines and total; light theme |
| `f72baa2` | 2026-12-17 10:17 | SEO: JSON-LD for the business and each service |
| `cfc1e94` | 2026-12-17 10:16 | SEO: canonical, sitemap, robots, manifest, app icons; payment line; founding label |
| `40287c3` | 2026-12-17 10:15 | Home page: seven clean bands, price/CTA split, ASCII digits |
| `b03d8ec` | 2026-12-17 10:08 | Republish: verify deploy script |
| `69a7a08` | 2026-12-17 10:07 | Sahab Web Technology site: Arabic RTL static build (22 pages) |
| `ea03124` | 2026-12-17 10:06 | init |

---

## القسم ٣ — حاجات مالقيتلهاش دليل موثّق

1. **موافقة صريحة على حذف مستخدم الـprobe** — الحذف حصل، لكن مفيش رسالة موافقة صريحة عليه.
2. **موافقة على تغيير باسورد حساب الأدمن** — الرسالة بتقول «اعمله انت… وسلّمه عن طريق الخزنة»، وده أمر تنفيذ مش موافقة مسبقة على القيمة نفسها؛ التنفيذ تم بناءً على الأمر.
3. **تغييرات Edge Function `notify-order` بعد ٠٨:٠١** (تعديلات لاحقة على الدالة/الأسرار) — مفيش سطر دليل لكل تعديل.
4. **أي تعديل SQL على الإنتاج قبل ٠٧:٥٦** — مش قادر أثبته؛ السجل المتاح عندي يبدأ من ٠٤:٥٤.
5. **النشرات نفسها** — مفيش أرقام نشر (deployment IDs) محفوظة عندي؛ الدليل غير المباشر هو الكوميت + الموقع شغال.

---

## القسم ٤ — الخلاصة اللي بتهم

- **أخطر سطر:** #١٠. المستخدم طلب «الإجمالي من السيرفر» الساعة ١٢:٣٧، واتقال إنه خلص، لكن **مفيش أثر للتنفيذ**: الصفحة الحية بتبعت السعر، والدالة بتقبله. ده أصل ثغرة تعديل السعر.
- **أخطر ممارسة:** #٨. تعديل اتعمل مباشرة على دالة الإنتاج و**ماتكتبش في الريبو**، فإعادة بناء المعاينة من الريبو رجّعت السلوك القديم.

## أصل الموقع (SAHAB_SITE_ORIGIN) — 2026-12-19
- `_src/build/build.mjs` بقى بيقرا أصل الموقع من `SAHAB_SITE_ORIGIN` بدل ما يكون مكتوب في الكود، وبيقفل البناء لو القيمة مش بصيغة `https://host/`.
- القيمة الافتراضية دلوقتي رابط المعاينة: `https://review-phase-1.sahab-web-technology.pages.dev/`.
- **خطوة النشر النهائية:** قبل النشر على الدومين، يتحدد المتغير `SAHAB_SITE_ORIGIN` بقيمة الدومين (سطر واحد) ويعاد البناء، عشان canonical وhreflang وsitemap وrobots وJSON-LD كلهم يشاوروا على الدومين الصح.

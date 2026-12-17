// بيانات الموقع — سحاب ويب تكنولوجي
export const BRAND = {
  name: "سحاب",
  full: "سحاب ويب تكنولوجي",
  latin: "Sahab Web Technology",
  wa: "201101329027",
  waUser: "+20 101 329 3027",
  year: "٢٠٢٦",
};

export const CATS = [
  { id: "web", title: "مواقع وبناء", note: "من صفحة واحدة لموقع كامل" },
  { id: "store", title: "متاجر وأنظمة", note: "تبيع وتدير من مكان واحد" },
  { id: "care", title: "استضافة وصيانة", note: "موقعك شغال وسريع" },
  { id: "brand", title: "هوية وتصميم", note: "شكل يفضل في الدماغ" },
  { id: "video", title: "فيديو وسوشيال", note: "ريلز وإعلانات تتحرك" },
];

export const SERVICES = [
  {
    slug: "landing-page", cat: "web", n: 1,
    name: "صفحة هبوط",
    short: "صفحة واحدة بتشرح خدمتك وتخلي الزائر يطلب.",
    price: 4500, unit: "", delivery: "٣–٥ أيام",
    forWho: "مناسبة لخدمة واحدة، أو عرض، أو حملة إعلانية بتوجّه الناس لصفحة.",
    includes: [
      "تصميم مخصوص على هوية شغلك، مش قالب جاهز",
      "نسخة موبايل ونسخة ديسكتوب",
      "زرار طلب أو فورم يوصل على واتساب",
      "تحميل سريع وتحسين أساسي لمحركات البحث",
      "الكود والملفات كاملة تبقى ملكك",
    ],
  },
  {
    slug: "website-5-pages", cat: "web", n: 2,
    name: "موقع ٥ صفحات",
    short: "موقع تعريفي كامل: مين إنت، بتعمل إيه، وإزاي يتواصلوا معاك.",
    price: 8000, unit: "", delivery: "٧–١٠ أيام",
    forWho: "للشركات والمحلات والأطباء والمكاتب اللي محتاجة حضور محترم على النت.",
    includes: [
      "٥ صفحات: رئيسية، عننا، خدمات، أعمال، تواصل",
      "تصميم عربي RTL بالكامل",
      "جاليري صور وفورم تواصل",
      "ربط بواتساب وحسابات السوشيال",
      "تسليم الكود والملفات",
    ],
  },
  {
    slug: "bilingual-website", cat: "web", n: 3,
    name: "موقع بلغتين",
    short: "عربي وإنجليزي في نفس الموقع، بزرار تبديل شغال في كل صفحة.",
    price: 14000, unit: "", delivery: "١٢–١٥ يوم",
    forWho: "للي بيشتغل مع عملاء من برة مصر أو شركات أجنبية.",
    includes: [
      "نسختين كاملتين: عربي وإنجليزي",
      "سويتش لغة في كل صفحة",
      "نفس التصميم والهوية على النسختين",
      "تحسين محركات البحث لكل لغة",
      "تسليم الكود والملفات",
    ],
  },
  {
    slug: "online-store", cat: "store", n: 4,
    name: "متجر لحد ٥٠ منتج",
    short: "متجر بيبيع وبيتعامل مع الطلبات من لوحة إدارة واحدة.",
    price: 15000, unit: "", delivery: "١٥–٢٠ يوم",
    forWho: "للمحلات اللي عايزة تعرض منتجاتها وتستقبل طلبات من غير ما تدفع عمولة لحد.",
    includes: [
      "صفحة منتج وسلة وإتمام طلب",
      "لوحة إدارة للمنتجات والطلبات والمخزون",
      "لحد ٥٠ منتج بأقسام وصور",
      "الطلب يوصل واتساب أو على نموذج",
      "تدريب نص ساعة على إدارة المتجر",
    ],
  },
  {
    slug: "domain-hosting-email", cat: "care", n: 5,
    name: "دومين واستضافة وإيميل",
    short: "اسم موقعك، مساحة تشغيله، وإيميل باسم الدومين.",
    price: 1000, unit: "/سنة", delivery: "١–٢ يوم",
    forWho: "لأي موقع جاهز محتاج ينزل على النت باسمه.",
    includes: [
      "دومين .com لمدة سنة",
      "استضافة لمدة سنة",
      "إيميل باسم الدومين",
      "شهادة SSL (https) وتأمين الموقع",
      "تركيب الموقع على الاستضافة واختباره",
    ],
  },
  {
    slug: "website-fix", cat: "care", n: 6,
    name: "إصلاح موقع",
    short: "موقع واقف أو بايظ أو صفحاته مش بتفتح؟ بنرجعها شغالة.",
    price: 500, unit: "", delivery: "١–٣ أيام",
    forWho: "لموقع موجود فيه مشكلة بتمنع الناس إنها تستخدمه.",
    includes: [
      "مراجعة كاملة للموقع",
      "إصلاح الأخطاء الظاهرة",
      "إصلاح الروابط والصور المكسورة",
      "تقرير باللي اتصلح واللي لسه محتاج شغل",
    ],
  },
  {
    slug: "speed-up", cat: "care", n: 7,
    name: "تحسين سرعة",
    short: "الموقع بياخد وقت يفتح؟ بنخليه يفتح بسرعة على الموبايل.",
    price: 800, unit: "", delivery: "٢–٣ أيام",
    forWho: "لموقع شغال بس بطيء، والزوار بيسيبوه قبل ما يحمّل.",
    includes: [
      "قياس السرعة قبل وبعد",
      "ضغط الصور وتقليل الملفات",
      "تحسين التحميل على الموبايل",
      "تقرير بالنتيجة بالأرقام",
    ],
  },
  {
    slug: "hosting-migration", cat: "care", n: 8,
    name: "نقل استضافة",
    short: "ننقل موقعك لاستضافة تانية من غير ما يقع ولا يوم.",
    price: 700, unit: "", delivery: "١–٢ يوم",
    forWho: "للي استضافته بطيئة أو غالية أو خلص اشتراكها.",
    includes: [
      "نقل الموقع والدومين",
      "نقل قواعد البيانات والإيميلات",
      "اختبار كل الصفحات بعد النقل",
      "متابعة ٣ أيام بعد النقل",
    ],
  },
  {
    slug: "logo", cat: "brand", n: 9,
    name: "لوجو",
    short: "شعار بسيط بيفضل في الدماغ، وبيشتغل على أي مقاس.",
    price: 1200, unit: "", delivery: "٣–٥ أيام",
    forWho: "لأي مشروع جديد لسه بيبدأ، أو قديم محتاج شكل يليق بيه.",
    includes: [
      "٣ اتجاهات تصميم تختار من بينها",
      "نسخة نهائية + تعديلين",
      "٤ صيغ ملفات: SVG و EPS و PNG شفاف و PDF",
      "نسخة للمقاسات الصغيرة والأفاتار",
      "ملفات مفتوحة تبقى ملكك",
    ],
  },
  {
    slug: "logo-identity", cat: "brand", n: 10,
    name: "لوجو + هوية كاملة",
    short: "شعار وألوان وخطوط وقوالب، كل حاجة بشكل واحد.",
    price: 6000, unit: "", delivery: "١٠–١٤ يوم",
    forWho: "لبراند عايز يبان متسق في كل حتة: السوشيال، المطبوعات، والموقع.",
    includes: [
      "لوجو كامل بكل صيغه",
      "الألوان والخطوط الرسمية",
      "كارت وورق ومطبوعات أساسية",
      "قوالب سوشيال جاهزة",
      "دليل هوية PDF",
    ],
  },
  {
    slug: "business-card", cat: "brand", n: 11,
    name: "كارت شخصي",
    short: "كارت وجهين جاهز للمطبعة.",
    price: 400, unit: "", delivery: "٢–٣ أيام",
    forWho: "لأي حد بيقابل عملاء وبيحتاج يسيب حاجة بإيده.",
    includes: [
      "تصميم وجهين على هويتك",
      "ملف جاهز للطباعة بحدود القص",
      "نسخة للطباعة المنزلية",
      "تعديل واحد",
    ],
  },
  {
    slug: "pdf-profile", cat: "brand", n: 12,
    name: "بروفايل PDF",
    short: "ملف تعريفي مرتّب تبعته لأي عميل من غير ما تشرح كتير.",
    price: 1500, unit: "", delivery: "٤–٦ أيام",
    forWho: "للشركات والمقاولين والخدمات اللي بتقدم عروض على عملاء.",
    includes: [
      "لحد ٨ صفحات",
      "تصميم على هويتك",
      "نسخة PDF للواتساب ونسخة للطباعة",
      "تعديلين",
    ],
  },
  {
    slug: "social-10-designs", cat: "brand", n: 13,
    name: "١٠ تصاميم سوشيال",
    short: "عشرة بوستات بشكل واحد متناسق، جاهزة للنشر.",
    price: 1500, unit: "", delivery: "٥–٧ أيام",
    forWho: "لصفحة عايزة تنزل بانتظام من غير ما تبدأ من الصفر كل مرة.",
    includes: [
      "١٠ تصميمات بمقاس ١٠٨٠×١٠٨٠",
      "ستايل واحد متناسق",
      "نص جاهز لكل بوست",
      "الملفات المفتوحة",
    ],
  },
  {
    slug: "photo-retouch", cat: "brand", n: 14,
    name: "تحسين صور",
    short: "صور منتجاتك تطلع نضيفة وجاهزة للسوشيال والموقع.",
    price: 50, unit: "/صورة", delivery: "٢٤ ساعة لكل ٢٠ صورة",
    forWho: "لمحلات ومنتجات صورها بالموبايل ومحتاجة تبان أحسن.",
    includes: [
      "قص وتنظيف الخلفية",
      "تصحيح الألوان والإضاءة",
      "مقاس جاهز للسوشيال والموقع",
      "تسليم قبل/بعد",
    ],
  },
  {
    slug: "reel-30s", cat: "video", n: 15,
    name: "ريل ٣٠ ثانية",
    short: "ريل بصوت مصري طبيعي وكابشن متزامن مع الكلام.",
    price: 450, unit: "", delivery: "٢–٣ أيام",
    forWho: "لصفحة عايزة تتحرك وتوصل لناس أكتر من البوستات.",
    includes: [
      "سكريبت + فويس أوفر مصري",
      "مونتاج بمقاس ١٠٨٠×١٩٢٠",
      "كابشن متزامن مع الصوت بالمللي",
      "موسيقى مناسبة",
      "الملف جاهز للنشر",
    ],
  },
  {
    slug: "reels-8", cat: "video", n: 16,
    name: "٨ ريلز",
    short: "باقة ريلز كاملة بنفس الهوية، تسليم على أسبوعين.",
    price: 3200, unit: "", delivery: "١٠–١٤ يوم",
    forWho: "لصفحة عايزة تنزل بانتظام وتثبت في الدماغ.",
    includes: [
      "٨ ريلز بنفس الهوية",
      "سكريبتات وأفكار",
      "فويس أوفر لكل ريل",
      "تسليم أسبوعي (٢ كل أسبوع)",
    ],
  },
  {
    slug: "ad-30s", cat: "video", n: 17,
    name: "إعلان ٣٠ ثانية",
    short: "إعلان جاهز للحملات، بثلاث مقاسات.",
    price: 2000, unit: "", delivery: "٥–٧ أيام",
    forWho: "للي بيعلن على فيسبوك أو إنستجرام أو يوتيوب.",
    includes: [
      "سكريبت إعلاني",
      "مونتاج وتصحيح ألوان",
      "صوت وموسيقى",
      "٣ مقاسات: ريل، سكوير، يوتيوب",
      "نسخة من غير صوت للنصوص",
    ],
  },
  {
    slug: "video-editing", cat: "video", n: 18,
    name: "مونتاج",
    short: "عندك فيديو خام؟ بنطلّعه جاهز للنشر.",
    price: 500, unit: "", priceFrom: true, delivery: "٢–٤ أيام",
    forWho: "لأي حد عنده تسجيل ومحتاج مونتاج نظيف.",
    includes: [
      "ترتيب وقص",
      "تصحيح ألوان وصوت",
      "إضافة نصوص ولوجو",
      "مقاس الريل أو يوتيوب",
    ],
  },
];

export const WORK = [
  {
    id: "lavon", art: "dash", badge: "real", badgeText: "شغل حقيقي — شغال دلوقتي",
    title: "LAVON — متجر مجوهرات",
    text: "متجر كامل عربي/إنجليزي: منتجات وأقسام، سلة وطلب، ولوحة إدارة للطلبات والمخزون. من تطويرنا.",
    link: "https://lavon-19bfd.containers.snapdeploy.app", linkText: "شوف المشروع",
  },
  {
    id: "wesh", art: "palette", badge: "client", badgeText: "شغل عميل",
    title: "وش الصبح — هوية بصرية",
    text: "لوجو وهوية لمخبز منزلي: شعار، ألوان، خطوط، وملفات جاهزة للطباعة واللافتة.",
  },
  {
    id: "reel", img: "reel.webp", art: "reel", badge: "demo", badgeText: "نموذج توضيحي",
    title: "ريل ٣٠ ثانية",
    text: "سكريبت وصوت مصري وكابشن متزامن مع الكلام، كانفس واحد من غير قطع.",
  },
  {
    id: "landing", img: "landing.webp", art: "landing", badge: "demo", badgeText: "نموذج توضيحي",
    title: "صفحة هبوط لخدمة",
    text: "صفحة واحدة: الخدمة فوق، التفاصيل في النص، والطلب في الآخر.",
  },
  {
    id: "store", img: "store.webp", art: "store", badge: "demo", badgeText: "نموذج توضيحي",
    title: "متجر ملابس",
    text: "أقسام ومنتجات وصفحة منتج وسلة، بشكل بسيط بيوصل للشراء بسرعة.",
  },
  {
    id: "social", img: "social.webp", art: "social", badge: "demo", badgeText: "نموذج توضيحي",
    title: "١٠ تصاميم سوشيال",
    text: "شكل واحد متناسق ينزل كل يوم من غير ما تحس إنه مكرر.",
  },
  {
    id: "card", img: "card.webp", art: "biz", badge: "demo", badgeText: "نموذج توضيحي",
    title: "كارت شخصي",
    text: "كارت وجهين على الهوية، ملف جاهز للمطبعة بحدود قص.",
  },
  {
    id: "identity", img: "identity.webp", art: "palette", badge: "demo", badgeText: "نموذج توضيحي",
    title: "لوجو وهوية بصرية",
    text: "شعار وألوان وخطوط، وكل حاجة بتطلع من نفس الهوية على المطبوعات والسوشيال.",
  },
  {
    id: "five-page", img: "five-page.webp", art: "landing", badge: "demo", badgeText: "نموذج توضيحي",
    title: "موقع 5 صفحات",
    text: "موقع تعريفي كامل: رئيسية، عننا، خدمات، أعمال، وتواصل — عربي RTL من الأول للآخر.",
  },
  {
    id: "product", img: "product.webp", art: "store", badge: "demo", badgeText: "نموذج توضيحي",
    title: "صفحة منتج لمتجر",
    text: "صورة وسعر ومقاسات وزرار شراء، وكل حاجة الزائر محتاجها عشان يقرر من غير ما يسأل.",
  },
  {
    id: "retouch", img: "retouch.webp", art: "social", badge: "demo", badgeText: "نموذج توضيحي",
    title: "تحسين صور المنتجات",
    text: "قص وتنظيف خلفية وتصحيح ألوان، والصور تطلع جاهزة للسوشيال والموقع.",
  },
  {
    id: "mobile-landing", img: "mobile-landing.webp", art: "landing", badge: "demo", badgeText: "نموذج توضيحي",
    title: "صفحة هبوط للموبايل",
    text: "نسخة الموبايل من صفحة الهبوط: نفس الرسالة في شاشة صغيرة، وزرار الطلب في مكانه الصح.",
  },
];


export const HOME_SERVICES = ["landing-page", "website-5-pages", "online-store", "logo-identity", "reel-30s", "website-fix", "logo", "social-10-designs"];

export const VIDEOS = [
  {
    id: "store", file: "store.mp4", poster: "store-poster.webp",
    title: "ريل متجر إلكتروني",
    text: "منتج وسعر وطلب في 30 ثانية، بصوت مصري وكابشن متزامن.",
  },
  {
    id: "system", file: "system.mp4", poster: "system-poster.webp",
    title: "ريل نظام إدارة",
    text: "بنوضح فيه إزاي النظام بيجمع الطلبات في شاشة واحدة.",
  },
  {
    id: "landing", file: "landing.mp4", poster: "landing-poster.webp",
    title: "ريل صفحة هبوط",
    text: "صفحة واحدة بتشرح الخدمة وتخلي الزائر يطلب — في ريل قصير.",
  },
];

/* ---------- English copy for the same records ---------- */
export const CATS_EN = {
  web: "Websites & build",
  store: "Stores & systems",
  care: "Hosting & maintenance",
  brand: "Identity & design",
  video: "Video & social",
};

export const WORK_EN = {
  lavon: {
    badgeText: "Real work — live now",
    title: "LAVON — jewellery store",
    text: "A full Arabic/English store: products and categories, cart and checkout, and an admin panel for orders and stock. Built by us.",
    linkText: "See the project",
  },
  wesh: {
    badgeText: "Client work",
    title: "Wesh El Sobh — visual identity",
    text: "Logo and identity for a home bakery: mark, colours, typefaces, and files ready for print and signage.",
  },
  reel: {
    badgeText: "Sample",
    title: "30-second reel",
    text: "Script, Egyptian voice and captions synced to the speech, one canvas with no cuts.",
  },
  landing: {
    badgeText: "Sample",
    title: "Service landing page",
    text: "One page: the service up top, the details in the middle, the order at the end.",
  },
  store: {
    badgeText: "Sample",
    title: "Clothing store",
    text: "Categories, products, a product page and a cart, kept simple so people reach checkout fast.",
  },
  social: {
    badgeText: "Sample",
    title: "10 social designs",
    text: "One consistent look that posts every day without feeling repeated.",
  },
  card: {
    badgeText: "Sample",
    title: "Business card",
    text: "Two-sided card on the identity, print-ready with bleed marks.",
  },
  identity: {
    badgeText: "Sample",
    title: "Logo and visual identity",
    text: "Mark, colours and typefaces, everything coming out of the same identity across print and social.",
  },
  "five-page": {
    badgeText: "Sample",
    title: "5-page website",
    text: "A complete profile site: home, about, services, work and contact, Arabic RTL end to end.",
  },
  product: {
    badgeText: "Sample",
    title: "Store product page",
    text: "Image, price, sizes and a buy button, everything a visitor needs to decide without asking.",
  },
  retouch: {
    badgeText: "Sample",
    title: "Product photo cleanup",
    text: "Crop, background cleanup and colour correction, with the images ready for social and the site.",
  },
  "mobile-landing": {
    badgeText: "Sample",
    title: "Mobile landing page",
    text: "The mobile version of the landing page: the same message on a small screen, with the order button where it belongs.",
  },
};

export const VIDEOS_EN = {
  store: { title: "E-commerce store reel", text: "Product, price and order in 30 seconds, with an Egyptian voice and synced captions." },
  system: { title: "Management system reel", text: "We show how the system pulls the orders into one screen." },
  landing: { title: "Landing page reel", text: "One page that explains the service and moves the visitor to order, in a short reel." },
};

export const UNITS_EN = { "": "", "/سنة": "/year", "/صورة": "/image", "/شهر": "/mo" };

// يبني صفحات معاينة الاتجاهات (٣ اتجاهات × عربي/إنجليزي) في /ds.
// التشغيل: node design/build.mjs
import fs from "node:fs";
import path from "node:path";
const ROOT = process.env.SAHAB_ROOT || path.resolve(process.cwd());
const OUT = path.join(ROOT, "ds");
fs.mkdirSync(OUT, { recursive: true });

const ic = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
  price: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 2 3 2 3 .9 3 2-1.3 2-3 2c-1.3 0-2.4-.5-3-1.5"/><path d="M12 6v12"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2 2M14 9l2 2"/></svg>',
  web: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16l-1.5 12.5a2 2 0 01-2 1.5H7.5a2 2 0 01-2-1.5L4 7z"/><path d="M9 7a3 3 0 016 0"/></svg>',
  brand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  seo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  care: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z"/><path d="M9.5 12.5l2 2 3.5-4"/></svg>',
  video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 11l6-3v8l-6-3z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-8.6 15L2 22l5.1-1.3A10 10 0 1012 2zm0 18a8 8 0 01-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1112 20zm4.5-5.8c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 01-3.2-2.8c-.1-.2 0-.4.1-.5l.6-.7c.1-.2.1-.3 0-.5l-.7-1.6c-.1-.3-.3-.3-.5-.3h-.5c-.2 0-.5.1-.7.4-.3.3-.8.9-.8 1.9s.8 2 .9 2.1c.1.2 1.6 2.6 4 3.5 2 .8 2.4.7 2.8.6.5 0 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1z"/></svg>',
};

const C = {
  ar: {
    dir: "rtl", lang: "ar", font: "ar",
    brand: "سحاب", brandSub: "سحاب ويب تكنولوجي",
    nav: ["الخدمات", "الأسعار", "كيف نعمل", "الأسئلة"],
    navHref: ["#services", "#pricing", "#steps", "#faq"],
    ctaTop: "اطلب الآن", ctaWa: "واتساب",
    heroBadge: "تسليم في موعد مكتوب",
    heroH: "موقع بيبيع شغلك، مش بس بيتكلم عنه.",
    heroP: "بنبني مواقع ومتاجر وهويات بصرية للشركات والمحلات والأفراد. سعر معلن من الأول، اتفاقية مكتوبة، والملفات ملكك في الآخر.",
    heroCta: "اطلب خدمتك", heroCta2: "كلّمنا على واتساب",
    heroNote: "الأسعار بالجنيه المصري · الرد في نفس اليوم",
    media: "مساحة محجوزة لصورة أو معرض الشغل — تتحدد بعد اختيار الاتجاه",
    trust: [
      ["price", "سعر معلن", "السعر على الموقع هو السعر، مفيش مفاجآت بعد كده."],
      ["doc", "اتفاقية مكتوبة", "نطاق الشغل والمدة والتسليم مكتوبين قبل ما نبدأ."],
      ["key", "ملكية كاملة", "الكود والملفات والحسابات بتتحول باسمك في الآخر."],
    ],
    svcEye: "الخدمات", svcH: "كل خدمة بنتيجتها", svcP: "مش بنبيع ساعات شغل — بنبيع نتيجة تقدر تشوفها.",
    services: [
      ["web", "مواقع", "موقع تعريفي أو صفحة هبوط بتشرح خدمتك وتخلي الزائر يطلب.", "موقع يفتح بسرعة على الموبايل"],
      ["store", "متاجر إلكترونية", "متجر بمنتجاتك ودفع وشحن، تديره بنفسك من غير مبرمج.", "متجر بيستقبل أوردرات من أول يوم"],
      ["brand", "هوية بصرية", "لوجو وألوان وخطوط وقواعد استخدام تخلّي شكلك ثابت في كل مكان.", "هوية جاهزة للطباعة والسوشيال"],
      ["seo", "تحسين محركات البحث", "بنظّف الصفحات تقنيًا ونكتب المحتوى اللي الناس بتدوّر عليه فعلًا.", "ظهور في نتايج جوجل بكلمات مستهدفة"],
      ["care", "استضافة وصيانة", "استضافة ونسخ احتياطي وتحديثات ومراقبة، وموقعك شغال.", "موقع مستقر ومن غير انقطاع"],
      ["video", "فيديو وسوشيال", "محتوى قصير ومنشورات متسقة مع الهوية على مدار الشهر.", "حضور منتظم من غير ما تفكر فيه"],
    ],
    svcMore: "اعرف أكتر",
    pkgEye: "الباقات", pkgH: "باقات بسعر واضح", pkgP: "اختار اللي على مقاس شغلك — وتقدر تزوّد أي حاجة بعدين.",
    packages: [
      { name: "البداية", price: "6,500", unit: "جنيه · مرة واحدة", desc: "لحد واحد بيبدأ ويحتاج حضور محترم بسرعة.",
        items: ["صفحة هبوط أو موقع 3 صفحات", "تصميم على الموبايل أولاً", "نموذج طلب + واتساب", "تسليم من 5 إلى 7 أيام"], star: false },
      { name: "النمو", price: "12,000", unit: "جنيه · مرة واحدة", desc: "لشغل بيكبر ومحتاج موقع كامل بلغتين.",
        items: ["موقع 5 صفحات عربي وإنجليزي", "تحسين أساسي لمحركات البحث", "ربط التحليلات والعدادات", "شهر متابعة بعد التسليم"], star: true, flag: "الأكثر طلبًا" },
      { name: "الكاملة", price: "20,000", unit: "جنيه · مرة واحدة", desc: "لشركة عايزة موقع + هوية + محتوى مع بعض.",
        items: ["موقع كامل + هوية بصرية", "كتابة المحتوى الأساسي", "خطة سوشيال لشهر", "دعم 3 شهور"], star: false },
    ],
    pkgCta: "اختار الباقة",
    cmpEye: "مقارنة", cmpH: "إيه اللي في كل باقة", cmpP: "المقارنة دي نفس اللي في الاتفاقية — مفيش بنود مخفية.",
    cmpCols: ["البند", "البداية", "النمو", "الكاملة"],
    cmpRows: [
      ["عدد الصفحات", "3", "5", "حسب الاتفاق"],
      ["لغتين", "—", "✓", "✓"],
      ["هوية بصرية", "—", "—", "✓"],
      ["تحسين محركات البحث", "أساسي", "كامل", "كامل"],
      ["متابعة بعد التسليم", "أسبوع", "شهر", "3 شهور"],
      ["ملكية الملفات", "✓", "✓", "✓"],
    ],
    incEye: "المشمول", incH: "كل باقة فيها ده كمان", 
    inc: ["سعر ثابت مكتوب في الاتفاقية", "تسليم في موعد متفق عليه", "نسخة احتياطية قبل أي تعديل", "شرح تسليم مسجّل بالفيديو", "ملفات المصدر كاملة"],
    stepsEye: "كيف نعمل", stepsH: "٤ خطوات من أول رسالة للتسليم",
    steps: [
      ["كلّمنا", "تبعت الخدمة والميزانية والموعد، ونرد في نفس اليوم بأسئلة قليلة."],
      ["عرض واتفاقية", "سعر ومدة ونطاق مكتوبين. تدفع المقدمة ونبدأ."],
      ["تنفيذ ومراجعة", "بتشوف نسخة شغالة على لينك، وتعلّق، وبنعدّل جولتين."],
      ["تسليم وملكية", "الملفات والحسابات باسمك، ومتابعة بعد التسليم."],
    ],
    faqEye: "الأسئلة", faqH: "أسئلة بتتكرر",
    faq: [
      ["السعر نهائي؟", "السعر المعلن للباقة ثابت. أي إضافة بتتكتب في الاتفاقية بسعرها قبل التنفيذ."],
      ["بتسلموا في الموعد؟", "الموعد مكتوب في الاتفاقية، ولو حصل تأخير من ناحيتنا بتعرف قبلها بمدة."],
      ["الملفات بتبقى ملكي؟", "أيوه — الكود والتصميم والحسابات بتتحول باسمك بعد التسليم النهائي."],
      ["بتشتغلوا بأي طريقة دفع؟", "تحويل بنكي أو محفظة إلكترونية، ومقسمة مقدمة وباقي عند التسليم."],
      ["وبعد التسليم؟", "كل باقة فيها فترة متابعة مكتوبة. بعدها في باقة صيانة شهرية اختيارية."],
    ],
    ctaH: "عندك فكرة؟ خلّينا نبدأ.", ctaP: "ابعت تفاصيل شغلك وهنرد بسعر ومدة مكتوبين.",
    ctaBtn: "اطلب الآن", ctaWa: "واتساب",
    footAbout: "بنبني مواقع ومتاجر وهويات بصرية للشركات والمحلات والأفراد. شغل نظيف، موبايل أولاً، وكل ملفاتك تبقى ملكك.",
    footCols: [["الموقع", ["الخدمات", "الأسعار", "الأسئلة", "اطلب"]], ["قانوني", ["شروط الخدمة", "سياسة الخصوصية", "سياسة الاسترداد"]]],
    footNote: "الأسعار بالجنيه المصري · بنأكد السعر والمدة على واتساب قبل بدء الشغل.",
    rights: "© 2026 سحاب ويب تكنولوجي — كل الحقوق محفوظة.",
    made: "اتعمل بعناية في مصر",
    gallery: ["معرض الشغل — مساحة محجوزة", "صور المشاريع — مساحة محجوزة", "شعارات العملاء — مساحة محجوزة"],
    sticky1: "اطلب الآن", sticky2: "واتساب",
    themeToggle: "الوضع الفاتح", themeToggleDark: "الوضع الغامق",
  },
  en: {
    dir: "ltr", lang: "en", font: "en",
    brand: "Sahab", brandSub: "Sahab Web Technology",
    nav: ["Services", "Pricing", "How it works", "FAQ"],
    navHref: ["#services", "#pricing", "#steps", "#faq"],
    ctaTop: "Order now", ctaWa: "WhatsApp",
    heroBadge: "Delivery date in writing",
    heroH: "A website that sells your work, not just describes it.",
    heroP: "We build websites, online stores and brand identities for companies, shops and individuals. A published price, a written agreement, and every file handed over to you.",
    heroCta: "Order your service", heroCta2: "Talk on WhatsApp",
    heroNote: "Prices in Egyptian pounds · Same-day reply",
    media: "Reserved space for a photo or work gallery — decided after the direction is chosen",
    trust: [
      ["price", "Published price", "The price on the site is the price. No surprises later."],
      ["doc", "Written agreement", "Scope, timeline and delivery written down before we start."],
      ["key", "Full ownership", "Code, files and accounts are transferred to your name at the end."],
    ],
    svcEye: "Services", svcH: "Every service has an outcome", svcP: "We don't sell hours — we sell a result you can check.",
    services: [
      ["web", "Websites", "A company site or landing page that explains your service and gets the visitor to order.", "A site that loads fast on mobile"],
      ["store", "Online stores", "A store with your products, payment and shipping that you run yourself.", "Orders arriving from day one"],
      ["brand", "Brand identity", "Logo, colours, type and usage rules that keep you consistent everywhere.", "An identity ready for print and social"],
      ["seo", "Search optimisation", "We clean the technical side and write the content people actually search for.", "Ranking for targeted keywords"],
      ["care", "Hosting & care", "Hosting, backups, updates and monitoring, with your site staying up.", "A stable site with no downtime"],
      ["video", "Video & social", "Short-form content and posts that stay on brand through the month.", "A steady presence you don't chase"],
    ],
    svcMore: "Learn more",
    pkgEye: "Packages", pkgH: "Packages with clear pricing", pkgP: "Pick what fits your work — add anything later.",
    packages: [
      { name: "Start", price: "6,500", unit: "EGP · one time", desc: "For one person starting out and needing a credible presence fast.",
        items: ["Landing page or 3-page site", "Mobile-first design", "Order form + WhatsApp", "Delivery in 5–7 days"], star: false },
      { name: "Growth", price: "12,000", unit: "EGP · one time", desc: "For a business that is growing and needs a full bilingual site.",
        items: ["5 pages, Arabic and English", "Core search optimisation", "Analytics and counters wired", "One month of follow-up"], star: true, flag: "Most chosen" },
      { name: "Complete", price: "20,000", unit: "EGP · one time", desc: "For a company wanting site, identity and content together.",
        items: ["Full site + brand identity", "Core content written", "One month of social planning", "3 months of support"], star: false },
    ],
    pkgCta: "Choose this package",
    cmpEye: "Comparison", cmpH: "What each package includes", cmpP: "This is the same table as in the agreement — no hidden lines.",
    cmpCols: ["Item", "Start", "Growth", "Complete"],
    cmpRows: [
      ["Pages", "3", "5", "As agreed"],
      ["Two languages", "—", "✓", "✓"],
      ["Brand identity", "—", "—", "✓"],
      ["Search optimisation", "Basic", "Full", "Full"],
      ["Follow-up after delivery", "1 week", "1 month", "3 months"],
      ["File ownership", "✓", "✓", "✓"],
    ],
    incEye: "Included", incH: "Every package also includes",
    inc: ["A fixed price written in the agreement", "Delivery on the agreed date", "A backup before any change", "A recorded handover walkthrough", "All source files"],
    stepsEye: "How it works", stepsH: "Four steps from first message to handover",
    steps: [
      ["Get in touch", "Send the service, budget and date. We reply the same day with a few questions."],
      ["Quote and agreement", "Price, timeline and scope in writing. You pay the deposit and we start."],
      ["Build and review", "You see a working copy on a link, leave notes, and we do two rounds of changes."],
      ["Handover and ownership", "Files and accounts go into your name, with follow-up after delivery."],
    ],
    faqEye: "FAQ", faqH: "Questions that come up",
    faq: [
      ["Is the price final?", "The published package price is fixed. Any addition is written into the agreement with its price before work starts."],
      ["Do you deliver on time?", "The date is in the agreement, and if anything slips on our side you hear about it in advance."],
      ["Do I own the files?", "Yes — code, design and accounts are transferred to your name after final delivery."],
      ["How do payments work?", "Bank transfer or e-wallet, split into a deposit and the rest on delivery."],
      ["What happens after delivery?", "Every package includes a written follow-up period. After that, optional monthly care."],
    ],
    ctaH: "Got an idea? Let's start.", ctaP: "Send the details and we reply with a written price and timeline.",
    ctaBtn: "Order now", ctaWa: "WhatsApp",
    footAbout: "We build websites, online stores and brand identities for companies, shops and individuals. Clean work, mobile first, and every file yours.",
    footCols: [["Site", ["Services", "Pricing", "FAQ", "Order"]], ["Legal", ["Terms", "Privacy", "Refund policy"]]],
    footNote: "Prices in Egyptian pounds · We confirm price and timeline on WhatsApp before work starts.",
    rights: "© 2026 Sahab Web Technology — all rights reserved.",
    made: "Made with care in Egypt",
    gallery: ["Work gallery — reserved space", "Project photos — reserved space", "Client logos — reserved space"],
    sticky1: "Order now", sticky2: "WhatsApp",
    themeToggle: "Light mode", themeToggleDark: "Dark mode",
  },
};
export default C;

const TITLE = { ar: "سحاب — معاينة اتجاه", en: "Sahab — direction preview" };
const WA = "https://wa.me/201101329027?text=" + encodeURIComponent("السلام عليكم سحاب\nعايز أستفسر عن الخدمات.");

function page(t, dirKey, theme) {
  const isAr = t.lang === "ar";
  const href = (h) => (isAr ? h : h.replace("#", "#"));
  const btn = (cls, label, extra = "") => `<a class="btn ${cls}" ${extra}>${label}</a>`;
  const svc = t.services.map(([icon, name, desc, out]) => `
        <article class="svc">
          <span class="svc__ic">${ic[icon]}</span>
          <h3>${name}</h3>
          <p>${desc}</p>
          <span class="svc__out">${ic.check}${out}</span>
        </article>`).join("");

  const pkgs = t.packages.map((p) => `
        <article class="pkg${p.star ? " pkg--star" : ""}">
          ${p.star ? `<span class="pkg__flag">${p.flag}</span>` : ""}
          <h3>${p.name}</h3>
          <p class="card__text">${p.desc}</p>
          <p class="pkg__price">${p.price} <small>${p.unit}</small></p>
          <ul>${p.items.map((i) => `<li>${ic.check}<span>${i}</span></li>`).join("")}</ul>
          <a class="btn ${p.star ? "btn--cta" : "btn--ghost"} btn--block" href="#cta">${t.pkgCta}</a>
        </article>`).join("");

  const cmp = `
        <div class="table__scroll">
          <table class="table">
            <thead><tr>${t.cmpCols.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead>
            <tbody>${t.cmpRows.map((r) => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${c}</th>` : `<td class="${c === "✓" ? "yes" : c === "—" ? "no" : ""}">${c}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>
        </div>`;

  const steps = t.steps.map(([h, p]) => `<div class="step"><h3>${h}</h3><p>${p}</p></div>`).join("");
  const faq = t.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");
  const trust = t.trust.map(([i, h, p]) => `<div class="trust__i">${ic[i]}<div><b>${h}</b><br><span style="color:var(--muted);font-size:var(--t-1)">${p}</span></div></div>`).join("");
  const inc = t.inc.map((i) => `<li>${ic.check}<span>${i}</span></li>`).join("");
  const gallery = t.gallery.map((g) => `<div class="card card--flat" style="aspect-ratio:16/10;display:grid;place-items:center;text-align:center;color:var(--muted);font-size:var(--t-1);padding:var(--s2)">${g}</div>`).join("");

  return `<!doctype html>
<html lang="${t.lang}" dir="${t.dir}" data-dir="${dirKey}" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'">
<meta name="robots" content="noindex,nofollow">
<title>${TITLE[t.lang]} — ${dirKey.toUpperCase()}</title>
<link rel="stylesheet" href="../assets/fonts/tajawal.css">
<link rel="stylesheet" href="../assets/fonts/almarai.css">
<link rel="stylesheet" href="ds.css">
</head>
<body>
<a class="sr" href="#main">${isAr ? "تخطَّ إلى المحتوى" : "Skip to content"}</a>

<header class="top">
  <div class="wrap top__in">
    <a class="brand" href="#main"><span class="brand__mark">${isAr ? "س" : "S"}</span>
      <span>${t.brand}<small>${t.brandSub}</small></span></a>
    <nav class="nav" aria-label="${isAr ? "التنقل" : "Navigation"}">
      ${t.nav.map((n, i) => `<a href="${href(t.navHref[i])}">${n}</a>`).join("")}
    </nav>
    <div class="top__acts">
      <button class="btn btn--ghost btn--sm" id="themeBtn" type="button" aria-live="polite">${t.themeToggle}</button>
      <a class="btn btn--cta btn--sm" href="#cta">${t.ctaTop}</a>
    </div>
  </div>
</header>

<main id="main">
  <section class="hero">
    <div class="wrap hero__in">
      <div>
        <span class="badge badge--brand">${t.heroBadge}</span>
        <h1>${t.heroH}</h1>
        <p>${t.heroP}</p>
        <div class="hero__acts">
          <a class="btn btn--cta" href="#cta">${t.heroCta}</a>
          <a class="btn btn--ghost" href="${WA}" target="_blank" rel="noopener">${ic.wa}${t.heroCta2}</a>
        </div>
        <p class="hero__note">${t.heroNote}</p>
      </div>
      <div class="hero__media"><span>${t.media}</span></div>
    </div>
  </section>

  <div class="trust"><div class="wrap grid grid--3">${trust}</div></div>

  <section class="sec" id="services">
    <div class="wrap">
      <span class="eyebrow">${t.svcEye}</span>
      <h2 class="h2">${t.svcH}</h2>
      <p class="lead">${t.svcP}</p>
      <div class="grid grid--3" style="margin-top:var(--s5)">${svc}</div>
    </div>
  </section>

  <section class="sec sec--alt" id="pricing">
    <div class="wrap">
      <span class="eyebrow">${t.pkgEye}</span>
      <h2 class="h2">${t.pkgH}</h2>
      <p class="lead">${t.pkgP}</p>
      <div class="grid grid--3" style="margin-top:var(--s6)">${pkgs}</div>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <span class="eyebrow">${t.cmpEye}</span>
      <h2 class="h2">${t.cmpH}</h2>
      <p class="lead">${t.cmpP}</p>
      <div style="margin-top:var(--s4)">${cmp}</div>
    </div>
  </section>

  <section class="sec sec--cream">
    <div class="wrap grid grid--2" style="align-items:start;gap:var(--s5)">
      <div>
        <span class="eyebrow">${t.incEye}</span>
        <h2 class="h2">${t.incH}</h2>
      </div>
      <ul class="stack" style="gap:var(--s2);font-size:var(--t-3)">${inc}</ul>
    </div>
  </section>

  <section class="sec" id="steps">
    <div class="wrap">
      <span class="eyebrow">${t.stepsEye}</span>
      <h2 class="h2">${t.stepsH}</h2>
      <div class="steps" style="margin-top:var(--s5)">${steps}</div>
    </div>
  </section>

  <section class="sec sec--alt">
    <div class="wrap">
      <span class="eyebrow">${t.gallery[0].split("—")[0]}</span>
      <div class="grid grid--3" style="margin-top:var(--s2)">${gallery}</div>
    </div>
  </section>

  <section class="sec" id="faq">
    <div class="wrap">
      <span class="eyebrow">${t.faqEye}</span>
      <h2 class="h2">${t.faqH}</h2>
      <div class="faq" style="margin-top:var(--s4)">${faq}</div>
    </div>
  </section>

  <section class="sec" id="cta">
    <div class="wrap">
      <div class="cta">
        <h2>${t.ctaH}</h2>
        <p>${t.ctaP}</p>
        <div class="cta__acts">
          <a class="btn btn--cta" href="${WA}" target="_blank" rel="noopener">${t.ctaBtn}</a>
          <a class="btn btn--ghost" href="${WA}" target="_blank" rel="noopener">${ic.wa}${t.ctaWa}</a>
        </div>
      </div>
    </div>
  </section>
</main>

<footer class="foot">
  <div class="wrap">
    <div class="foot__in">
      <div>
        <a class="brand" href="#main"><span class="brand__mark">${isAr ? "س" : "S"}</span><span>${t.brand}</span></a>
        <p style="margin-top:var(--s2);max-width:38ch">${t.footAbout}</p>
      </div>
      ${t.footCols.map(([h, links]) => `<div><h4>${h}</h4><div class="foot__links">${links.map((l) => `<a href="#main">${l}</a>`).join("")}</div></div>`).join("")}
    </div>
    <div class="foot__bottom"><span>${t.rights}</span><span>${t.made}</span></div>
    <p class="hint" style="margin-top:var(--s1)">${t.footNote}</p>
  </div>
</footer>

<div class="sticky-cta">
  <a class="btn btn--cta" href="#cta">${t.sticky1}</a>
  <a class="btn btn--ghost" href="${WA}" target="_blank" rel="noopener">${t.sticky2}</a>
</div>

<script>
(function(){var r=document.documentElement,b=document.getElementById("themeBtn");
function label(){b.textContent=r.getAttribute("data-theme")==="light"?"${t.themeToggleDark}":"${t.themeToggle}"}
try{var s=localStorage.getItem("ds-theme");if(s)r.setAttribute("data-theme",s)}catch(e){}
label();
b.addEventListener("click",function(){var n=r.getAttribute("data-theme")==="light"?"dark":"light";r.setAttribute("data-theme",n);try{localStorage.setItem("ds-theme",n)}catch(e){}label()});
})();
</script>
</body>
</html>`;
}

const dirs = [["a", "dark"], ["b", "light"], ["c", "dark"]];
let n = 0;
for (const [d, theme] of dirs) {
  fs.writeFileSync(path.join(OUT, `${d}.html`), page(C.ar, d, theme));
  fs.writeFileSync(path.join(OUT, `${d}-en.html`), page(C.en, d, theme));
  n += 2;
}
fs.copyFileSync(path.join(ROOT, "design/ds.css"), path.join(OUT, "ds.css"));
console.log("ds: wrote " + n + " pages + ds.css");

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { BRAND, HOME_SERVICES, CATS_EN, UNITS_EN } from "./data.mjs";
import { authPages } from "./auth.mjs";

const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
// Site origin drives canonical, hreflang, sitemap, robots and JSON-LD URLs.
// Set SAHAB_SITE_ORIGIN to the real domain at go-live; until then the preview host is the default.
const DEFAULT_ORIGIN = "https://sahab-web-technology.pages.dev/";
const PROD_ORIGIN = "https://sahab-web-technology.pages.dev/";
// علم النسخة: false = «واتساب بس» (مفيش طلب ولا سلة ولا تتبع)، true = النسخة الكاملة
const FLAGS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data", "flags.json"), "utf8")); } catch (e) { return {}; } })();
const ORDERS_ENABLED = process.env.ORDERS_ENABLED
  ? process.env.ORDERS_ENABLED !== "false"
  : FLAGS.orders_enabled !== false;
const WA = "https://wa.me/201101329027";
console.log("build: ORDERS_ENABLED = " + ORDERS_ENABLED);
const SITE = (() => {
  const raw = (process.env.SITE_ORIGIN || process.env.SAHAB_SITE_ORIGIN || DEFAULT_ORIGIN).trim();
  const withSlash = raw.endsWith("/") ? raw : raw + "/";
  if (!/^https:\/\/[^\/]+\/$/.test(withSlash)) {
    console.error("build: SAHAB_SITE_ORIGIN must look like https://example.com/ — got: " + raw);
    process.exit(1);
  }
  if (String(process.env.SAHAB_ENV || "").toLowerCase() === "production" && withSlash !== PROD_ORIGIN) {
    console.error("build: بناء إنتاج لازم SITE_ORIGIN=" + PROD_ORIGIN + " — وصل: " + raw);
    process.exit(1);
  }
  return withSlash;
})();
console.log("build: site origin = " + SITE);
const ADDONS = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "addons.json"), "utf8"));
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "services.json"), "utf8"));
const CATS = DATA.categories;
const SERVICES = DATA.services;
const HAS_OFFERS = (() => { try { const o = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "offers.json"), "utf8")); return !!(o.offers && o.offers.length); } catch (e) { return false; } })();
const EN_SVC = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "services.en.json"), "utf8")).en;
const LANGS = ["ar", "en"];
// نسخة الأصول = هاش المحتوى (مش وقت التعديل)، عشان البناء يطلع زي نفسه كل مرة
const ASSET_V = (() => {
  try {
    const h = crypto.createHash("sha1");
    const add = (f) => h.update(f.replace(ROOT, "")).update(fs.readFileSync(f));
    const cssDir = path.join(ROOT, "assets", "css");
    for (const f of fs.readdirSync(cssDir).filter((f) => f.endsWith(".css")).sort()) add(path.join(cssDir, f));
    const jsDir = path.join(ROOT, "assets", "js");
    for (const f of fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).sort()) add(path.join(jsDir, f));
    return h.digest("hex").slice(0, 10);
  } catch (e) { return "1"; }
})();
const T_ = {};
for (const l of LANGS) T_[l] = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "locales", l + ".json"), "utf8"));

const catTitle = (id, lang = "ar") => (lang === "ar" ? (CATS.find((c) => c.id === id) || {}).title || "" : CATS_EN[id] || "");
const svcOf = (slug) => SERVICES.find((s) => s.slug === slug);

/* ---------- per-language views of the same records ---------- */
function svcView(s, lang) {
  if (lang === "ar") return { name: s.name, short: s.short, delivery: s.delivery, includes: s.includes, forWho: s.forWho };
  const e = EN_SVC[s.slug] || {};
  return { name: e.name || s.name, short: e.short || "", delivery: e.delivery || "", includes: e.includes || [], forWho: e.forWho || "" };
}
function priceOf(s, lang) {
  if (lang === "ar") {
    if (s.priceMax) return "من " + s.price + " إلى " + s.priceMax + " جنيه" + (s.unit || "");
    return (s.priceFrom ? "من " : "") + s.price + " جنيه" + (s.unit || "");
  }
  if (s.priceMax) return s.price.toLocaleString("en-US") + "\u2013" + s.priceMax.toLocaleString("en-US") + " EGP" + (UNITS_EN[s.unit] || "");
  return (s.priceFrom ? "from " : "") + s.price.toLocaleString("en-US") + " EGP" + (UNITS_EN[s.unit] || "");
}
function numOf(s, lang) {
  return lang === "ar" ? s.price + (s.unit || "") : s.price.toLocaleString("en-US") + (UNITS_EN[s.unit] || "");
}
const searchText = (s, lang) => {
  const v = svcView(s, lang);
  return [v.name, v.short, catTitle(s.cat, lang), (v.includes || []).join(" ")].join(" ").replace(/\s+/g, " ");
};

const VEIL = (() => {
  const out = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) out.push(`<i style="--d:${Math.round(Math.hypot(x - 2.5, y - 2.5) * 110)}"></i>`);
  return out.join("");
})();
const CAT_NOTE_EN = { web: "From one page to a full site", store: "Sell and manage in one place", brand: "A look that stays in the head" };

/* the same field, blobs and reveal cells on the inside pages, with a shorter body */
const band2 = (c, inner, cls) => `<section class="v2hero v2hero--short${cls ? " " + cls : ""}">
<div class="v2hero__fx" aria-hidden="true"><i class="b1" data-speed="0.07"></i><i class="b2" data-speed="0.13"></i></div>
<div class="v2hero__veil" aria-hidden="true">${VEIL}</div>
<div class="wrap v2hero__in"><div class="v2hero__mid">${inner}</div></div>
</section>`;

const waLink = (msg) => "https://wa.me/" + BRAND.wa + "?text=" + encodeURIComponent(msg);

/* ---------- page context ---------- */
function ctx(lang, pagePath) {
  const T = T_[lang];
  const depth = pagePath.split("/").length - 1;
  const A = "../".repeat(depth + (lang === "ar" ? 0 : 1));
  const P = "../".repeat(depth);
  const rootPrefix = lang === "ar" ? "" : "en/";
  const clean = pagePath === "index.html" ? "" : pagePath;
  const abs = (l) => SITE + (l === "ar" ? "" : "en/") + clean;
  const plain = waLink(T.js.waGreeting + "\n" + T.js.waIntroPlain);
  return {
    lang, T, dir: T.dir, htmlLang: T.htmlLang,
    a: (p) => A + p,
    p: (p) => P + p,
    abs: abs(lang), absAr: abs("ar"), absEn: abs("en"),
    switchHref: lang === "ar" ? (depth ? "../en/" + pagePath : "en/" + pagePath) : "../" + pagePath,
    switchLang: lang === "ar" ? "en" : "ar",
    plain, rootPrefix,
    brand: lang === "ar" ? BRAND.full : BRAND.latin,
  };
}
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));

/* ---------- chrome ---------- */
const MARK = `<svg class="brand__mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2F4F7"/><stop offset=".45" stop-color="#AFB8C4"/><stop offset=".7" stop-color="#FFFFFF"/><stop offset="1" stop-color="#98A2B0"/></linearGradient></defs><circle cx="24" cy="24" r="23" fill="#0E1E36" stroke="rgba(255,255,255,.35)" stroke-width="1"/><circle cx="24" cy="24" r="18" fill="none" stroke="url(#cg)" stroke-width="2.4"/><text x="24" y="31.5" text-anchor="middle" font-family="Tajawal,system-ui,sans-serif" font-weight="700" font-size="21" fill="#FAF4E9">S</text></svg>`;
const WAICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.94 1.35-.54.05-1.03.24-3.5-.73-2.98-1.17-4.85-4.25-5-4.45-.15-.2-1.19-1.58-1.19-3.01 0-1.43.75-2.14 1.02-2.43.27-.29.58-.37.78-.37.2 0 .39.002.56.01.18.008.42-.068.66.5.24.57.83 2.02.9 2.17.07.15.12.32.02.51-.1.2-.34.5-.5.68-.16.18-.24.26-.11.5.13.24.6 1.03 1.29 1.66.88.82 1.62 1.07 1.86 1.19.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.6-.18 1.28Z"/></svg>`;
const ARROW = `<svg class="i-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>`;
const TICK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`;
const MENU = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="width:20px;height:20px"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
const MENUX = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="width:20px;height:20px"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const CARTICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>`;
const ACCICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6"/></svg>`;
const THEME_ICONS = `<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/></svg><svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>`;
const ICONS = {
  web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="15" rx="2.5"/><path d="M3 9h18M7 6.5h.01"/></svg>`,
  store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h16l-1 11H5L4 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
  care: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3Z"/><path d="M9 12l2 2 4-4"/></svg>`,
  brand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l5 2.5-5 2.5v-5Z"/></svg>`,
};


const OFFERS = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data", "offers.json"), "utf8")).offers || []; }
  catch (e) { return []; }
})();

function head(c, o) {
  const T = c.T;
  // An empty offers page is a dead link: keep it out of the nav until there is an offer.
  const NAVL = T.nav.filter((n) => n.href !== "offers.html" || HAS_OFFERS);
  const nav = NAVL.map((n) => `<a href="${c.p(n.href)}"${o.active === n.href ? ' aria-current="page"' : ""}>${n.label}</a>`).join("");
  const navPanel = NAVL.map((n) => `<a href="${c.p(n.href)}">${n.label}</a>`).join("");
  const canon = c.abs;
  return `<!doctype html><html lang="${c.htmlLang}" dir="${c.dir}"><head>
<script>document.documentElement.classList.add("js")</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://gc.zgo.at; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://toqxoobcldvwksmjotus.supabase.co; media-src 'self' blob:; font-src 'self'; connect-src 'self' https://sahab-web.goatcounter.com https://toqxoobcldvwksmjotus.supabase.co wss://toqxoobcldvwksmjotus.supabase.co; form-action 'self'; base-uri 'self'; object-src 'none'">
<script>try{if(localStorage.getItem("sahab-theme")==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}</script>
<title>${o.title}</title>
<meta name="description" content="${o.desc}">
<meta name="theme-color" content="#FAF4E9">
${o.noindex ? '<meta name="robots" content="noindex,follow">' : ""}
<meta property="og:type" content="website">
<meta property="og:title" content="${o.title}">
<meta property="og:description" content="${o.desc}">
<meta property="og:site_name" content="${c.brand}">
<meta property="og:image" content="${SITE}assets/img/og.png">
<meta property="og:image:secure_url" content="${SITE}assets/img/og.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${c.brand} — ${c.lang === "ar" ? "مواقع ومتاجر وهويات بصرية" : "websites, stores and brand identities"}">
<meta property="og:locale" content="${T.ogLocale}">
<meta property="og:locale:alternate" content="${c.lang === "ar" ? "en_US" : "ar_EG"}">
<meta property="og:url" content="${canon}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${o.title}">
<meta name="twitter:description" content="${o.desc}">
<meta name="twitter:image" content="${SITE}assets/img/og.png">
<link rel="canonical" href="${canon}">
<link rel="alternate" hreflang="ar" href="${c.absAr}">
<link rel="alternate" hreflang="en" href="${c.absEn}">
<link rel="alternate" hreflang="x-default" href="${c.absAr}">
<link rel="manifest" href="${c.a("manifest.webmanifest")}">
<link rel="apple-touch-icon" href="${c.a("assets/img/icon-180.png")}">
<link rel="icon" href="${c.a("assets/img/favicon.svg")}" type="image/svg+xml">
<link rel="preload" href="${c.a("assets/fonts/almarai-ar-800.woff2")}" as="font" type="font/woff2" crossorigin fetchpriority="high">
<link rel="preload" href="${c.a("assets/fonts/tajawal-arabic-400.woff2")}" as="font" type="font/woff2" crossorigin fetchpriority="high">
<link rel="stylesheet" href="${c.a("assets/fonts/almarai.css")}">
<link rel="stylesheet" href="${c.a("assets/fonts/tajawal.css")}">
<link rel="stylesheet" href="${c.a("assets/css/tokens.css")}?v=${ASSET_V}">
<link rel="stylesheet" href="${c.a("assets/css/style.css")}?v=${ASSET_V}">
${o.noGC ? "" : `<script>
window.goatcounter={path:function(p){try{
if(localStorage.getItem('sahab-nostats')==='1')return null;
if(/[?&]nostats=1(&|$)/.test(location.search)){localStorage.setItem('sahab-nostats','1');return null}
for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);
if(k&&k.indexOf('sb-')===0&&k.indexOf('-auth-token')>0){
var j=null;try{j=JSON.parse(localStorage.getItem(k))}catch(e){}
var tok=j&&(j.access_token||j);if(typeof tok!=='string')continue;
var b=tok.split('.')[1];if(!b)continue;
b=b.replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';
var pl=null;try{pl=JSON.parse(atob(b))}catch(e){}
if(pl&&pl.email==='')return null}}
}catch(e){}
return p}};
</script>
<script data-goatcounter="https://sahab-web.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`}
${o.jsonld ? `<script type="application/ld+json">${JSON.stringify({ ...o.jsonld, inLanguage: c.htmlLang })}</script>` : ""}
</head><body>
<div class="ld" id="ld" aria-hidden="true"><span class="ld__w">${[...(c.lang === "ar" ? BRAND.name : "Sahab")].map((ch) => `<i>${ch}</i>`).join("")}</span></div>
<script>
(function(){var r=document.documentElement,ld=document.getElementById('ld'),first=false;
try{first=!sessionStorage.getItem('sahab.session');sessionStorage.setItem('sahab.session','1')}catch(e){first=false}
function done(){r.classList.add('v2play');if(ld&&ld.parentNode)ld.parentNode.removeChild(ld)}
if(!ld||!first||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){if(ld&&ld.parentNode)ld.parentNode.removeChild(ld);done();return}
ld.classList.add('on');setTimeout(function(){ld.classList.add('off')},540);setTimeout(done,770);setTimeout(done,1800)})();
</script>
<a class="skip" href="#main">${T.header.skip}</a>
<header class="header"><div class="wrap header__in">
<a class="brand" href="${c.p("index.html")}">${MARK}
<span class="brand__text"><span class="brand__name">${BRAND.name}</span><span class="brand__sub">${BRAND.latin}</span></span></a>
<nav class="nav">${nav}</nav>
<div class="header__acts">
<a class="lang-btn" href="${c.switchHref}" hreflang="${c.switchLang}" lang="${c.switchLang}" title="${T.header.langSwitchAria}"><span class="lang-btn__full">${T.header.langSwitch}</span><span class="lang-btn__short">${T.header.langSwitchShort}</span></a>
<a class="cart-btn" id="acctBtn" href="${c.p("account.html")}" aria-label="${T.header.account}" title="${T.header.account}">${ACCICON}</a>
<a class="wa-btn" href="https://wa.me/201101329027" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp">${c.lang === "ar" ? "واتساب" : "WhatsApp"}</a>
<a class="cart-btn" id="cartBtn" href="${c.p("cart.html")}" aria-label="${T.header.cart}">${CARTICON}<span class="cart-btn__n" id="cartCount">0</span></a>
<button class="theme-toggle" id="themeToggle" type="button" aria-label="${T.header.themeAria}" title="${T.header.themeTitle}">${THEME_ICONS}</button>
<a class="btn btn--coral btn--sm header__cta" href="${c.plain}" target="_blank" rel="noopener noreferrer">${T.header.cta}</a>
<details class="header__menu"><summary aria-label="${T.header.menu}"><span class="menu-i">${MENU}</span><span class="menu-x">${MENUX}</span></summary>
<div class="panel"><div class="panel__links">${navPanel}<a href="${c.p("account.html")}">${T.header.account}</a></div><a class="panel-wa" href="${c.plain}" target="_blank" rel="noopener noreferrer">${T.footer.wa} <bdi>${BRAND.waUser}</bdi></a><div class="panel__tools"><button class="theme-toggle theme-toggle--panel" id="themeTogglePanel" type="button">${THEME_ICONS}<span>${T.header.themeTitle}</span></button><a class="lang-btn lang-btn--panel" href="${c.switchHref}" hreflang="${c.switchLang}" lang="${c.switchLang}">${T.header.langSwitch}</a></div></div></details>
</div>
</div></header>
<main id="main">`;
}

function foot(c, waHref, ctaLabel, priceInfo) {
  const T = c.T;
  const href = waHref || c.plain;
  const label = ctaLabel || T.header.cta;
  const year = c.lang === "ar" ? BRAND.year : "2026";
  return `</main>
<footer class="footer"><div class="wrap">
<div class="footer__grid">
<div class="footer__brand">${MARK.replace('class="brand__mark"', 'class="brand__mark" style="width:44px;height:44px"')}
<div class="brand__name" style="margin-top:10px">${c.brand}</div>
<p>${T.footer.about}</p></div>
<div><h3>${T.footer.site}</h3><div class="footer__links">${T.nav.filter((n) => n.href !== "offers.html" || HAS_OFFERS).map((n) => `<a href="${c.p(n.href)}">${n.label}</a>`).join("")}<a href="${c.p("faq.html")}">${T.footer.faqLink}</a><a href="${c.p("terms.html")}">${T.terms.title}</a><a href="${c.p("privacy.html")}">${T.footer.privacyLink}</a><a href="${c.p("refund.html")}">${T.footer.refundLink}</a><a href="${c.p("cart.html")}">${T.footer.cartLink}</a><a href="${c.p("account.html")}">${T.auth.footLogin}</a></div></div>
<div><h3>${T.footer.contact}</h3><div class="footer__links">
<a href="${c.plain}" target="_blank" rel="noopener noreferrer">${T.footer.wa} <bdi>${BRAND.waUser}</bdi></a>
<a href="${c.plain}" target="_blank" rel="noopener noreferrer">${T.footer.orderLink}</a>
<span class="tiny muted">${T.footer.priceNote}</span>
</div></div>
</div>
<div class="footer__bottom"><span>© ${year} ${c.brand} — ${T.footer.rights}</span><span>${T.footer.made}</span></div>
</div></footer>
<a class="wa-float" href="${c.plain}" target="_blank" rel="noopener noreferrer" aria-label="${T.header.cta}">${WAICON}<span>${T.header.cta}</span></a>
${priceInfo
  ? `<div class="actionbar actionbar--price"><div class="actionbar__price"><b>${priceInfo.price}</b><span>${T.actionbar.deliveryPrefix} ${priceInfo.delivery}</span></div><a class="btn btn--wa" href="${href}" target="_blank" rel="noopener noreferrer">${WAICON} ${label}</a></div>`
  : `<div class="actionbar actionbar--home"><a class="btn btn--wa" href="${href}" target="_blank" rel="noopener noreferrer">${WAICON} ${label}</a><a class="btn btn--ghost" href="${c.p("services.html")}">${T.actionbar.services}</a></div>`}
<script>window.SAHAB_LANG=${JSON.stringify(c.lang)};window.SAHAB_I18N=${JSON.stringify(T.js)};window.SAHAB_WA=${JSON.stringify(BRAND.wa)};</script>
<script src="${c.a("assets/js/catalog.js")}?v=${ASSET_V}" defer></script>
<script src="${c.a("assets/js/site.js")}?v=${ASSET_V}" defer></script>
</body></html>`;
}

/* ---------- components ---------- */
function serviceCard(s, c, opts) {
  const T = c.T, v = svcView(s, c.lang);
  const delivery = opts && opts.delivery ? `<span class="card__delivery">${T.home.tileDelivery}: ${v.delivery}</span>` : "";
  return `<div class="card">
<span class="card__icon">${ICONS[s.cat]}</span>
<h2 class="svc__h"><a href="${c.p("services/" + s.slug + ".html")}">${v.name}</a></h2>
<p>${v.short}</p>
<div class="card__foot"><span class="price">${priceOf(s, c.lang)}</span>
<div class="card__acts"><a class="card__go" href="${c.p("services/" + s.slug + ".html")}">${T.offers.details} ${ARROW}</a>
<button class="add" type="button" data-add="${s.slug}" aria-label="${T.js.addToCart} ${v.name}">${CARTICON}<span>${T.js.addToCart}</span></button></div></div>${delivery}
</div>`;
}




function band(c) {
  const T = c.T;
  return `<section class="section"><div class="wrap"><div class="band reveal"><div class="band__glow"></div>
<h2>${T.band.title}</h2>
<p>${T.band.text}</p>
<a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.band.cta}</a>
<div class="band__note">${T.band.chips.map((x) => `<span class="chip">${x}</span>`).join("")}</div>
</div></div></section>`;
}

function faqBlock(c, items, cls) {
  return `<div class="faq ${cls || ""} reveal">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>`;
}

// FAQ structured data so the questions can show up in search results
function faqLd(items) {
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return `<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
}

function faqPage(c) {
  const T = c.T;
  const body = `
${band2(c, `<span class="kicker">${T.faqPage.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${T.faqPage.title}</span></span></h1><p class="lead v2hero__lead">${T.faqPage.lead}</p>`)}
<section class="section" style="padding-top:26px"><div class="wrap wrap--narrow">
<div class="faq2" style="margin-top:26px">${faqBlock(c, T.faq.slice(0, 6))}${faqBlock(c, T.faq.slice(6))}</div>
<div class="terms__cta reveal" style="margin-top:26px">
<p><b>${T.faqPage.ctaTitle}</b> ${T.faqPage.ctaText}</p>
<a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.header.cta}</a>
<a class="btn btn--ghost" href="${c.p("order.html")}">${T.actionbar.services} ${ARROW}</a>
</div>
</div></section>${faqLd(T.faq)}`;
  return head(c, { title: T.faqPage.metaTitle, desc: T.faqPage.metaDesc, active: "faq.html" }) + body + foot(c);
}

const PLAY = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>`;


/* ---------- pages ---------- */
function homePage(c) {
  const T = c.T;
  const heroServices = HOME_SERVICES.map(svcOf);
  const n = SERVICES.length;
  const body = `
<section class="whero" id="hero">
<!-- اتجاه ج: اتشال الـWebGL (كان بيعمل التوهج الأخضر) -->
<div class="whero__vig" aria-hidden="true"></div>
<div class="whero__fade" aria-hidden="true"></div>
<div class="whero__grain" aria-hidden="true"></div>
<div class="whero__in">
<h1 class="huge lines">${(T.home.heroLines || [T.home.title1, "*" + T.home.titleAccent + "*", T.home.title2]).map((l, i) => `<span class="ln"><span style="--i:${i}">${l.replace(/\*([^*]+)\*/g, '<span class="accent">$1</span>')}</span></span>`).join("")}</h1>
<p class="lead whero__lead">${(T.home.heroLead || T.home.lead).replace("{n}", String(n))}</p>
<div class="whero__actions"><a class="btn btn--coral" href="${c.p("calc-v2.html")}">${c.lang === "ar" ? "احسب سعرك في ثانية" : "Price it in a second"}</a><a class="btn btn--ghost" href="${c.p("quick-v2.html")}">${c.lang === "ar" ? "اطلب في دقيقة" : "Order in a minute"} ${ARROW}</a><a class="btn btn--ghost" href="${c.p("order.html")}">${T.home.cta1}</a><a class="btn btn--ghost" href="${c.p("services.html")}">${T.home.cta2} ${ARROW}</a></div>
<div class="v2hero__cards">${["web", "store", "brand"].map((id, i) => {
  const cat = CATS.find((x) => x.id === id) || { id, title: id, note: "" };
  const t = c.lang === "ar" ? cat.title : CATS_EN[id] || cat.title;
  const note = c.lang === "ar" ? cat.note : CAT_NOTE_EN[id] || "";
  return `<a class="v2c" style="--i:${i}" href="${c.p("services.html")}"><b>${t}</b><span>${note}</span></a>`;
}).join("")}</div>
<div class="v2hero__foot"><span>${T.home.sameDay}</span></div>
</div>

</section>

<section class="homeband"><div class="wrap"><div class="stats reveal">
<div><b>${n}</b><span>${T.home.stat1}</span></div>
<div><b>${T.home.stat2}</b><span>${T.home.stat2Note}</span></div>
<div><b>${T.home.stat3}</b><span>${T.home.stat3Note}</span></div>
</div>
<ul class="trustrow reveal">
<li class="trustrow--link"><a href="${c.p("agreement.html")}">${T.home.proofAgree}</a></li>
<li>${T.home.trustPay}</li>
<li>${T.home.trustNoOnline}</li>
</ul>
</div></section>

<section class="section section--teal"><div class="wrap">
<div class="home-head reveal"><div><span class="kicker">${T.home.servicesKicker}</span><h2 class="h2">${fill(T.home.servicesTitle, { n: heroServices.length })}</h2></div></div>
<div class="chips reveal" id="homeChips" role="group" aria-label="${T.home.chipsLabel}">
<button type="button" class="chip chip--filter is-on" data-cat="all">${T.services.all}</button>
${CATS.map((k) => { const cnt = heroServices.filter((s2) => s2.cat === k.id).length; return cnt ? `<button type="button" class="chip chip--filter" data-cat="${k.id}">${catTitle(k.id, c.lang)}</button>` : ""; }).join("")}
</div>
<div class="bento reveal" id="homeGrid" style="margin-top:18px">${heroServices.map((s, i) => {
  const v = svcView(s, c.lang);
  let html = serviceCard(s, c, { delivery: true }).replace('<div class="card">', `<div class="card${i === heroServices.length - 1 ? " bento__wide" : ""}" data-cat="${s.cat}" data-search="${searchText(s, c.lang)}">`);
  if ((i === 0 || i === heroServices.length - 1) && (v.includes || []).length) {
    html = html.replace(`<p>${v.short}</p>`, `<p>${v.short}</p><ul class="bento__inc">${v.includes.slice(0, 4).map((x) => `<li>${x}</li>`).join("")}</ul>`);
  }
  return html;
}).join("")}<a class="bento__all" href="${c.p("services.html")}"><span class="bento__all-t">${fill(T.home.servicesAll, { n })}</span><span class="bento__all-a" aria-hidden="true">${ARROW}</span></a></div>
</div></section>

<section class="section section--sand"><div class="wrap">
<div class="home-head reveal"><div><span class="kicker">${T.home.processKicker}</span><h2 class="h2">${T.home.processTitle}</h2></div></div>
<div class="psteps reveal" style="margin-top:22px">${T.home.processSteps.map(([h, p], i) => `<div class="pstep reveal"><div class="pstep__top"><span class="pstep__n">${i + 1}</span><h3>${h}</h3></div><p>${p}</p></div>`).join("")}</div>
</div></section>




<section class="section"><div class="wrap"><div class="band reveal"><div class="band__glow"></div>
<span class="chip chip--offer">${T.home.offerChip}</span>
<h2>${T.home.offerTitle}</h2>
<p>${T.home.offerText}</p>
<a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.home.offerCta}</a>
<ul class="band__list">${T.home.bandNotes.map((x) => `<li>${x}</li>`).join("")}</ul>
</div></div></section>

<section class="section"><div class="wrap">
<div class="home-head reveal"><div><span class="kicker">${T.home.faqKicker}</span><h2 class="h2">${T.home.faqTitle}</h2></div>
<a class="btn btn--ghost btn--sm" href="${c.p("faq.html")}">${T.home.faqAll} ${ARROW}</a></div>
<div class="faq2 reveal" style="margin-top:22px">${faqBlock(c, T.faq.slice(0, 6))}${faqBlock(c, T.faq.slice(6))}</div>
</div></section>${faqLd(T.faq)}`;
  return head(c, { title: T.home.metaTitle, desc: T.home.metaDesc, active: "index.html", jsonld: {
    "@context": "https://schema.org", "@type": "ProfessionalService",
    name: c.brand, alternateName: c.lang === "ar" ? BRAND.latin : BRAND.full, url: c.abs, image: SITE + "assets/img/og.png",
    description: T.home.ldDesc,
    areaServed: { "@type": "Country", name: "EG" }, priceRange: "EGP 50 - 35000",
    address: { "@type": "PostalAddress", addressLocality: "حلوان", addressRegion: "القاهرة", addressCountry: "EG" },
    sameAs: ["https://wa.me/201101329027"]
  } }) + body + foot(c);
}

function termsPage(c) {
  const T = c.T;
  const body = `
${band2(c, `<span class="kicker">${T.terms.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${T.terms.title}</span></span></h1><p class="lead v2hero__lead">${T.terms.lead}</p>`)}
<section class="section"><div class="wrap wrap--narrow">
<div class="terms" style="margin-top:26px">
${T.terms.sections.map(([h, t], i) => `<div class="terms__item reveal"><span class="terms__n">${i + 1}</span><div><h2>${h}</h2><p>${t}</p></div></div>`).join("")}
</div>
<div class="terms__cta reveal">
<p>${T.terms.cta}</p>
<a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.terms.ask}</a>
<a class="btn btn--ghost" href="${c.p("order.html")}">${T.terms.orderBtn} ${ARROW}</a>
</div>
</div></section>`;
  return head(c, { title: T.terms.metaTitle, desc: T.terms.metaDesc, active: "terms.html" }) + body + foot(c);
}

function legalPage(c, key, file) {
  const T = c.T, L = T[key];
  const body = `
${band2(c, `<span class="kicker">${L.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${L.title}</span></span></h1><p class="lead v2hero__lead">${L.lead}</p>`)}
<section class="section"><div class="wrap wrap--narrow">
<div class="terms" style="margin-top:26px">
${L.sections.map(([h, t], i) => `<div class="terms__item reveal"><span class="terms__n">${i + 1}</span><div><h2>${h}</h2><p>${t}</p></div></div>`).join("")}
</div>
<div class="terms__cta reveal">
<p>${L.cta}</p>
<a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${L.ask}</a>
<a class="btn btn--ghost" href="${c.p("order.html")}">${L.orderBtn} ${ARROW}</a>
</div>
</div></section>`;
  return head(c, { title: L.metaTitle, desc: L.metaDesc, active: file }) + body + foot(c);
}
const privacyPage = (c) => legalPage(c, "privacy", "privacy.html");
const refundPage = (c) => legalPage(c, "refund", "refund.html");

function offersPage(c) {
  const T = c.T;
  const live = OFFERS.filter((o) => svcOf(o.slug));
  const rows = live.map((o) => {
    const svc = svcOf(o.slug), v = svcView(svc, c.lang);
    return `<div class="offer">
<span class="card__icon">${ICONS[svc.cat]}</span>
<div class="offer__body"><h2 class="svc__h"><a href="${c.p("services/" + svc.slug + ".html")}">${v.name}</a></h2>
<p>${v.short}</p>
<div class="offer__prices"><span class="offer__now">${o.price} ${T.js.currency}</span><span class="offer__was">${fill(T.offers.was, { price: priceOf(svc, c.lang) })}</span></div>
${o.endDate ? `<span class="chip chip--offer">${fill(T.offers.until, { date: o.endDate })}</span>` : ""}</div>
<div class="offer__acts">
<button class="add" type="button" data-add="${svc.slug}">${CARTICON}<span>${T.offers.addToCart}</span></button>
<a class="btn btn--ghost btn--sm" href="${c.p("services/" + svc.slug + ".html")}">${T.offers.details} ${ARROW}</a></div>
</div>`;
  }).join("");
  const body = `
${band2(c, `<span class="kicker">${T.offers.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${T.offers.title}</span></span></h1>`)}
<section class="section"><div class="wrap">
${live.length
  ? `<div class="offers" style="margin-top:24px">${rows}</div>`
  : `<div class="offers-empty reveal"><h2 class="h2">${T.offers.emptyTitle}</h2>
<p class="lead" style="margin-top:12px">${T.offers.emptyText}</p>
<div class="hero__actions" style="max-width:420px;margin-top:20px"><a class="btn btn--coral" href="${c.p("services.html")}">${T.offers.cta1}</a><a class="btn btn--ghost" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.offers.cta2}</a></div></div>`}
</div></section>`;
  return head(c, { title: T.offers.metaTitle, desc: T.offers.metaDesc, active: "offers.html" }) + body + foot(c);
}

function agreementPage(c) {
  const T = c.T;
  const body = `
<section class="section doc-section"><div class="wrap wrap--narrow">
<div class="doc-controls no-print">
<span class="kicker">${T.agreement.kicker}</span>
<h1 class="h1" style="margin-top:12px;font-size:clamp(1.6rem,5vw,2.2rem)">${T.agreement.title}</h1>
<p class="lead" style="margin-top:12px">${T.agreement.lead}</p>
<div class="field" style="margin-top:18px"><label for="clientName">${T.agreement.clientLabel}</label><input id="clientName" type="text" placeholder="${T.agreement.clientPlaceholder}" autocomplete="off"></div>
<div class="doc-actions">
<button class="btn btn--coral" type="button" id="printDoc">${CARTICON} ${T.agreement.print}</button>
<a class="btn btn--ghost" href="${c.p("cart.html")}">${T.agreement.back}</a>
</div>
<p class="tiny muted" id="docHint" style="margin-top:12px"></p>
</div>
<div class="doc" id="doc"><p class="doc__loading">${T.agreement.loading}</p></div>
</div></section>`;
  return head(c, { title: T.agreement.metaTitle, desc: T.agreement.metaDesc, active: "cart.html" }) + body + foot(c);
}

function cartPage(c) {
  const T = c.T;
  const body = `
${band2(c, `<span class="kicker">${T.cart.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${T.cart.title}</span></span></h1><div class="v2hero__actions"><a class="btn btn--ghost btn--sm" href="${c.p("services.html")}">${T.cart.addMore} ${ARROW}</a></div>`)}
<section class="section"><div class="wrap">
<div class="cart" id="cartList"><div class="skel"><i class="w40"></i><i class="w80"></i><i class="w30"></i></div><div class="skel"><i class="w40"></i><i class="w60"></i><i class="w30"></i></div></div>
<div class="cart-empty" id="cartEmpty" hidden>
<p class="lead">${T.cart.empty}</p>
<a class="btn btn--coral" href="${c.p("services.html")}" style="margin-top:16px">${T.cart.emptyCta}</a>
</div>
<div class="cart-accept" id="cartAccept" hidden><label class="accept" for="acceptTerms"><input type="checkbox" id="acceptTerms"><span>${fill(T.cart.accept, { terms: c.p("terms.html") })}</span></label></div>
<div class="cart-foot" id="cartFoot" hidden>
<div class="cart-total"><span>${T.cart.total}</span><b id="cartTotal">0 ${T.js.currency}</b><span class="tiny muted" id="cartNote"></span></div>
<a class="btn btn--wa btn--block" id="cartOrder" href="${c.plain}" target="_blank" rel="noopener noreferrer" data-gate="accept">${WAICON} ${T.cart.orderBtn}</a>
<a class="btn btn--ghost btn--block" href="${c.p("agreement.html")}">${T.cart.agreementBtn}</a>
</div>
<p class="payline">${T.cart.payline}</p>
</div></section>`;
  return head(c, { title: T.cart.metaTitle, desc: T.cart.metaDesc, active: "cart.html" }) + body + foot(c);
}

function deliveryDays(t) {
  const m = String(t || "").match(/[0-9\u0660-\u0669]+/);
  if (!m) return 999;
  const map = { "\u0660": "0", "\u0661": "1", "\u0662": "2", "\u0663": "3", "\u0664": "4", "\u0665": "5", "\u0666": "6", "\u0667": "7", "\u0668": "8", "\u0669": "9" };
  return Number(m[0].replace(/[\u0660-\u0669]/g, (d) => map[d]));
}

function servicesPage(c) {
  const T = c.T;
  const n = SERVICES.length;
  const rows = SERVICES.map((s) => {
    const v = svcView(s, c.lang);
    return `<a class="svc" href="${c.p("services/" + s.slug + ".html")}" data-cat="${s.cat}" data-price="${s.price}" data-days="${deliveryDays(v.delivery)}" data-idx="${s.n}" data-search="${searchText(s, c.lang)}">
<span class="svc__body"><h2 class="svc__h">${v.name}</h2><p>${v.short}</p><span class="svc__cat">${catTitle(s.cat, c.lang)}</span></span>
<span class="svc__side"><span class="svc__n">${s.n}</span><span class="svc__price">${priceOf(s, c.lang)}</span><span class="svc__time">${v.delivery}</span></span>
</a>`;
  }).join("");
  const chips = CATS.map((k) => `<button type="button" class="chip chip--filter" data-filter="${k.id}">${catTitle(k.id, c.lang)} <b>${SERVICES.filter((s) => s.cat === k.id).length}</b></button>`).join("");
  const body = `
${band2(c, `<span class="kicker">${T.services.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${fill(T.services.title, { n })}</span></span></h1><p class="lead v2hero__lead">${T.services.lead}</p>`)}
<section class="section--tight" style="padding-top:22px"><div class="wrap">
<div class="searchbar">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
<input id="svcSearch" type="search" placeholder="${T.services.searchPlaceholder}" autocomplete="off" aria-label="${T.services.searchAria}">
<button type="button" id="svcClear" class="searchbar__clear" hidden>${T.services.clear}</button>
</div>
<div class="filters" id="svcFilters">
<button type="button" class="chip chip--filter is-on" data-filter="all">${T.services.all} <b>${n}</b></button>
${chips}
</div>
<div class="svc-tools">
<label class="svc-sort"><span>${T.services.sortLabel}</span>
<select id="svcSort" aria-label="${T.services.sortLabel}">
<option value="default">${T.services.sortDefault}</option>
<option value="cheap">${T.services.sortCheap}</option>
<option value="expensive">${T.services.sortExpensive}</option>
<option value="fast">${T.services.sortFast}</option>
</select></label>
<p class="results" id="svcCount" aria-live="polite">${fill(T.services.results, { n })}</p>
</div>
<div class="svc-list" id="svcList">${rows}</div>
<div class="empty" id="svcEmpty" hidden><b>${T.services.emptyTitle}</b><p>${T.services.emptyText}</p><a class="btn btn--coral btn--sm" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.services.emptyCta}</a></div>
</div></section>
<section class="section"><div class="wrap"><div class="reveal"><span class="kicker">${T.services.faqKicker}</span><h2 class="h2">${T.services.faqTitle}</h2></div><div style="margin-top:18px">${faqBlock(c, T.faq)}</div></div></section>${faqLd(T.faq)}
${band(c)}`;
  return head(c, { title: T.services.metaTitle, desc: T.services.metaDesc, active: "services.html" }) + body + foot(c);
}

function orderPage(c) {
  const T = c.T;
  const opts = CATS.map((k) => `<optgroup label="${catTitle(k.id, c.lang)}">` + SERVICES.filter((s) => s.cat === k.id).map((s) => {
    const v = svcView(s, c.lang);
    return `<option value="${s.slug}" data-name="${v.name}" data-price="${s.price}" data-unit="${UNITS_EN[s.unit] || ""}" data-from="${s.priceFrom || s.priceMax ? 1 : 0}" data-time="${v.delivery}">${v.name} — ${priceOf(s, c.lang)}</option>`;
  }).join("") + `</optgroup>`).join("");
  const body = `
${band2(c, `<span class="kicker">${T.order.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${T.order.title}</span></span></h1><p class="lead v2hero__lead">${T.order.lead}</p>`)}
<section class="section--tight"><div class="wrap"><div class="order">
<form class="form-card reveal" id="orderForm" novalidate>
<input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;inset-inline-start:0;width:1px;height:1px;opacity:0;pointer-events:none">
<div class="field"><label for="svc">${T.order.svcLabel} <span>${T.order.required}</span></label><select id="svc" required>${opts}</select></div>
<div class="field" id="addonWrap" style="margin-top:16px" hidden><label>${c.lang === "ar" ? "خدمات إضافية (اختياري)" : "Add-ons (optional)"}</label><div id="addonBox" class="addonbox"></div><p class="tiny muted" id="addonTotal" role="status" aria-live="polite"></p></div>
<div class="field" style="margin-top:16px"><label for="need">${T.order.needLabel} <span>${T.order.required}</span></label><textarea id="need" required placeholder="${T.order.needPlaceholder}"></textarea></div>
<div class="field" style="margin-top:16px"><label for="name">${T.order.nameLabel} <span>${T.order.optional}</span></label><input id="name" type="text" placeholder="${T.order.namePlaceholder}" autocomplete="name"></div>
<div class="field" style="margin-top:16px"><label for="phone">${T.order.phoneLabel} <span>${T.order.required}</span></label><input id="phone" type="tel" dir="ltr" placeholder="01xxxxxxxxx" autocomplete="tel" inputmode="tel" required></div>
<div class="field" style="margin-top:16px"><label for="when">${T.order.whenLabel} <span>${T.order.optional}</span></label><input id="when" type="text" placeholder="${T.order.whenPlaceholder}"></div>
<p class="wa-note">${T.order.waNote}</p>
<button class="btn btn--wa btn--block" type="submit" style="margin-top:20px" data-gate="accept" aria-disabled="true">${WAICON} ${T.order.submit}</button>
<label class="accept" for="acceptTerms"><input type="checkbox" id="acceptTerms"><span>${fill(T.order.accept, { terms: c.p("terms.html") })}</span></label>
<p class="payline payline--tight">${T.order.payline}</p>
<p class="tiny muted" style="margin-top:10px;text-align:center">${fill(T.order.fallback, { wa: `<bdi dir="ltr">${BRAND.waUser}</bdi>` })}</p>
<p class="tiny muted" style="margin-top:6px;text-align:center">${T.order.emailNote} <a href="mailto:${T.order.email}" style="font-weight:700"><bdi dir="ltr">${T.order.email}</bdi></a></p>
</form>
<script>window.SAHAB_SUPABASE=${JSON.stringify({url:"https://toqxoobcldvwksmjotus.supabase.co",key:"sb_publishable_GE58Hh7bO_fU0qb2gfAHrw__u0EPD5e"})};</script>
<script>window.SAHAB_ADDONS=${JSON.stringify(ADDONS)};</script>
<script src="${c.a("assets/js/vendor/supabase.js")}" defer></script>
<script src="${c.a("assets/js/order-save.js")}" defer></script>
<div class="reveal">
<div class="summary">
<div class="summary__row"><span class="muted small">${T.order.sumService}</span><b id="sumName">—</b></div>
<div class="summary__row"><span class="muted small">${T.order.sumPrice}</span><b id="sumPrice">—</b></div>
<div class="summary__row"><span class="muted small">${T.order.sumTime}</span><b id="sumTime">—</b></div>
</div>
<div style="margin-top:16px" class="preview"><div class="preview__label">${T.order.msgLabel}</div><div id="msgPreview">—</div></div>
<div class="panel" style="margin-top:16px;padding:16px 18px">
<h2 style="font-size:1rem;margin-bottom:8px">${T.order.afterTitle}</h2>
<ul class="ticks" style="font-size:14px">
${T.order.after.map((x) => `<li>${TICK}<span>${x}</span></li>`).join("")}
</ul></div>
</div>
</div></div></section>`;
  return head(c, { title: T.order.metaTitle, desc: T.order.metaDesc, active: "order.html", jsonld: {
    "@context": "https://schema.org", "@type": "WebPage",
    name: T.order.metaTitle, description: T.order.metaDesc,
    url: c.p("order.html"),
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: c.lang === "ar" ? "الرئيسية" : "Home", item: SITE + (c.lang === "ar" ? "" : "en/") },
      { "@type": "ListItem", position: 2, name: c.lang === "ar" ? "اطلب خدمة" : "Order a service", item: c.p("order.html") }
    ] }
  } }) + body + foot(c);
}

function servicePage(s, c) {
  const T = c.T;
  const v = svcView(s, c.lang);
  const cat = CATS.find((k) => k.id === s.cat);
  const related = SERVICES.filter((x) => x.cat === s.cat && x.slug !== s.slug).slice(0, 3);
  const msg = fill(T.servicePage.waMsg, { name: v.name, price: priceOf(s, c.lang), delivery: v.delivery });
  const body = `
${band2(c, `<div class="crumb"><a href="${c.p("index.html")}">${T.servicePage.crumbHome}</a><span>/</span><a href="${c.p("services.html")}">${T.servicePage.crumbServices}</a><span>/</span><span class="crumb__now">${v.name}</span></div><h1 class="huge lines"><span class="ln"><span style="--i:0">${v.name}</span></span></h1><p class="lead v2hero__lead">${v.short}</p><div class="v2hero__chipsrow"><span class="chip chip--green">${fill(T.servicePage.deliveryChip, { d: v.delivery })}</span><span class="chip">${catTitle(s.cat, c.lang)}</span><span class="chip">${fill(T.servicePage.numChip, { n: s.n })}</span></div>`)}
<section class="svc-hero"><div class="wrap svc-hero__in">
<div>
<div class="panel" style="margin-top:22px"><h2>${T.servicePage.whatYouGet}</h2><ul class="ticks">${v.includes.map((i) => `<li>${TICK}<span>${i}</span></li>`).join("")}</ul></div>
<div class="panel" style="margin-top:16px"><h2>${T.servicePage.forWho}</h2><p class="small muted" style="line-height:1.9">${v.forWho}</p></div>
</div>
<div class="pricebox reveal">
<div class="tiny muted" style="font-weight:700;letter-spacing:1px">${T.servicePage.priceLabel}</div>
<div class="pricebox__num">${priceOf(s, c.lang)}</div>
<span class="offer-tag">${T.servicePage.foundingPrice}</span>
<hr>
<div class="summary__row" style="padding:0"><span class="muted small">${T.servicePage.deliveryLabel}</span><b>${v.delivery}</b></div>
<hr>
<div class="summary__row" style="padding:0"><span class="muted small">${T.servicePage.depositLabel}</span><b>${T.servicePage.deposit}</b></div>
<hr>
<div class="summary__row" style="padding:0"><span class="muted small">${T.servicePage.guaranteeLabel}</span><b>${T.servicePage.guarantee}</b></div>
<hr>
<button class="btn btn--coral btn--block" type="button" data-add="${s.slug}" style="margin-top:2px">${CARTICON} ${T.servicePage.addToCart}</button>
<a class="btn btn--wa" style="margin-top:10px" href="${waLink(msg)}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.servicePage.waOrder}</a>
<a class="btn btn--ghost" style="margin-top:10px" href="${c.p("order.html")}">${T.servicePage.moreDetails}</a>
<p class="tiny muted" style="margin-top:12px">${T.servicePage.priceNote}</p>
</div>

</div></section>

<section class="section--tight"><div class="wrap">
<div class="reveal"><span class="kicker">${T.servicePage.stepsKicker}</span><h2 class="h2" style="font-size:1.5rem">${T.servicePage.stepsTitle}</h2></div>
<div class="steps" style="margin-top:18px">
${T.servicePage.steps.map(([h, p], i) => `<div class="step"><span class="step__n">${i + 1}</span><div><h3>${h}</h3><p>${p}</p></div></div>`).join("")}
</div></div></section>

<section class="section--tight"><div class="wrap"><div class="reveal"><span class="kicker">${T.servicePage.faqKicker}</span><h2 class="h2" style="font-size:1.5rem">${T.servicePage.faqTitle}</h2></div>
<div style="margin-top:16px">${faqBlock(c, T.faq.slice(0, 3))}</div></div></section>

${related.length ? `<section class="section--tight"><div class="wrap"><div class="reveal"><span class="kicker">${T.servicePage.relatedKicker}</span><h2 class="h2" style="font-size:1.5rem">${T.servicePage.relatedTitle}</h2></div>
<div class="grid grid--3" style="margin-top:18px">${related.map((x) => serviceCard(x, c)).join("")}</div></div></section>` : ""}
${band(c)}`;
  return head(c, {
    title: `${v.name} — ${priceOf(s, c.lang)} | ${c.brand}`,
    desc: fill(T.servicePage.metaDesc, { short: v.short, price: priceOf(s, c.lang), delivery: v.delivery }),
    active: "services.html",
    jsonld: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Service", name: v.name, description: v.short, url: c.abs,
          serviceType: catTitle(s.cat, c.lang), provider: { "@type": "Organization", name: c.brand, url: SITE },
          areaServed: { "@type": "Country", name: "EG" },
          offers: s.priceMax
            ? { "@type": "AggregateOffer", lowPrice: String(s.price), highPrice: String(s.priceMax), priceCurrency: "EGP", availability: "https://schema.org/InStock" }
            : { "@type": "Offer", price: String(s.price), priceCurrency: "EGP", availability: "https://schema.org/InStock", url: c.abs }
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: T.servicePage.crumbHome, item: c.lang === "ar" ? SITE : SITE + "en/" },
            { "@type": "ListItem", position: 2, name: T.servicePage.crumbServices, item: c.p("services.html") },
            { "@type": "ListItem", position: 3, name: v.name, item: c.abs }
          ]
        }
      ]
    }
  }) + body + foot(c, waLink(msg), T.servicePage.waOrder, { price: priceOf(s, c.lang), delivery: v.delivery });
}


/* ---------- prices + city pages ---------- */
const PRICE_T = {
  ar: {
    kicker: "الأسعار", title: "الأسعار",
    lead: "كل خدمة بسعرها ومدة تسليمها، وكل رقم بتدفعه مكتوب قبل ما نبدأ.",
    tableTitle: "كل الخدمات وأسعارها",
    th: ["الخدمة", "السعر", "مدة التسليم"],
    note: "الأسعار بالجنيه المصري. الأرقام تقدير مبدئي، وبنأكد السعر والمدة في الاتفاقية قبل بدء الشغل.",
    trust: [["الدفع", "50% مقدم، والباقي بعد الاستلام"], ["الضمان", "30 يوم بعد التسليم"], ["بداية المدة", "من يوم الاتفاق واستلام المحتوى المطلوب"]],
    ctaTitle: "محتاج عرض سعر لشغلك؟",
    ctaText: "ابعتلنا اللي محتاجه، ونرد عليك بسعر ومدة مكتوبين.",
    more: "تفاصيل الخدمة",
    citiesTitle: "بنشتغل مع شركات في كل محافظات مصر",
    metaTitle: "أسعار تصميم المواقع والمتاجر — سحاب ويب تكنولوجي",
    metaDesc: "أسعار كل الخدمات بالجنيه المصري: مواقع، متاجر، هوية، سوشيال، إعلانات. السعر ومدة التسليم مكتوبين قبل بدء الشغل."
  },
  en: {
    kicker: "Prices", title: "Prices",
    lead: "Every service with its price and delivery time, and every number you pay is written before we start.",
    tableTitle: "Every service and its price",
    th: ["Service", "Price", "Delivery"],
    note: "Prices are in Egyptian pounds. We confirm the final price and the delivery time on WhatsApp before any work starts.",
    trust: [["Payment", "50% up front, the rest on delivery"], ["Guarantee", "30 days after delivery"], ["Clock starts", "the day we agree and receive your content"]],
    ctaTitle: "Need a quote for your work?",
    ctaText: "Send us what you need and we reply with a written price and delivery time.",
    more: "Service details",
    citiesTitle: "We work with companies across Egypt",
    metaTitle: "Prices for websites and stores — Sahab Web Technology",
    metaDesc: "Prices for every service in Egyptian pounds: websites, stores, identity, social, ads. The price and delivery time are written before work starts."
  }
};

const CITIES = {
  cairo: {
    ar: { name: "القاهرة", title: "تصميم مواقع ومتاجر في القاهرة", lead: "شغل نضيف لشركات ومحلات القاهرة، من غير ما تحتاج تقابل حد.",
      body: "في القاهرة العميل بيدوّر على شغلك على جوجل قبل ما يسأل حد. بنبني مواقع ومتاجر بتشتغل على الموبايل وبتخلّي العميل يوصل لك في خطوتين.",
      areas: ["المعادي", "مصر الجديدة", "مدينة نصر", "التجمع الخامس", "وسط البلد", "مدينتي"],
      how: "الشغل كله بيتم عن بُعد: اتفاق على واتساب، استلام المحتوى، ومراجعة أول نسخة أونلاين. لو محتاج اجتماع، بنحدد ميعاد." },
    en: { name: "Cairo", title: "Websites and stores for Cairo businesses", lead: "Clean work for Cairo companies and shops, without needing to meet anyone.",
      body: "Cairo moves fast, and your customer searches Google before asking anyone. We build sites and stores that work on a phone and get the customer to you in two steps.",
      areas: ["Maadi", "Heliopolis", "Nasr City", "Fifth Settlement", "Downtown", "Madinaty"],
      how: "All the work happens remotely: we agree on WhatsApp, receive your content, and review the first version online. If you need a meeting, we set a time." }
  },
  giza: {
    ar: { name: "الجيزة", title: "تصميم مواقع ومتاجر في الجيزة", lead: "موقع شغّال لشركات ومحلات الجيزة، بسعر ومدة مكتوبين.",
      body: "من الدقي والمهندسين لحد أكتوبر والشيخ زايد، الشركات في الجيزة بتشتغل مع عملاء بيقارنوا قبل ما يختاروا. الموقع هو أول حاجة بيشوفوها.",
      areas: ["الدقي", "المهندسين", "الهرم", "فيصل", "الشيخ زايد", "6 أكتوبر"],
      how: "بنشتغل عن بُعد مع شركات الجيزة زي القاهرة بالظبط: واتساب، محتوى، مراجعة، تسليم." },
    en: { name: "Giza", title: "Websites and stores for Giza businesses", lead: "A working site for Giza companies and shops, with the price and delivery time written down.",
      body: "From Dokki and Mohandessin to October and Sheikh Zayed, Giza businesses deal with customers who compare before they choose. The site is the first thing they see.",
      areas: ["Dokki", "Mohandessin", "Haram", "Faisal", "Sheikh Zayed", "6th of October"],
      how: "We work remotely with Giza companies exactly as with Cairo: WhatsApp, content, review, delivery." }
  },
  qalyubia: {
    ar: { name: "القليوبية", title: "تصميم مواقع ومتاجر في القليوبية", lead: "موقع بيفتح بسرعة على الموبايل لشركات ومحلات القليوبية.",
      body: "في بنها وشبرا الخيمة والقناطر، العميل بيدوّر على الموبايل وبيقفل الصفحة لو اتأخرت. بنبني مواقع خفيفة بتفتح في أقل من ثانيتين.",
      areas: ["بنها", "شبرا الخيمة", "القناطر الخيرية", "الخانكة", "قليوب", "طوخ"],
      how: "التعامل كله عن بُعد، والدفع 50% مقدم والباقي بعد الاستلام." },
    en: { name: "Qalyubia", title: "Websites and stores for Qalyubia businesses", lead: "A site that opens fast on a phone for Qalyubia companies and shops.",
      body: "In Banha, Shubra El Kheima and Qanater, the customer searches on a phone and closes the page if it is slow. We build light sites that open in under two seconds.",
      areas: ["Banha", "Shubra El Kheima", "Qanater El Khayreya", "Khanka", "Qalyub", "Tukh"],
      how: "Everything is handled remotely, with 50% up front and the rest on delivery." }
  }
};

function pricesPage(c) {
  const T = c.T, P = PRICE_T[c.lang];
  const rows = CATS.map((cat) => {
    const list = SERVICES.filter((s) => s.cat === cat.id);
    if (!list.length) return "";
    return `<tr class="prices__cat"><td colspan="3">${catTitle(cat.id, c.lang)}</td></tr>` +
      list.map((s) => `<tr><td><a href="${c.p("services/" + s.slug + ".html")}">${svcView(s, c.lang).name}</a></td><td class="prices__num">${priceOf(s, c.lang)}</td><td class="prices__time">${svcView(s, c.lang).delivery}</td></tr>`).join("");
  }).join("");
  const body = `
${band2(c, `<span class="kicker">${P.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${P.title}</span></span></h1><p class="lead v2hero__lead">${P.lead}</p>`)}
<section class="section" style="padding-top:26px"><div class="wrap">
<h2 class="h2" style="font-size:1.5rem">${P.tableTitle}</h2>
<div class="prices__wrap"><table class="prices"><thead><tr><th>${P.th[0]}</th><th>${P.th[1]}</th><th>${P.th[2]}</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="small muted" style="margin-top:12px">${P.note}</p>
<div class="grid grid--3" style="margin-top:22px">${P.trust.map(([h, p]) => `<div class="panel"><b>${h}</b><p class="small muted" style="margin-top:6px">${p}</p></div>`).join("")}</div>
</div></section>
<section class="section--tight"><div class="wrap"><div class="reveal"><span class="kicker">${T.servicePage.faqKicker}</span><h2 class="h2" style="font-size:1.5rem">${T.servicePage.faqTitle}</h2></div>
<div style="margin-top:16px">${faqBlock(c, T.faq.slice(0, 3))}</div></div></section>
<section class="section--tight"><div class="wrap"><div class="reveal"><h2 class="h2" style="font-size:1.4rem">${P.citiesTitle}</h2></div>
<div class="grid grid--3" style="margin-top:16px">${Object.keys(CITIES).map((k) => `<a class="panel" href="${c.p(k + ".html")}"><b>${CITIES[k][c.lang].title}</b><p class="small muted" style="margin-top:6px">${CITIES[k][c.lang].lead}</p></a>`).join("")}</div>
<div class="terms__cta reveal" style="margin-top:22px"><p><b>${P.ctaTitle}</b> ${P.ctaText}</p><a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.header.cta}</a></div>
</div></section>`;
  return head(c, { title: P.metaTitle, desc: P.metaDesc, active: "prices.html", jsonld: {
    "@context": "https://schema.org", "@type": "ItemList",
    name: P.metaTitle, description: P.metaDesc,
    numberOfItems: SERVICES.length,
    itemListElement: SERVICES.map((sv, i) => ({
      "@type": "ListItem", position: i + 1,
      item: { "@type": "Service", name: svcView(sv, c.lang).name, serviceType: catTitle(sv.cat, c.lang),
              url: c.p("services/" + sv.slug + ".html"),
              offers: { "@type": "Offer", price: String(sv.price), priceCurrency: "EGP", availability: "https://schema.org/InStock" } }
    }))
  } }) + body + foot(c);
}

function cityPage(c, key) {
  const T = c.T, C = CITIES[key][c.lang];
  const picks = ["landing-page", "website-5-pages", "online-store", "logo-identity"].map((slug) => SERVICES.find((s) => s.slug === slug)).filter(Boolean);
  const body = `
${band2(c, `<span class="kicker">${C.name}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${C.title}</span></span></h1><p class="lead v2hero__lead">${C.lead}</p>`)}
<section class="section" style="padding-top:26px"><div class="wrap wrap--narrow">
<p class="lead" style="font-size:1.05rem">${C.body}</p>
<div class="chips" style="margin-top:16px">${C.areas.map((a) => `<span class="chip">${a}</span>`).join("")}</div>
<h2 class="h2" style="font-size:1.35rem;margin-top:28px">${c.lang === "ar" ? "إزاي بنشتغل" : "How we work"}</h2>
<p class="small muted" style="margin-top:8px;line-height:1.9">${C.how}</p>
</div></section>
<section class="section--tight"><div class="wrap"><div class="grid grid--2">${picks.map((s) => serviceCard(s, c)).join("")}</div></div></section>
<section class="section--tight"><div class="wrap"><div class="reveal"><span class="kicker">${T.servicePage.faqKicker}</span><h2 class="h2" style="font-size:1.3rem">${T.servicePage.faqTitle}</h2></div>
<div style="margin-top:14px">${faqBlock(c, T.faq.slice(0, 3))}</div>${faqLd(T.faq.slice(0, 3))}
<div class="terms__cta reveal" style="margin-top:20px"><p><b>${c.lang === "ar" ? "شغلك في " + C.name + "؟" : "Your business is in " + C.name + "?"}</b> ${c.lang === "ar" ? "ابعتلنا على واتساب وقولنا محتاج إيه." : "Message us on WhatsApp and tell us what you need."}</p><a class="btn btn--coral" href="${c.plain}" target="_blank" rel="noopener noreferrer">${WAICON} ${T.header.cta}</a><a class="btn btn--ghost" href="${c.p("prices.html")}">${PRICE_T[c.lang].title} ${ARROW}</a></div>
</div></section>`;
  return head(c, {
    title: `${C.title} | ${c.brand}`,
    desc: C.lead,
    active: key + ".html",
    jsonld: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Service", name: C.title, description: C.body, url: c.abs,
          serviceType: T.servicePage.metaServiceType || undefined,
          provider: { "@type": "Organization", name: c.brand, url: SITE },
          areaServed: { "@type": "Country", name: "EG" },
          offers: {
            "@type": "AggregateOffer",
            lowPrice: Math.min(...SERVICES.map((x) => x.price)),
            highPrice: Math.max(...SERVICES.map((x) => x.priceMax || x.price)),
            priceCurrency: "EGP"
          }
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: T.servicePage.crumbHome, item: c.lang === "ar" ? SITE : SITE + "en/" },
            { "@type": "ListItem", position: 2, name: PRICE_T[c.lang].title, item: c.p("prices.html") },
            { "@type": "ListItem", position: 3, name: C.name, item: c.abs }
          ]
        }
      ]
    }
  }) + body + foot(c);
}

/* ---------- write ---------- */
const ARD = "٠١٢٣٤٥٦٧٨٩";
const fixDigits = (html) => html.replace(/[٠-٩]/g, (d) => String(ARD.indexOf(d)));

const AUTH = authPages({ head, foot, band2, cssv: ASSET_V });
const NOINDEX_PAGES = new Set(["login.html", "account.html", "admin.html", "order-print.html"]);
const OFF_PAGES = new Set(["order.html", "cart.html", "order-detail.html", "order-print.html"]);
const PAGES_ALL = [
  ["index.html", homePage],
  ["services.html", servicesPage],
  ["offers.html", offersPage],
  ["order.html", orderPage],
  ["cart.html", cartPage],
  ["terms.html", termsPage],
  ["privacy.html", privacyPage],
  ["refund.html", refundPage],
  ["faq.html", faqPage],
  ["agreement.html", agreementPage],
  ["prices.html", pricesPage],
  ["cairo.html", (c) => cityPage(c, "cairo")],
  ["giza.html", (c) => cityPage(c, "giza")],
  ["qalyubia.html", (c) => cityPage(c, "qalyubia")],
  ["login.html", AUTH.loginPage],
  ["account.html", AUTH.accountPage],
  ["admin.html", AUTH.adminPage],
  ["order-detail.html", AUTH.orderDetailPage],
  ["order-print.html", AUTH.orderPrintPage],
];
const PAGES = ORDERS_ENABLED ? PAGES_ALL : PAGES_ALL.filter(([f]) => !OFF_PAGES.has(f));

const NF3D = `<style>
/* 3D cloud, 404 page only: CSS transforms, no images, no JS, no library */
.nf3d{width:min(240px,64vw);aspect-ratio:2/1;margin:12px auto 2px;perspective:640px;pointer-events:none}
.nf3d__s{position:relative;width:100%;height:100%;transform-style:preserve-3d;animation:nf3d 26s linear infinite}
.nf3d__s i{position:absolute;left:50%;top:50%;width:54%;height:56%;margin:-28% 0 0 -27%;border-radius:50%;
  background:radial-gradient(circle at 38% 34%,rgba(255,255,255,.92),rgba(255,255,255,.10) 72%);
  filter:blur(9px);opacity:.55;transform-style:preserve-3d}
.nf3d__s i:nth-child(1){transform:translate3d(-46%,10%,40px) scale(1.05)}
.nf3d__s i:nth-child(2){transform:translate3d(30%,6%,20px) scale(.92)}
.nf3d__s i:nth-child(3){transform:translate3d(-8%,-26%,-10px) scale(1.12)}
.nf3d__s i:nth-child(4){transform:translate3d(-30%,20%,-40px) scale(.86)}
.nf3d__s i:nth-child(5){transform:translate3d(36%,-14%,-60px) scale(.78)}
.nf3d__s i:nth-child(6){transform:translate3d(0,24%,60px) scale(1)}
@keyframes nf3d{from{transform:rotateX(-14deg) rotateY(0)}to{transform:rotateX(-14deg) rotateY(360deg)}}
@media (prefers-reduced-motion:reduce){.nf3d__s{animation:none;transform:rotateX(-14deg) rotateY(-22deg)}}
@media (max-width:420px){.nf3d{width:min(190px,60vw)}}
</style>
<div class="nf3d" aria-hidden="true"><div class="nf3d__s"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;

function notFoundPage(c) {
  const T = c.T;
  const ar = c.lang === "ar";
  const body = `
${band2(c, `<h1 class="huge lines"><span class="ln"><span style="--i:0">${ar ? "الصفحة مش موجودة." : "Page not found."}</span></span></h1><p class="lead v2hero__lead">${ar ? "الرابط ده مش موجود أو اتنقل. من هنا تقدر تكمل:" : "This link does not exist or has moved. Pick up from here:"}</p>${NF3D}`)}
<section class="section"><div class="wrap wrap--narrow">
<div class="terms__cta" style="margin-top:8px">
<a class="btn btn--coral" href="${c.p("index.html")}">${ar ? "الرئيسية" : "Home"}</a>
<a class="btn btn--ghost" href="${c.p("services.html")}">${ar ? "الخدمات والأسعار" : "Services and prices"}</a>
<a class="btn btn--ghost" href="${c.p("order.html")}">${ar ? "اطلب خدمة" : "Order a service"}</a>
<a class="btn btn--wa" href="${c.plain}" target="_blank" rel="noopener noreferrer">${ar ? "كلّمنا على واتساب" : "Talk to us on WhatsApp"}</a>
</div>
</div></section>`;
  return head(c, { title: (ar ? "الصفحة مش موجودة | " : "Page not found | ") + c.brand, desc: ar ? "الرابط ده مش موجود." : "This link does not exist.", active: "" }) + body + foot(c);
}

// preview: design-clean copy of the homepage. Not linked from any live page.
{
  const cPv = ctx("ar", "preview/account.html");
  fs.mkdirSync(path.join(ROOT, "preview"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "preview", "account.html"), fixDigits(AUTH.previewAccountPage(cPv)));

  const c = ctx("ar", "preview/clean.html");
  let html = homePage(c);
  html = html.replace("<body>", '<body class="pv">');
  html = html.replace("</head>", '<link rel="stylesheet" href="../assets/css/preview-clean.css">\n<meta name="robots" content="noindex,nofollow">\n</head>');
  fs.mkdirSync(path.join(ROOT, "preview"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "preview", "clean.html"), fixDigits(html));
}

{
  const cAr = ctx("ar", "404.html");
  fs.writeFileSync(path.join(ROOT, "404.html"), fixDigits(notFoundPage(cAr)));
  const cEn = ctx("en", "404.html");
  fs.writeFileSync(path.join(ROOT, "en", "404.html"), fixDigits(notFoundPage(cEn)));
}

const written = [];
for (const lang of LANGS) {
  const outRoot = lang === "ar" ? ROOT : path.join(ROOT, "en");
  fs.mkdirSync(path.join(outRoot, "services"), { recursive: true });
  for (const [file, fn] of PAGES) {
    const c = ctx(lang, file);
    fs.writeFileSync(path.join(outRoot, file), fixDigits(fn(c)));
    written.push((lang === "ar" ? "" : "en/") + file);
  }
  for (const s of SERVICES) {
    const file = "services/" + s.slug + ".html";
    const c = ctx(lang, file);
    fs.writeFileSync(path.join(outRoot, file), fixDigits(servicePage(s, c)));
    written.push((lang === "ar" ? "" : "en/") + file);
  }
}

// catalog for the client (both languages, keyed by slug)
const catFor = (lang) => Object.fromEntries(SERVICES.map((s) => {
  const v = svcView(s, lang);
  return [s.slug, { slug: s.slug, name: v.name, price: s.price, unit: lang === "ar" ? (s.unit || "") : (UNITS_EN[s.unit] || ""), from: !!(s.priceFrom || s.priceMax), delivery: v.delivery }];
}));
fs.writeFileSync(path.join(ROOT, "assets", "js", "catalog.js"),
  "window.SAHAB_CATALOG=" + JSON.stringify({ ar: catFor("ar"), en: catFor("en") }) + ";\n");

// sitemap + robots
const urls = [];
for (const lang of LANGS) {
  const base = SITE + (lang === "ar" ? "" : "en/");
  for (const [file] of PAGES) {
    if (NOINDEX_PAGES.has(file)) continue;
    if (file === "order.html" || file === "cart.html") continue; // 301 -> صفحات تانية، مينفعش تبقى في السايت ماب
    urls.push({ u: base + (file === "index.html" ? "" : file.replace(/\.html$/, "")), lang });
  }
  for (const s of SERVICES) urls.push({ u: base + "services/" + s.slug, lang });
}
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  urls.map(({ u, lang }) => {
    const twin = lang === "ar" ? SITE + "en/" + u.slice(SITE.length) : SITE + u.slice(SITE.length + 3);
    return `  <url><loc>${u}</loc><lastmod>${new Date().toISOString().slice(0,10)}</lastmod><changefreq>monthly</changefreq><priority>${u === SITE ? "1.0" : "0.8"}</priority><xhtml:link rel="alternate" hreflang="ar" href="${lang === "ar" ? u : twin}"/><xhtml:link rel="alternate" hreflang="en" href="${lang === "en" ? u : twin}"/></url>`;
  }).join("\n") +
  `\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(ROOT, "manifest.webmanifest"), JSON.stringify({
  name: BRAND.full, short_name: BRAND.name, lang: "ar", dir: "rtl",
  start_url: "./", display: "standalone", background_color: "#0B1829", theme_color: "#0B1829",
  icons: [
    { src: "assets/img/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "assets/img/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "assets/img/favicon.svg", sizes: "any", type: "image/svg+xml" }
  ]
}, null, 2));

const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#0E1E36"/><circle cx="24" cy="24" r="15" fill="none" stroke="#F2F4F7" stroke-width="2.4"/><text x="24" y="31" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="20" fill="#FAF4E9">S</text></svg>`;
fs.writeFileSync(path.join(ROOT, "assets/img/favicon.svg"), fav);
console.log("pages:", written.length, "| ar:", PAGES.length + SERVICES.length, "| en:", PAGES.length + SERVICES.length);

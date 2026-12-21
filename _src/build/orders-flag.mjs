// علم ORDERS_ENABLED=false: نسخة «واتساب بس».
// - بتشيل صفحات الطلب والسلة والتتبع والحاسبة المرتبطة بالطلب
// - وكل زر طلب بيحوّل على واتساب
// Usage: node _src/build/orders-flag.mjs   (بعد build.mjs وقبل minify)
import fs from "node:fs";
import path from "node:path";
const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const FLAGS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data/flags.json"), "utf8")); } catch { return {}; } })();
const ON = process.env.ORDERS_ENABLED ? process.env.ORDERS_ENABLED !== "false" : FLAGS.orders_enabled !== false;
const WA = "https://wa.me/201101329027";
const OFF = ["order.html", "order-v2.html", "cart.html", "quick-v2.html", "status-v2.html", "order-detail.html", "order-print.html"];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return e.name === "assets" || e.name.startsWith(".") ? [] : walk(p);
  return e.name.endsWith(".html") ? [p] : [];
});
const SRC = path.join(ROOT, "_src/pages");
const PAGES = ["order.html", "order-v2.html", "cart.html", "quick-v2.html", "status-v2.html",
  "order-detail.html", "order-print.html",
  "en/order.html", "en/cart.html", "en/quick-v2.html", "en/status-v2.html",
  "en/order-detail.html", "en/order-print.html"];
const STUB = (up, en) => `<!doctype html><html lang="${en ? "en" : "ar"}" dir="${en ? "ltr" : "rtl"}"><head><meta charset="utf-8">
<meta name="robots" content="noindex,nofollow"><title>${en ? "Order on WhatsApp — Sahab" : "الطلب على واتساب — سحاب"}</title>
<meta http-equiv="refresh" content="0;url=${up}"><link rel="canonical" href="${up}"></head>
<body style="font-family:system-ui;padding:40px;text-align:center">
<p>${en ? "Orders on this version go straight to WhatsApp." : "الطلب في النسخة دي على واتساب مباشرة."}</p>
<p><a href="${up}">${en ? "Back to home" : "الرجوع للرئيسية"}</a> · <a href="${WA}">WhatsApp</a></p>
<script>location.replace("${up}")</script></body></html>`;

// الملفات الأصلية عايشة دايمًا في _src/pages — البناء هو اللي بيقرر يعرضها ولا يحط ستَب
let written = 0;
for (const rel of PAGES) {
  const src = path.join(SRC, rel), dst = path.join(ROOT, rel);
  if (ON) {
    if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); written++; }
  } else {
    const up = rel.startsWith("en/") ? "../" : "";
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, STUB(up || "./", rel.startsWith("en/")));
    written++;
  }
}
if (ON) { console.log(`orders-flag: النسخة الكاملة — رجّعت ${written} صفحة من _src/pages`); process.exit(0); }
console.log(`orders-flag: نسخة «واتساب بس» — ${written} صفحة بقت ستَب تحويل`);
let rewired = 0;
const linkRe = /href="((?:\.\.\/)?(?:en\/)?(order|order-v2|cart|quick-v2|status-v2|order-detail|order-print)\.html[^"]*)"/g;
const jsRe = /location\.href='(?:\.\.\/)?(order-v2|order|quick-v2|cart)\.html[^']*'/g;
for (const f of walk(ROOT)) {
  const t0 = fs.readFileSync(f, "utf8");
  let t = t0.replace(linkRe, `href="${WA}" target="_blank" rel="noopener"`);
  t = t.replace(jsRe, `location.href='${WA}'`);
  if (t !== t0) { fs.writeFileSync(f, t); rewired++; }
}
console.log(`orders-flag: حوّلت أزرار الطلب في ${rewired} صفحة`);

// الـredirects القديمة كانت بتودّي على صفحات الطلب — في نسخة «واتساب بس» تودّي على الرئيسية
const rd = path.join(ROOT, "_redirects");
if (fs.existsSync(rd)) {
  const lines = fs.readFileSync(rd, "utf8").split("\n");
  const out = lines.map((l) => /^\/(order|order\.html|cart|cart\.html|quick-v2|status-v2|order-v2)/.test(l)
    ? l.split(/\s+/)[0] + "  /  302"
    : l);
  fs.writeFileSync(rd, out.join("\n"));
  console.log("orders-flag: _redirects بتروح على الرئيسية");
}

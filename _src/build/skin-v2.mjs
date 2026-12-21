/* يكسو صفحات v2 بهيدر وفوتر الموقع نفسه — من index.html المولّد من البيلد.
   يتشغّل بعد البيلد: node _src/build/skin-v2.mjs
   آمن للتشغيل المتكرر (markers). */
import fs from "node:fs";
import path from "node:path";
const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
// admin-v2.html مستثناة عمدًا: ليها شريط تنقل إداري مستقل، ومش بتاخد هيدر/فوتر الموقع العام
const PAGES = ["calc-v2.html", "quick-v2.html", "order-v2.html", "status-v2.html"];
const START = "<!-- v2-shell:start -->", END = "<!-- v2-shell:end -->";

const idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const grab = (open, close) => {
  const i = idx.indexOf(open); if (i < 0) throw new Error("not found: " + open);
  const j = idx.indexOf(close, i); if (j < 0) throw new Error("no close: " + close);
  return idx.slice(i, j + close.length);
};
let header = grab('<header class="header">', "</header>");
let footer = grab('<footer class="footer">', "</footer>");

/* صفحات v2: السلة/الحساب/اللغة/الوضع الفاتح مالهمش لازمة عليها */
header = header
  .replace(/\s*<a class="lang-btn"[^>]*>.*?<\/a>/s, "")
  .replace(/\s*<a class="cart-btn" id="acctBtn".*?<\/a>/s, "")
  .replace(/\s*<a class="cart-btn" id="cartBtn".*?<\/a>/s, "")
  .replace(/\s*<button class="theme-toggle".*?<\/button>/s, "")
  .replace(/\s*<a class="lang-btn lang-btn--panel".*?<\/a>/s, "")
  .replace(/\s*<button class="theme-toggle theme-toggle--panel".*?<\/button>/s, "")
  .replace('<div class="panel__tools">', '<div class="panel__tools" hidden>');

const navExtra = '<a href="calc-v2.html">احسب سعرك</a><a href="quick-v2.html">اطلب في دقيقة</a>';
header = header.replace('<a href="order.html">اطلب</a></nav>', '<a href="order.html">اطلب</a>' + navExtra + "</nav>");
header = header.replace('<a href="order.html">اطلب</a><a href="account.html">حسابي</a></div>',
  '<a href="order.html">اطلب</a><a href="calc-v2.html">احسب سعرك</a><a href="quick-v2.html">اطلب في دقيقة</a><a href="account.html">حسابي</a></div>');

let n = 0;
for (const f of PAGES) {
  const p = path.join(ROOT, f);
  let s = fs.readFileSync(p, "utf8");
  // الصفحة دي بتتسكّن مرة واحدة: العلامات بتتشال في minify فالتكرار بيضيف نسخة زيادة كل بناء
  if (s.includes('<main id="main">') && s.includes("assets/js/site.min.js")) { n++; continue; }
  s = s.replace(new RegExp("\\n?" + START + "[\\s\\S]*?" + END, "g"), "");
  let h = header.replace('href="' + f + '"', 'href="' + f + '" aria-current="page"');
  const shell = "\n" + START + "\n" + h + "\n<main id=\"main\">\n" + END + "\n";
  s = s.replace(/<body([^>]*)>/, (m) => m + shell);
  const footShell = "\n" + START + "\n</main>\n" + footer + "\n" + END + "\n";
  s = s.replace(/<\/body>/, footShell + "</body>");
  if (!s.includes("assets/js/site.min.js")) s = s.replace("</head>", '<script src="assets/js/site.min.js" defer></script>\n</head>');
  fs.writeFileSync(p, s);
  n++;
}
console.log("skinned", n, "pages");

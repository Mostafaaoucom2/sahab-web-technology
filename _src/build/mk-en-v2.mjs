// Builds the English twin of a hand-made v2 page from its Arabic source plus a dictionary.
// Refuses to write the file if any Arabic text is left, so a page never ships half translated.
// Usage: node _src/build/mk-en-v2.mjs status-v2
import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const name = process.argv[2];
if (!name) { console.error("usage: mk-en-v2.mjs <page-name>  (e.g. status-v2)"); process.exit(1); }

const ORIGIN = ((process.env.SAHAB_SITE_ORIGIN || "https://review-phase-1.sahab-web-technology.pages.dev/").trim()).replace(/\/+$/, "") + "/";
const src = path.join(ROOT, name + ".html");
const out = path.join(ROOT, "en", name + ".html");
const dictPath = path.join(ROOT, "_src", "build", "en-dict", name + ".json");

let html = fs.readFileSync(src, "utf8");
const dict = JSON.parse(fs.readFileSync(dictPath, "utf8"));

// longest keys first so a short key never eats part of a longer one
const keys = Object.keys(dict).sort((a, b) => b.length - a.length);
// several passes: replacing a long phrase can expose a shorter one (e.g. "حالة الطلب" -> "حالة Order")
for (let pass = 0; pass < 5; pass++) {
  const before = html;
  for (const k of keys) html = html.split(k).join(dict[k]);
  if (html === before) break;
}

// paths: the page now lives one directory deeper
html = html.split('="assets/').join('="../assets/');
html = html.split("url(assets/").join("url(../assets/");
html = html.split('="preview/').join('="../preview/');

// document language and direction
html = html.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">');

// canonical, og:url, hreflang pair, alternate
const arUrl = ORIGIN + name;
const enUrl = ORIGIN + "en/" + name;
html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${enUrl}">`);
html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${enUrl}">`);
html = html.replace(/<link rel="alternate" hreflang="ar" href="[^"]*">/g, `<link rel="alternate" hreflang="ar" href="${arUrl}">`);
html = html.replace(/<link rel="alternate" hreflang="en" href="[^"]*">/g, `<link rel="alternate" hreflang="en" href="${enUrl}">`);
html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${ORIGIN}assets/img/og.png">`);

// no Arabic may survive
const left = [...new Set((html.match(/[\u0600-\u06FF][\u0600-\u06FF\s\u060C\u061B\u061F!\u0640A-Za-z0-9%.\-()]*/g) || []).map((s) => s.trim()).filter(Boolean))];
if (left.length) {
  console.error(`✗ ${left.length} نص عربي لسه موجود — الملف مش هيتكتب:`);
  for (const s of left.slice(0, 40)) console.error("   - " + s.slice(0, 90));
  process.exit(1);
}
fs.writeFileSync(out, html);
console.log(`✓ ${path.relative(ROOT, out)} (${html.length} bytes)`);

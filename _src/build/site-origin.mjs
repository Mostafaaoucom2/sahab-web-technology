// Rewrites the absolute site origin inside the hand-made v2 pages (canonical, og:url, og:image, JSON-LD urls)
// so every page uses the same origin as build.mjs. Runs after build.mjs and before csp.mjs.
// Origin comes from SAHAB_SITE_ORIGIN, with the same preview default as build.mjs.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const DEFAULT_ORIGIN = "https://sahab-web-technology.pages.dev/";
const ORIGIN = ((process.env.SITE_ORIGIN || process.env.SAHAB_SITE_ORIGIN || DEFAULT_ORIGIN).trim()).replace(/\/+$/, "") + "/";

const KNOWN = [
  "https://mostafaaoucom2.github.io/sahab-web-technology/",
  "https://sahab-web-technology.pages.dev/",
  "https://review-phase-1.sahab-web-technology.pages.dev/",
];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "assets" || d.name.startsWith(".") ? [] : walk(p);
  return d.name.endsWith(".html") ? [p] : [];
});

const IS_PREVIEW = String(process.env.SAHAB_ENV || "").toLowerCase() !== "production";
const ROBOTS_TAG = '<meta name="robots" content="noindex,nofollow" data-preview="1">';
let n = 0, robots = 0;
for (const f of walk(ROOT)) {
  const s = fs.readFileSync(f, "utf8");
  let out = s;
  for (const k of KNOWN) if (k !== ORIGIN) out = out.split(k).join(ORIGIN);
  if (out !== s) n++;
  // نطاق معاينة = noindex على كل صفحة، مفيش استثناء
  if (IS_PREVIEW && !/<meta name="robots"/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, (m) => m + "\n" + ROBOTS_TAG);
    robots++;
  }
  // canonical/og:pages.dev بيحوّل .html لـ pretty URL بـ308، فالكانونيكال لازم يكون الرابط النهائي
  const pretty = (u) => u.replace(/index\.html$/i, "").replace(/\.html$/i, "");
  out = out.replace(/(<link rel="canonical" href=")([^"]*)(")/gi, (m, a, u, b) => a + pretty(u) + b);
  out = out.replace(/(<meta property="og:url" content=")([^"]*)(")/gi, (m, a, u, b) => a + pretty(u) + b);
  out = out.replace(/(<link rel="alternate" hreflang="[^"]*" href=")([^"]*)(")/gi, (m, a, u, b) => a + pretty(u) + b);
  // روابط داخلية على الصيغة النهائية بدل index.html (اللي بيعمل 308)
  out = out
    .replace(/href="(\.\.\/)?index\.html"/g, (m, up) => `href="${up || "./"}"`)
    .replace(/href="en\/index\.html"/g, 'href="en/"')
    .replace(/href="(?:https:\/\/[^"]+)?\/index\.html"/g, 'href="/"');
  if (out !== s) fs.writeFileSync(f, out);
}
console.log(`site-origin: robots noindex على ${robots} صفحة (معاينة) · ${n} pages -> ${ORIGIN}`);

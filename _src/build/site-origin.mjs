// Rewrites the absolute site origin inside the hand-made v2 pages (canonical, og:url, og:image, JSON-LD urls)
// so every page uses the same origin as build.mjs. Runs after build.mjs and before csp.mjs.
// Origin comes from SAHAB_SITE_ORIGIN, with the same preview default as build.mjs.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const DEFAULT_ORIGIN = "https://review-phase-1.sahab-web-technology.pages.dev/";
const ORIGIN = ((process.env.SAHAB_SITE_ORIGIN || DEFAULT_ORIGIN).trim()).replace(/\/+$/, "") + "/";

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

let n = 0;
for (const f of walk(ROOT)) {
  const s = fs.readFileSync(f, "utf8");
  let out = s;
  for (const k of KNOWN) if (k !== ORIGIN) out = out.split(k).join(ORIGIN);
  if (out !== s) { fs.writeFileSync(f, out); n++; }
}
console.log(`site-origin: ${n} pages -> ${ORIGIN}`);

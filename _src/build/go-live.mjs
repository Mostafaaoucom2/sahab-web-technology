// بناء الإنتاج: بينادي كل خطوات البناء بنطاق الإنتاج، وبعدها بيتأكد من النتيجة.
// Usage: node _src/build/go-live.mjs   (exit 1 = النتيجة مش سليمة، مت publishش)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const PROD = "https://sahab-web-technology.pages.dev/";
const env = { ...process.env, SITE_ORIGIN: PROD, SAHAB_ENV: "production" };
const steps = ["build", "site-origin", "skin-v2", "minify", "env-config", "csp"];
for (const s of steps) {
  const r = spawnSync(process.execPath, [path.join(ROOT, "_src/build", s + ".mjs")], { cwd: ROOT, env, encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ فشل في " + s); process.exit(1); }
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return e.name === "assets" || e.name.startsWith(".") ? [] : walk(p);
  return e.name.endsWith(".html") ? [p] : [];
});
const bad = [];
let pages = 0, robots = 0;
for (const f of walk(ROOT)) {
  const t = fs.readFileSync(f, "utf8"); pages++;
  if (t.includes("github.io")) bad.push("github.io في " + f.slice(ROOT.length + 1));
  if (t.includes('data-preview="1"')) robots++;
  for (const m of t.matchAll(/rel="canonical" href="([^"]+)"/g)) {
    if (!m[1].startsWith(PROD)) { bad.push("canonical غلط في " + f.slice(ROOT.length + 1) + " → " + m[1]); break; }
  }
}
const sm = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const smBad = (sm.match(/<loc>(?!https:\/\/sahab-web-technology\.pages\.dev\/)[^<]*<\/loc>/g) || []).length;
console.log(`go-live: ${pages} صفحة · canonical على ${PROD} · robots noindex = ${robots} · روابط سايت ماب خارج النطاق = ${smBad}`);
if (robots) bad.push(`${robots} صفحة لسه فيها noindex بتاع المعاينة — ممنوع في الإنتاج`);
if (smBad) bad.push(`${smBad} رابط في السايت ماب مش على نطاق الإنتاج`);
if (bad.length) { console.error("✗ البناء مش جاهز للنشر:\n - " + bad.slice(0, 10).join("\n - ")); process.exit(1); }
console.log("✓ البناء جاهز للنشر: صفر github.io، صفر noindex، canonical وسايت ماب على نطاق الإنتاج");

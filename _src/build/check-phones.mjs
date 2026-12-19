// يفشل البناء لو أي رقم معروض مختلف عن الرقم اللي في لينك wa.me
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const SKIP = new Set(["node_modules", ".git", "dist", "_src", "preview"]);
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (SKIP.has(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) files.push(p);
  }
})(ROOT);

let checked = 0;
const fails = [];

for (const f of files) {
  const html = readFileSync(f, "utf8");
  const wa = new Set([...html.matchAll(/wa\.me\/(\d{10,15})/g)].map((m) => m[1]));
  if (!wa.size) continue;
  const shown = [...html.matchAll(/(?:\+20|0020)[\s\-]?(1\d(?:[\s\-]?\d){8})|(?<![\d])(01\d(?:[\s\-]?\d){8})(?!\d)/g)]
    .map((m) => "20" + (m[1] || m[2]).replace(/\D/g, ""));
  for (const s of new Set(shown)) {
    checked++;
    if (!wa.has(s)) fails.push(`${f.replace(ROOT + "/", "")}: المعروض ${s} مش في أي لينك wa.me (${[...wa].join(", ")})`);
  }
}

if (fails.length) {
  console.error("✗ فحص أرقام الواتساب فشل:\n" + fails.join("\n"));
  process.exit(1);
}
console.log(`✓ فحص أرقام الواتساب عدّى — ${checked} رقم معروض في ${files.length} صفحة، كلهم مطابقين لرابط wa.me`);

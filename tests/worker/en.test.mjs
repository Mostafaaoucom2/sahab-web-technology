// الصفحات الإنجليزية: مفيش نص عربي ظاهر غير اسم البراند ومبدّل اللغة
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return e.name === "assets" || e.name.startsWith(".") ? [] : walk(p);
  return e.name.endsWith(".html") ? [p] : [];
});
const ALLOW = new Set(["سحاب", "سحاب ويب تكنولوجي", "العربي", "ع"]);
const arabic = (t) => [...t.matchAll(/[\u0600-\u06FF][^"'<>]{0,60}/g)].map((m) => m[0].trim()).filter((x) => x && !ALLOW.has(x));
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

// نصوص ظاهرة فقط: نشيل الـJSON blobs (إضافات فيها ar/en) والتعليقات
const visible = (t) => t
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<!--[\s\S]*?-->/g, " ");

for (const f of walk(path.join(ROOT, "en"))) {
  const rel = f.slice(ROOT.length + 1);
  const hits = arabic(visible(fs.readFileSync(f, "utf8")));
  ok(rel + ": مفيش عربي ظاهر", hits.length === 0, hits.slice(0, 3).join(" | "));
}
// صفحات الحاسبة/الإحصاء: النص جوه الـJS كمان
for (const rel of ["en/calc-v2.html", "en/quick-v2.html"]) {
  const hits = arabic(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  ok(rel + ": مفيش عربي في السكربت", hits.length === 0, hits.slice(0, 3).join(" | "));
}
console.log(`${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

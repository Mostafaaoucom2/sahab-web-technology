// بوابة أمان: تمنع نشر نسخة بتشاور على قاعدة المعاينة لو البيئة إنتاج.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PREVIEW_REF = "wmpdgigfbzqkdnlenshl";
const ROOT = process.cwd();
const isProd = process.env.SAHAB_ENV === "production";
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (["node_modules", ".git", "_src", "preview", "tests"].includes(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) files.push(p);
  }
})(ROOT);

const hits = files.filter((f) => readFileSync(f, "utf8").includes(PREVIEW_REF));
if (hits.length) {
  const msg = `⚠️ ${hits.length} صفحة بتشاور على قاعدة المعاينة (${PREVIEW_REF})`;
  if (isProd) { console.error(msg + " — البناء متوقف. ارجع الإعدادات للإنتاج قبل النشر."); process.exit(1); }
  console.log(msg + " — مقبول على الفرع بس.");
} else {
  console.log("✓ مفيش أي مرجع لقاعدة المعاينة");
}

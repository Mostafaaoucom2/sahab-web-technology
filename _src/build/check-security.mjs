// بوابة أمان قبل النشر: تفشل الـbuild لو حصل تسريب أو CSP ناقص.
// exit 0 = تمام · exit 1 = امنع النشر
import fs from "node:fs";
import path from "node:path";
const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const SKIP = new Set(["node_modules", ".git", "tests", "_src", "db", "docs", ".github"]);
// أي مجلد/نمط في .assetsignore مش بيتنشر — فمش بنفحصه
try {
  for (const line of fs.readFileSync(path.join(ROOT, ".assetsignore"), "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    if (t.endsWith("/")) SKIP.add(t.slice(0, -1));
  }
} catch {}
const shipped = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith(".")) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(html|js|mjs|css|json|map|txt)$/.test(e.name)) shipped.push(p);
  }
})(ROOT);

const problems = [];
const b64url = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

for (const f of shipped) {
  const t = fs.readFileSync(f, "utf8");
  const rel = path.relative(ROOT, f);
  if (/SUPABASE_SERVICE_KEY|service_role_key/i.test(t)) problems.push(`${rel}: فيه اسم مفتاح خدمة`);
  // أي JWT منشور لازم يكون anon — لو دوره service_role ده تسريب
  for (const m of t.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) {
    try {
      const payload = JSON.parse(b64url(m[0].split(".")[1]));
      if (payload.role === "service_role") problems.push(`${rel}: JWT بدور service_role`);
    } catch { /* مش JWT صالح — مش مشكلة */ }
  }
  if (f.endsWith(".html") && !/http-equiv="Content-Security-Policy"/.test(t)) problems.push(`${rel}: مفيش CSP`);
}

if (problems.length) {
  console.error("✗ فحص الأمان فشل — النشر متوقف:");
  for (const p of problems.slice(0, 20)) console.error("  - " + p);
  if (problems.length > 20) console.error(`  … و${problems.length - 20} كمان`);
  process.exit(1);
}
console.log(`✓ فحص الأمان: ${shipped.length} ملف منشور · صفر سر · CSP على كل صفحة`);

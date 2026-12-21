// العلم ORDERS_ENABLED: النسختين من نفس المصدر، ومفيش حذف من git
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

const PAGES = ["order.html", "order-v2.html", "cart.html", "quick-v2.html", "status-v2.html",
  "order-detail.html", "order-print.html", "en/order.html", "en/cart.html", "en/quick-v2.html",
  "en/status-v2.html", "en/order-detail.html", "en/order-print.html"];

// ١) المصدر الأصلي محفوظ دايمًا
for (const f of PAGES) ok("_src/pages/" + f + " موجود", fs.existsSync(path.join(ROOT, "_src/pages", f)));

// ٢) السكربت مبيحذفش أي ملف
const flag = read("_src/build/orders-flag.mjs");
ok("مفيش rmSync في orders-flag", !/rmSync|unlink/.test(flag));
ok("بيقرأ من _src/pages", flag.includes("_src/pages"));

// ٣) العلم في data/flags.json وقيمته منطقية
const fl = JSON.parse(read("data/flags.json"));
ok("flags.json فيه orders_enabled", typeof fl.orders_enabled === "boolean");

// ٤) كل صفحة معروضة في الجذر لازم تكون نفس المصدر أو ستَب تحويل
for (const f of PAGES) {
  const dst = path.join(ROOT, f);
  if (!fs.existsSync(dst)) continue;
  const t = fs.readFileSync(dst, "utf8");
  const src = read("_src/pages/" + f);
  const isStub = t.includes('http-equiv="refresh"') && t.length < src.length / 2;
  ok(f + ": نسخة أصلية أو ستَب", t === src || isStub, "الحجم " + t.length + " مقابل " + src.length);
}

// ٥) صفحة الطلب الحقيقية فيها الفورم (مش ستَب) لو العلم مفتوح
if (fl.orders_enabled) {
  ok("quick-v2.html فيها الفورم", read("quick-v2.html").includes('id="f-name"'));
} else {
  ok("quick-v2.html ستَب في نسخة واتساب", read("quick-v2.html").includes('http-equiv="refresh"'));
}

console.log(`${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

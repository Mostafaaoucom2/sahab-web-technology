// مصدر واحد للأسعار: promises.json ← services.json + prices.generated.js + صفحات الحاسبة
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pricesModule } from "../../_src/build/promises.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const P = JSON.parse(fs.readFileSync(path.join(ROOT, "data/promises.json"), "utf8"));
const ADDONS = JSON.parse(fs.readFileSync(path.join(ROOT, "data/addons.json"), "utf8"));
const PKG_ADDONS = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pkg-addons.json"), "utf8"));
const SVC = JSON.parse(fs.readFileSync(path.join(ROOT, "_src/data/services.json"), "utf8"));

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) { pass++; } else { fail++; console.log("✗ " + name + (extra ? " — " + extra : "")); } };

// ١) كل سعر في promises له min وmax
const prices = P.entries.filter((e) => e.kind === "price");
ok("كل سعر له min وmax", prices.every((e) => typeof e.min === "number" && typeof e.max === "number"),
  prices.filter((e) => typeof e.min !== "number" || typeof e.max !== "number").map((e) => e.id).join(", "));
ok("min ≤ value ≤ max", prices.every((e) => e.min <= e.value && e.value <= e.max));

// ٢) services.json مطابق للنطاق في promises
const drift = SVC.services.filter((s) => {
  const e = prices.find((x) => x.id === "price-" + s.slug);
  if (!e) return true;
  const wantMax = e.max > e.value ? e.max : undefined;
  return s.price !== e.value || s.priceMax !== wantMax;
}).map((s) => s.slug);
ok("services.json مطابق لـ promises (السعر + priceMax)", drift.length === 0, drift.join(", "));

// ٣) ملف الأسعار المولّد مطابق للمولّد من promises
const gen = fs.readFileSync(path.join(ROOT, "assets/js/prices.generated.js"), "utf8");
ok("prices.generated.js مطابق", gen === pricesModule(P, ADDONS, PKG_ADDONS));

// ٤) مفيش سعر مكتوب بإيد في صفحات الحاسبة أو إعدادات الباقات
const HANDS = [
  ["assets/js/v2-config.js", /"price":\s*\d+/g],
  ["calc-v2.html", /6,500|\b6500\b/g],
  ["quick-v2.html", /6,500|\b6500\b/g],
  ["en/calc-v2.html", /6,500|\b6500\b/g],
  ["en/quick-v2.html", /6,500|\b6500\b/g],
];
for (const [rel, re] of HANDS) {
  if (!fs.existsSync(path.join(ROOT, rel))) continue; // نسخة «واتساب بس» مالهاش صفحات حاسبة
  const t = fs.readFileSync(path.join(ROOT, rel), "utf8");
  ok("مفيش سعر بإيد في " + rel, !re.test(t));
  re.lastIndex = 0;
}

// ٥) كل صفحة فيها v2-config لازم تحمّل prices.generated.js قبله
const pages = ["calc-v2.html", "quick-v2.html", "status-v2.html", "order-v2.html",
  "en/calc-v2.html", "en/quick-v2.html", "en/status-v2.html"];
for (const f of pages) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const t = fs.readFileSync(path.join(ROOT, f), "utf8");
  if (t.includes('http-equiv="refresh"')) continue; // ستَب نسخة «واتساب بس»
  const a = t.indexOf("prices.generated.js"), b = t.indexOf("v2-config.js");
  ok(f + ": prices.generated قبل v2-config", a !== -1 && b !== -1 && a < b);
}

// ٦) المولّد نفسه: لو النطاق اتغير، الملف بيتغير (يعني مفيش قيمة ثابتة جوه الكود)
const p2 = JSON.parse(JSON.stringify(P));
const e0 = p2.entries.find((e) => e.kind === "price");
e0.max = e0.value + 1234;
ok("المولّد بيحترم تغيير النطاق", pricesModule(p2, ADDONS, PKG_ADDONS) !== gen);

console.log(`${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

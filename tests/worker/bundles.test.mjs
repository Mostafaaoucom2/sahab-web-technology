// الحزم: نفس القاعدة على السيرفر وفي ملف الوعود — السعر أقل من مجموع الأعضاء
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/.tmp-bundles");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.copyFileSync(path.join(ROOT, "functions/api/_bundles.ts"), path.join(tmp, "_bundles.ts"));
const { checkBundle } = await import(path.join(tmp, "_bundles.ts"));
const { validateBundles } = await import(path.join(ROOT, "_src/build/promises.mjs"));

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

const P = { "landing-page": 5000, "speed-up": 800 };
check("حزمة أرخص من المجموع → مقبولة", (() => { const r = checkBundle(["landing-page","speed-up"], P, 5000); return r.ok && r.sum === 5800; })());
check("سعر الحزمة = المجموع → مرفوض", checkBundle(["landing-page","speed-up"], P, 5800).error === "not_cheaper");
check("سعر الحزمة أكبر من المجموع → مرفوض", checkBundle(["landing-page","speed-up"], P, 7000).error === "not_cheaper");
check("عضو مش موجود → مرفوض", checkBundle(["landing-page","ghost"], P, 1000).error === "unknown_member");
check("عضو من غير سعر → مرفوض", checkBundle(["landing-page"], { "landing-page": null }, 100).error === "missing_price");
check("من غير أعضاء → مرفوض", checkBundle([], P, 100).error === "no_members");
check("سعر صفر/سالب → مرفوض", checkBundle(["landing-page"], P, 0).error === "bad_price" && checkBundle(["landing-page"], P, -5).error === "bad_price");
check("سعر غير محدد → مرفوض", checkBundle(["landing-page"], P, null).error === "bad_price");

// ملف الوعود الحقيقي
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/promises.json"), "utf8"));
const services = JSON.parse(fs.readFileSync(path.join(ROOT, "_src/data/services.json"), "utf8")).services;
const prices = Object.fromEntries(services.map((s) => [s.slug, s.price]));
const bundles = doc.entries.filter((e) => e.kind === "bundle");
check("٣ حزم بالظبط", bundles.length === 3, "وجدت " + bundles.length);
check("كل حزمة أعضاؤها موجودين", validateBundles(doc, prices).length === 0, validateBundles(doc, prices).join(" | "));
check("مفيش سعر حزمة مخترع", bundles.every((b) => b.value == null));

// اختبار سلبي: لو حطينا سعر أكبر من المجموع، التحقق لازم يفشل
const bad = JSON.parse(JSON.stringify(doc));
const b0 = bad.entries.find((e) => e.kind === "bundle");
b0.value = 999999;
check("سعر أكبر من المجموع في الملف → التحقق يفشل", validateBundles(bad, prices).some((m) => m.includes("مش أقل")));
b0.value = null; b0.members = ["ghost-service"];
check("عضو مش موجود في الملف → التحقق يفشل", validateBundles(bad, prices).some((m) => m.includes("مش موجودة")));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

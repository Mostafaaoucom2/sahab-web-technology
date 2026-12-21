// بوابة المصدر الواحد: أي اختلاف بين data/promises.json والمصادر المولدة يفشل
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

const run = (args) => spawnSync(process.execPath, [path.join(ROOT, "_src/build/promises.mjs"), ...args], { encoding: "utf8" });

// ١) المصادر مطابقة للمصدر الواحد
const v = run(["--verify"]);
check("--verify: services.json وseed مطابقين لـpromises.json", v.status === 0, (v.stderr || "").trim().split("\n")[0]);

// ٢) البوابة بتفشل طالما فيه سطر غير مؤكد
const c = run(["--check"]);
check("--check: بيعدّي لما كل بنود الإطلاق مؤكدة (والمحذوف/المش في الإطلاق مستثنى)", c.status === 0, (c.stderr||"").trim().split("\n")[0]);
check("رسالة النجاح بتقول العدد", /مؤكدة/.test(c.stdout || c.stderr || ""));

// ٣) المولّد idempotent: تشغيل مرتين مبيغيّرش حاجة
const s1 = run(["--sync"]), s2 = run(["--sync"]);
check("--sync: تشغيل تاني مبيغيّرش حاجة", /synced 0 change/.test(s2.stdout || ""), s2.stdout);

// ٤) الملف المولد موجود ومفيهوش عمود مؤكد
import fs from "node:fs";
const md = fs.readFileSync(path.join(ROOT, "docs/PROMISES.md"), "utf8");
check("docs/PROMISES.md موجود", md.includes("الأرقام والوعود في موقع سحاب"));
check("عمود «مؤكد؟» موجود وفاضي", md.includes("| مؤكد؟ |") && /\|\s*\|\s*$/m.test(md));

console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

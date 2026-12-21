// مصدر واحد للأرقام والوعود: data/promises.json
// الأوضاع:
//   node _src/build/promises.mjs            → يكتب docs/PROMISES.md
//   node _src/build/promises.mjs --sync     → يطبّق أسعار ومدد الخدمات على _src/data/services.json
//   node _src/build/promises.mjs --check    → يفشل (exit 1) لو فيه سطر لسه مش متأكد
import fs from "node:fs";
import path from "node:path";
const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
const P = JSON.parse(fs.readFileSync(path.join(ROOT, "data/promises.json"), "utf8"));
const args = process.argv.slice(2);

if (args.includes("--check")) {
  const open = P.entries.filter((e) => e.confirmed !== true);
  if (open.length) {
    console.error(`✗ أرقام ووعود غير مؤكدة: ${open.length} من ${P.entries.length}`);
    for (const e of open.slice(0, 12)) console.error(`   - ${e.id}: ${e.ar} (${e.where})`);
    if (open.length > 12) console.error(`   … و${open.length - 12} كمان. شوف docs/PROMISES.md`);
    console.error("   الموقع مش هيتنشر وفيه رقم مش متأكد. راجع docs/PROMISES.md.");
    process.exit(1);
  }
  console.log(`✓ كل الأرقام والوعود مؤكدة (${P.entries.length})`);
  process.exit(0);
}

if (args.includes("--sync")) {
  const f = path.join(ROOT, "_src/data/services.json");
  const doc = JSON.parse(fs.readFileSync(f, "utf8"));
  let n = 0;
  for (const s of doc.services) {
    const price = P.entries.find((e) => e.id === `price-${s.slug}`);
    const del = P.entries.find((e) => e.id === `delivery-${s.slug}`);
    if (price && price.value != null && s.price !== price.value) { s.price = price.value; n++; }
    if (del && del.value && s.delivery !== del.value) { s.delivery = del.value; n++; }
  }
  fs.writeFileSync(f, JSON.stringify(doc, null, 2) + "\n");
  console.log(`promises: synced ${n} value(s) into _src/data/services.json`);
  process.exit(0);
}

// الافتراضي: توليد docs/PROMISES.md
const kindLabel = { price: "سعر", duration: "مدة", payment: "دفع", warranty: "ضمان",
  revision: "تعديل", response: "رد", process: "إجراء", ownership: "ملكية", offer: "عرض" };
const rows = P.entries.map((e) =>
  `| \`${e.id}\` | ${kindLabel[e.kind] || e.kind} | ${String(e.ar).replace(/\|/g, "\\|")} | ${e.where} | ${e.source} |  |`
).join("\n");

const md = `# الأرقام والوعود في موقع سحاب

> **كل رقم أو وعد بيظهر في الموقع لازم يكون في الملف ده.** المصدر الوحيد للأسعار ومدد التسليم هو \`data/promises.json\`، والملف ده بيتولد منه — متعدّلوش بإيدك.
> عمود **«مؤكد؟»** فاضي معناه **غير مؤكد**. والبوابة \`node _src/build/promises.mjs --check\` بتفشل والموقع مايتنشرش طالما فيه سطر فاضي.

- **الإجمالي:** ${P.entries.length} بند · **مؤكد:** ${P.entries.filter((e) => e.confirmed === true).length} · **غير مؤكد:** ${P.entries.filter((e) => e.confirmed !== true).length}
- **إزاي يتأكد:** في \`data/promises.json\` خلي \`"confirmed": true\` للسطر، وبعدها شغّل \`--sync\` (لو الرقم نفسه اتغير) و\`--check\`.

| المعرّف | النوع | النص زي ما هو في الموقع | فين بيظهر | مصدره | مؤكد؟ |
|---|---|---|---|---|---|
${rows}

## ملاحظات
- أسعار ومدد الـ٣٢ خدمة مصدرها \`data/promises.json\` وبتتطبّق على \`_src/data/services.json\` بأمر \`--sync\`.
- أسعار الباقات وطرق الدفع والضمان والمقدمة لسه في \`_src/data/locales/ar.json\`، ومسجلة هنا لحد ما تتأكد — بعدها تتوحد في نفس الملف.
- بنود صفحات الاتجاهات (\`ds/*\`) مش في الموقع الحالي، ومسجلة هنا لأنها هتدخل مع الاتجاه المختار.
`;
fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs/PROMISES.md"), md);
console.log(`promises: docs/PROMISES.md (${P.entries.length} entries, ${P.entries.filter((e) => e.confirmed !== true).length} unconfirmed)`);

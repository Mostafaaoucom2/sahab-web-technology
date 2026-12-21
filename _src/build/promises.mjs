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

// تحقق الحزم: كل الأعضاء موجودين، والسعر (لو محدد) أقل من مجموع الأعضاء
export function validateBundles(P, servicePrices) {
  const bad = [];
  for (const b of P.entries.filter((e) => e.kind === "bundle")) {
    const members = b.members || [];
    if (!members.length) { bad.push(`${b.id}: مفيش أعضاء`); continue; }
    const missing = members.filter((m) => !(m in servicePrices));
    if (missing.length) bad.push(`${b.id}: خدمات مش موجودة — ${missing.join(", ")}`);
    const sum = members.reduce((n, m) => n + (servicePrices[m] || 0), 0);
    if (b.value != null) {
      if (!(b.value < sum)) bad.push(`${b.id}: سعر الحزمة ${b.value} مش أقل من مجموع أعضائها ${sum}`);
      if (b.value <= 0) bad.push(`${b.id}: سعر غير منطقي ${b.value}`);
    }
  }
  return bad;
}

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
  const fmt = (n) => Number(n).toLocaleString("en-US");
  let n = 0;

  // (أ) الخدمات
  const f = path.join(ROOT, "_src/data/services.json");
  const doc = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const s of doc.services) {
    const price = P.entries.find((e) => e.id === `price-${s.slug}`);
    const del = P.entries.find((e) => e.id === `delivery-${s.slug}`);
    if (price && price.value != null && s.price !== price.value) { s.price = price.value; n++; }
    if (del && del.value && s.delivery !== del.value) { s.delivery = del.value; n++; }
  }
  fs.writeFileSync(f, JSON.stringify(doc, null, 2) + "\n");

  // (ب) أسعار الباقات في ملفات اللغة — بيستبدل أي رقم قديم برقم promises المعتمد
  const LEGACY = { "pkg-starter": ["6,500", "6500"], "pkg-growth": ["12,000", "12000"], "pkg-pro": ["20,000", "20000"] };
  for (const loc of ["_src/data/locales/ar.json", "data/locales/ar.json", "_src/data/locales/en.json", "data/locales/en.json"]) {
    const lf = path.join(ROOT, loc);
    if (!fs.existsSync(lf)) continue;
    let txt = fs.readFileSync(lf, "utf8");
    const before = txt;
    for (const [id, olds] of Object.entries(LEGACY)) {
      const e = P.entries.find((x) => x.id === id);
      if (!e || e.value == null) continue;
      const target = fmt(e.value);
      for (const o of olds) {
        if (o === target) continue;
        txt = txt.split(o).join(target);
      }
    }
    if (txt !== before) { fs.writeFileSync(lf, txt); n++; }
  }

  // (ج) seed لجدول price_book في القاعدة
  const bundleRows = P.entries.filter((e) => e.kind === "bundle" && e.value != null)
    .map((e) => `  ('bundle', '${e.id}', ${e.value})`).join(",\n");
  const rows = P.entries.filter((e) => e.kind === "price" && e.value != null)
    .map((e) => `  ('${e.id.startsWith("pkg-") ? "pkg" : "svc"}', '${e.id.replace(/^price-/, "")}', ${e.value})`)
    .join(",\n");
  const seed = `-- مولّد من data/promises.json — متعدّلوش بإيدك.\n-- يطبق على القاعدة بعد تأكيد الأرقام.\ninsert into public.price_book(kind, key, price) values\n${rows}${bundleRows ? ",\n" + bundleRows : ""}\n  on conflict (kind, key) do update set price = excluded.price;\n`;
  const seedPath = path.join(ROOT, "db/price_book-seed.sql");
  const prev = fs.existsSync(seedPath) ? fs.readFileSync(seedPath, "utf8") : "";
  if (prev !== seed) { fs.writeFileSync(seedPath, seed); n++; }

  console.log(`promises: synced ${n} change(s) — services.json + locales + db/price_book-seed.sql`);
  process.exit(0);
}

if (args.includes("--verify")) {
  const bad = [];
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "_src/data/services.json"), "utf8"));
  for (const s of doc.services) {
    const price = P.entries.find((e) => e.id === `price-${s.slug}`);
    const del = P.entries.find((e) => e.id === `delivery-${s.slug}`);
    if (price && price.value != null && s.price !== price.value) bad.push(`services.json: ${s.slug} سعر ${s.price} ≠ ${price.value}`);
    if (del && del.value && s.delivery !== del.value) bad.push(`services.json: ${s.slug} مدة "${s.delivery}" ≠ "${del.value}"`);
  }
  const seedPath = path.join(ROOT, "db/price_book-seed.sql");
  if (!fs.existsSync(seedPath)) bad.push("db/price_book-seed.sql مش موجود — شغّل --sync");
  else {
    const seed = fs.readFileSync(seedPath, "utf8");
    for (const e of P.entries.filter((x) => x.kind === "price" && x.value != null)) {
      if (!seed.includes(String(e.value))) bad.push(`seed: ${e.id} قيمته ${e.value} مش في الملف`);
    }
  }
  const svcPrices = Object.fromEntries(doc.services.map((x) => [x.slug, x.price]));
  bad.push(...validateBundles(P, svcPrices));

  if (bad.length) {
    console.error(`✗ ${bad.length} اختلاف بين promises.json والمصادر التانية:`);
    for (const b of bad.slice(0, 10)) console.error("   - " + b);
    console.error("   شغّل: node _src/build/promises.mjs --sync");
    process.exit(1);
  }
  console.log(`✓ المصادر مطابقة لـ promises.json (${P.entries.length} بند)`);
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

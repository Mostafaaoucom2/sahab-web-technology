// اختبارات أمان الطلبات — بتشتغل على قاعدة المعاينة وبتوقف النشر لو فشلت.
// SAHAB_SB_URL / SAHAB_SB_KEY لازم يكونوا متظبطين على مشروع المعاينة.
const URL_ = process.env.SAHAB_SB_URL || "https://wmpdgigfbzqkdnlenshl.supabase.co";
const KEY = process.env.SAHAB_SB_KEY || "sb_publishable_ehSEvtYbe-Ks9pmqgLrQQg_KosfyqDZ";

const rpc = async (fn, body) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
};

const order = (extra = {}) => ({
  p_service_slug: "pkg-growth", p_service_name: "باقة النمو", p_details: "اختبار آلي للأمان",
  p_phone: "010" + Math.floor(10000000 + Math.random() * 89999999), p_name: "اختبار",
  p_email: "sec@sahabtest.com", p_total: 12000, p_deadline: "5 أيام", p_addons: [], p_urgent: false,
  ...extra,
});

const results = [];
const check = (name, pass, detail) => { results.push({ name, pass, detail }); };

const created = async (extra) => {
  const r = await rpc("api_order_create", order(extra));
  if (!r.json?.token) return { r, total: null };
  const g = await rpc("api_order_get", { p_token: r.json.token });
  return { r, total: g.json?.total_price };
};

// ١-٣) تعديل السعر / صفر / سالب — كلهم لازم يتجاهلوا
for (const [label, tampered] of [["p_total متلاعب (1)", 1], ["سعر صفر", 0], ["سعر سالب", -5000]]) {
  const { r, total } = await created({ p_total: tampered });
  check(`السعر: ${label}`, total === 12000, `المخزّن=${total} HTTP=${r.status}`);
}

// ٤) خدمة مجهولة
const badPkg = await rpc("api_order_create", order({ p_service_slug: "pkg-مش-موجود" }));
check("خدمة مجهولة تترفض", badPkg.status >= 400, `HTTP=${badPkg.status} ${badPkg.text.slice(0, 60)}`);

// ٥) إضافة مجهولة
const badAddon = await rpc("api_order_create", order({ p_addons: [{ id: "addon-مش-موجود", ar: "x", price: 0 }] }));
check("إضافة مجهولة تترفض", badAddon.status >= 400, `HTTP=${badAddon.status} ${badAddon.text.slice(0, 60)}`);

// ٧) توكن غلط — 404 نظيف مش 500
const badToken = await rpc("api_order_get", { p_token: "11111111-1111-1111-1111-111111111111" });
check("توكن غلط → 404", badToken.status === 404, `HTTP=${badToken.status} ${badToken.text.slice(0, 60)}`);

// ٧) إرسال متوازي بنفس الرقم — لازم يعدّي الحد (10/ساعة) في الأول ويتوقف بعدها
//    ده آخر اختبار عمدًا: بيستهلك حد المعدل، فلو اتنفذ في النص بيلوّث الاختبارات اللي بعده.
//    كل الاختبارات اللي فوق بتبعت رقم مختلف (order() بتولّد رقم عشوائي لكل نداء)،
//    فالحد مايتأثرش بينها.
const phone = "0109999" + Math.floor(1000 + Math.random() * 8999);
const many = await Promise.all(Array.from({ length: 12 }, () => rpc("api_order_create", order({ p_phone: phone }))));
const okCount = many.filter((m) => m.status === 200 && m.json?.token).length;
const limited = many.filter((m) => m.status === 429).length;
check("إرسال متوازي: الحد بيشتغل", okCount <= 10 && limited >= 1, `نجح=${okCount} محدود=${limited}`);

const failed = results.filter((r) => !r.pass);
for (const r of results) console.log(`${r.pass ? "✓" : "✗"} ${r.name} — ${r.detail}`);
if (failed.length) {
  console.error(`\n✗ ${failed.length} اختبار أمان فشل — البناء متوقف`);
  process.exit(1);
}
console.log(`\n✓ كل اختبارات أمان الطلبات عدّت (${results.length})`);

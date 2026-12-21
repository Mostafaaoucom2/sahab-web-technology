// توكن الطلب: ١٩٢ بت، مخزّن hash، والخام بيرجع مرة واحدة بس.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const V2 = read("db/orders-v2.sql");
const SEC = read("db/order-create-secure.sql");
const FN = read("functions/api/order.ts");
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

// ١) مفيش عمود توكن خام في أي سكربت
ok("مفيش عمود token uuid في orders-v2", !/token\s+uuid/i.test(V2));
ok("عمود token_hash موجود", /token_hash text not null unique/i.test(V2));
ok("path_prefix منفصل لمسارات التخزين", /path_prefix text not null unique/i.test(V2));

// ٢) التوليد ١٩٢ بت والتخزين هاش
ok("التوكن ٢٤ بايت (١٩٢ بت)", /gen_random_bytes\(24\)/.test(SEC));
ok("المخزّن sha256 للتوكن", /digest\(v_token,'sha256'\)/.test(SEC));
ok("التوكن الخام بيرجع مرة واحدة من دالة الإنشاء", (SEC.match(/'token',\s*v_token/g) || []).length === 1);

// ٣) كل الدوال اللي بتاخد توكن: نص + مقارنة بالهاش
ok("مفيش دالة بتاخد p_token uuid", !/p_token\s+uuid/i.test(V2));
const hashLookups = (V2.match(/token_hash = encode\(digest\(p_token,'sha256'\),'hex'\)/g) || []).length;
ok("كل قراءات التوكن بالهاش (٤ دوال على الأقل)", hashLookups >= 4, "عددها " + hashLookups);

// ٤) مفيش دالة تانية بترجّع التوكن
ok("api_order_get مش بيرجّع توكن", !/'token',\s*o\.token/.test(V2));
ok("قائمة الأدمن مش بترجّع توكن", !/select o\.id,\s*o\.token/.test(V2));

// ٥) التخزين بيتحقق من path_prefix مش من التوكن
ok("سياسة التخزين بتستخدم path_prefix", /path_prefix = split_part\(coalesce\(p_path/.test(V2));
ok("فحص مسار الإيصال بالـpath_prefix", /split_part\(p_path,'\/',1\) <> o\.path_prefix/.test(V2));

// ٦) الدالة بتاخد السر الداخلي وبترفض من غيره
ok("api_order_create_secure بتاخد p_secret", /p_secret text/.test(SEC));
ok("بترفض لو السر غلط", /p_secret <> coalesce\(\(select value from public\.app_config where key = 'order_rpc_secret'\)/.test(SEC));
ok("السعر من price_book بس", /from public\.price_book/.test(SEC));
ok("خدمة مجهولة تترفض", /unknown_service/.test(SEC));
ok("إضافة مجهولة تترفض", /unknown_addon/.test(SEC));

// ٧) الـFunction: بيبعت السر، ومبيبعتش إجمالي من العميل
ok("order.ts بيبعت p_secret من البيئة", /p_secret:\s*env\.ORDER_RPC_SECRET/.test(FN));
ok("order.ts مبيبعتش p_total", !/p_total/.test(FN));
ok("order.ts بيرجّع التوكن مرة واحدة في رد الإنشاء", (FN.match(/token:\s*out\.token/g) || []).length === 1);

// ٨) نداءات الطلب مبيتبعتش فيها مفتاح الأدمن (كانت سبب PGRST202)
ok("order.ts بينادي الدوال بلا p_key_hash", (FN.match(/keyed: false/g) || []).length >= 2);

console.log(`${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

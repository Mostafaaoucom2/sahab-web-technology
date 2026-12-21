// اختبار الـWorker بستَب للشبكة. مفيش أي اتصال حقيقي بقاعدة ولا بـTurnstile.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// Node محتاج امتداد صريح في الـimport، وCloudflare مش محتاجه. بنعمل نسخة مؤقتة للاختبار.
const src = fs.readFileSync(path.join(ROOT, "functions/api/order.ts"), "utf8")
  .replace('from "./admin/_lib"', 'from "./admin/_lib.ts"')
  .replace('from "./_notify"', 'from "./_notify.ts"');
const tmpDir = path.join(ROOT, "functions/api", ".tmp-test");
fs.mkdirSync(path.join(tmpDir, "admin"), { recursive: true });
fs.writeFileSync(path.join(tmpDir, "order.ts"), src);
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmpDir, "admin/_lib.ts"));
fs.copyFileSync(path.join(ROOT, "functions/api/_notify.ts"), path.join(tmpDir, "_notify.ts"));
const { onRequestPost, onRequest } = await import(path.join(tmpDir, "order.ts"));

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ORDER_RPC_SECRET: "s", TURNSTILE_SECRET: "t", IP_SALT: "salt" };
const ORIGIN = "https://site.example";
let calls = [];
function stub({ turnstile = true, ipAllowed = true, createOk = true } = {}) {
  calls = [];
  global.fetch = async (url, init) => {
    const u = String(url);
    calls.push({ url: u, body: init?.body });
    if (u.includes("siteverify")) return new Response(JSON.stringify({ success: turnstile }), { status: 200 });
    if (u.includes("/rpc/rl_hit")) return new Response(JSON.stringify(ipAllowed), { status: 200 });
    if (u.includes("/rpc/api_order_create_secure")) {
      const sent = JSON.parse(init.body);
      if (sent.p_total !== undefined) throw new Error("العميل بعت إجمالي للدالة");
      return new Response(JSON.stringify(createOk ? { token: "abc123", estimate_total: 12000 } : null), { status: 200 });
    }
    throw new Error("unexpected fetch " + u);
  };
}
const req = (body, { method = "POST", origin = ORIGIN } = {}) =>
  new Request(ORIGIN + "/api/order", {
    method,
    headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": "1.2.3.4" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
const good = { turnstile_token: "tok", service_slug: "landing-page", details: "محتاج صفحة هبوط", phone: "01012345678", name: "أحمد", email: "a@b.co", addons: [{ id: "hosting" }], total: 1, p_total: 1 };

let pass = 0, fail = 0;
const check = (name, cond, detail = "") => { if (cond) { pass++; console.log("✓ " + name); } else { fail++; console.log("✗ " + name + (detail ? " — " + detail : "")); } };

stub();
let r = await onRequestPost({ request: req(good, { origin: "https://evil.example" }), env });
check("أصل غريب → 403", r.status === 403);

stub();
r = await onRequest({ request: req({}, { method: "GET" }) });
check("GET → 405", r.status === 405);

stub({ turnstile: false });
r = await onRequestPost({ request: req(good), env });
check("Turnstile فاشل → 403 بنفس الرد العام", r.status === 403 && (await r.text()) === '{"error":"request_rejected"}');

stub({ ipAllowed: false });
r = await onRequestPost({ request: req(good), env });
check("حد الـIP → 429", r.status === 429);

stub();
r = await onRequestPost({ request: req({ ...good, phone: "123" }), env });
check("رقم غلط → 400", r.status === 400);

stub();
r = await onRequestPost({ request: req(good), env });
const body = await r.json();
check("طلب سليم → 200 بالتوكن والتقدير من السيرفر", r.status === 200 && body.token === "abc123" && body.estimate_total === 12000, JSON.stringify(body));
check("مفيش إجمالي من العميل بيتبعت للقاعدة", calls.every((c) => !String(c.body || "").includes("p_total")));
// الـIP الخام بيروح لـTurnstile (ده مطلوب منهم)، لكنه عمره ما بيتبعت لقاعدة البيانات
const rpcCalls = calls.filter((c) => c.url.includes("/rpc/"));
check("الـIP الخام مبيوصلش لقاعدة البيانات أبدًا", rpcCalls.length > 0 && rpcCalls.every((c) => !String(c.body || "").includes("1.2.3.4")));

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

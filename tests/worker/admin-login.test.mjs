// دخول الأدمن: أصل صارم، Turnstile، حد محاولات، ردود موحدة، وMFA.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const src = fs.readFileSync(path.join(ROOT, "functions/api/admin/login.ts"), "utf8");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-login");
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, "login.ts"), src.replace('from "./_lib.ts"', 'from "../_lib.ts"').replace('from "./_lib"', 'from "../_lib.ts"'));
const { onRequestPost } = await import(path.join(tmp, "login.ts"));

const ORIGIN = "https://site.example";
let calls = [];
const KEY = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
const env = (over = {}) => ({ SUPABASE_URL: "https://db.example", SUPABASE_ANON_KEY: "anon", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: KEY, TURNSTILE_SECRET: "ts", ...over });

function stub({ turnstile = true, rateOk = true, authOk = true, admin = true, mfa = false } = {}) {
  calls = [];
  global.fetch = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, body: init.body });
    if (u.includes("siteverify")) return new Response(JSON.stringify({ success: turnstile }), { status: 200 });
    if (u.includes("admin_login_check")) return new Response(JSON.stringify({ allowed: rateOk }), { status: 200 });
    if (u.includes("/auth/v1/token")) return new Response(JSON.stringify(authOk ? { access_token: "at", user: { id: "u1" } } : { error: "bad" }), { status: authOk ? 200 : 400 });
    if (u.includes("v2_is_admin")) return new Response(JSON.stringify(admin), { status: 200 });
    if (u.includes("admin_mfa_state")) return new Response(JSON.stringify({ enabled: mfa }), { status: 200 });
    if (u.includes("admin_login")) return new Response("true", { status: 200 });
    if (u.includes("admin_session")) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    return new Response("{}", { status: 200 });
  };
}
const req = (body, { origin = ORIGIN, ip = "1.2.3.4" } = {}) => new Request(ORIGIN + "/api/admin/login", {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip },
  body: JSON.stringify(body),
});
const good = { email: "a@b.c", password: "pw", turnstile_token: "tok" };
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

stub(); let r = await onRequestPost({ request: req(good, { origin: "https://evil.example" }), env: env() });
ok("أصل غريب → 403", r.status === 403);

stub(); r = await onRequestPost({ request: req({ email: "a@b.c" }), env: env() });
ok("ناقص باسورد → 400", r.status === 400);

stub({ turnstile: false }); r = await onRequestPost({ request: req(good), env: env({ TURNSTILE_SECRET: "ts" }) });
ok("Turnstile فاشل → 401 برد موحّد", r.status === 401 && (await r.json()).error === "bad_credentials");

stub(); r = await onRequestPost({ request: req({ ...good, turnstile_token: "" }), env: env({ TURNSTILE_SECRET: "ts" }) });
ok("Turnstile مطلوب لما السر مضبوط", r.status === 401);

// fail-closed: من غير سر Turnstile، مفيش دخول خالص
stub(); r = await onRequestPost({ request: req(good), env: env({ TURNSTILE_SECRET: "" }) });
ok("مفيش TURNSTILE_SECRET → رفض (fail-closed)", r.status === 401 && (await r.json()).error === "bad_credentials");

stub({ rateOk: false }); r = await onRequestPost({ request: req(good), env: env() });
ok("حد المحاولات → 429", r.status === 429);

stub({ authOk: false }); r = await onRequestPost({ request: req(good), env: env() });
const b1 = await r.json();
ok("اعتماد غلط → 401 موحّد", r.status === 401 && b1.error === "bad_credentials");

stub({ admin: false }); r = await onRequestPost({ request: req(good), env: env() });
const b2 = await r.json();
ok("مش أدمن → نفس الرد الموحّد (مفيش كشف)", r.status === 401 && b2.error === "bad_credentials");

stub({ mfa: true }); r = await onRequestPost({ request: req(good), env: env() });
const b3 = await r.json();
ok("MFA مفعّل → تحدي بدون جلسة", r.status === 200 && b3.mfa === true && !!b3.nonce);

stub(); r = await onRequestPost({ request: req(good), env: env() });
ok("دخول سليم → جلسة", r.status === 200);

// الـIP الخام مبيتبعتش للقاعدة (بس للـTurnstile)
const raw = calls.filter((c) => c.url.includes("/rpc/") || c.url.includes("rest/v1")).map((c) => String(c.body || ""));
ok("الـIP الخام مش في أي نداء قاعدة", raw.every((b) => !b.includes("1.2.3.4")));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

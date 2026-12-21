// تسجيل الـMFA: الحالة، بدء التسجيل، التأكيد بأول كود، وأكواد الاسترجاع
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-enroll");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, "mfa"), { recursive: true });
for (const f of ["_lib.ts", "_totp.ts"]) fs.copyFileSync(path.join(ROOT, "functions/api/admin", f), path.join(tmp, f));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/mfa/enroll.ts"), path.join(tmp, "mfa/enroll.ts"));
const lib = await import("file://" + path.join(tmp, "_lib.ts"));
const totp = await import("file://" + path.join(tmp, "_totp.ts"));
const mod = await import(path.join(tmp, "mfa/enroll.ts"));

const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: KEY };
const ORIGIN = "https://site.example";
const CSRF = "csrf-1";
const SEALED = await lib.sealToken(env, "tok");
const sha = (s) => lib.sha256(s);

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };
let stored = null, confirmed = null;
function stub({ enabled = false, secretEnc = null } = {}) {
  global.fetch = async (url, opts) => {
    const u = String(url), b = opts?.body ? JSON.parse(opts.body) : {};
    if (u.includes("admin_session_check")) return new Response(JSON.stringify({ ok: true, user_id: "u-1", csrf_hash: await sha(CSRF) }), { status: 200 });
    if (u.includes("admin_mfa_state")) return new Response(JSON.stringify({ enabled, pending: !!secretEnc, recovery_left: 0 }), { status: 200 });
    if (u.includes("admin_mfa_enroll")) { stored = b.p_secret_enc; return new Response("{}", { status: 200 }); }
    if (u.includes("admin_mfa_secret")) return new Response(JSON.stringify({ secret_enc: secretEnc, confirmed: false }), { status: 200 });
    if (u.includes("admin_mfa_confirm")) { confirmed = b.p_recovery; return new Response("{}", { status: 200 }); }
    throw new Error("unexpected " + u);
  };
}
const req = (method, body, { csrf = CSRF, cookie = true } = {}) => new Request(ORIGIN + "/api/admin/mfa/enroll", {
  method,
  headers: { Origin: ORIGIN, "x-csrf": csrf, "Content-Type": "application/json", ...(cookie ? { Cookie: "__Host-sah_admin=" + SEALED } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

// حراسة
stub(); check("GET من غير كوكي → 401", (await mod.onRequestGet({ request: req("GET", null, { cookie: false }), env })).status === 401);
stub(); check("GET بـCSRF غلط → 403", (await mod.onRequestGet({ request: req("GET", null, { csrf: "x" }), env })).status === 403);

// الحالة
stub({ enabled: false });
const st = await (await mod.onRequestGet({ request: req("GET"), env })).json();
check("GET بيرجع الحالة", st.ok === true && st.state.enabled === false);

// بدء التسجيل
stub();
const started = await (await mod.onRequestPost({ request: req("POST"), env })).json();
check("POST بيرجع سر + رابط otpauth", started.ok === true && started.secret.length === 32 && started.otpauth.startsWith("otpauth://totp/"));
check("السر المخزّن مشفّر (مش السر الخام)", !!stored && stored !== started.secret && stored.includes("."));
check("السر المشفّر بيتفك لنفس السر", (await lib.openToken(env, stored)) === started.secret);

// مفعّل خلاص
stub({ enabled: true });
check("POST لما MFA مفعّل → 409", (await mod.onRequestPost({ request: req("POST"), env })).status === 409);

// التأكيد
stub({ secretEnc: stored });
check("PUT بكود غلط → 401", (await mod.onRequestPut({ request: req("PUT", { code: "000000" }), env })).status === 401);
const good = await totp.totpAt(started.secret, Math.floor(Date.now() / 30000));
stub({ secretEnc: stored });
const okRes = await mod.onRequestPut({ request: req("PUT", { code: good }), env });
const okBody = await okRes.json();
check("PUT بكود صح → 200", okRes.status === 200 && okBody.ok === true);
check("بيرجع ١٠ أكواد استرجاع", Array.isArray(okBody.recovery_codes) && okBody.recovery_codes.length === 10);
const storedCodes = JSON.parse(confirmed || "[]");
check("المخزّن أكواد مشفّرة (hash) مش نص", storedCodes.length === 10 && storedCodes.every((h) => /^[0-9a-f]{64}$/.test(h)));
check("مفيش كود خام اتخزن", !storedCodes.includes(okBody.recovery_codes[0]));

// مفيش تسجيل مبدئي
stub({ secretEnc: null });
check("PUT من غير بدء → 409", (await mod.onRequestPut({ request: req("PUT", { code: good }), env })).status === 409);
check("DELETE → 405", (await mod.onRequest({ request: req("DELETE") })).status === 405);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

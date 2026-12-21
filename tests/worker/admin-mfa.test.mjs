// بوابة الـMFA: تحدي بعد الباسورد، وكود TOTP/استرجاع، والجلسة بعد الكود بس
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-mfa");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
for (const f of ["_lib.ts", "_totp.ts", "login.ts", "mfa.ts"]) fs.copyFileSync(path.join(ROOT, "functions/api/admin", f), path.join(tmp, f));
const lib = await import("file://" + path.join(tmp, "_lib.ts"));
const totp = await import("file://" + path.join(tmp, "_totp.ts"));
const { onRequestPost: login } = await import(path.join(tmp, "login.ts"));
const { onRequestPost: mfa } = await import(path.join(tmp, "mfa.ts"));

const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: KEY };
const ORIGIN = "https://site.example";
const SECRET = totp.newSecret();
const SECRET_ENC = await lib.sealToken(env, SECRET);

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };
const sha = (s) => lib.sha256(s);

function stub({ mfaEnabled = true, confirmed = true, secretEnc = SECRET_ENC, recoveryOk = false } = {}) {
  global.fetch = async (url, opts) => {
    const u = String(url), b = opts?.body ? JSON.parse(opts.body) : {};
    if (u.includes("admin_login_check")) return new Response(JSON.stringify({ allowed: true }), { status: 200 });
    if (u.includes("/auth/v1/token")) return new Response(JSON.stringify({ access_token: "at", user: { id: "u-1" } }), { status: 200 });
    if (u.includes("v2_is_admin")) return new Response("true", { status: 200 });
    if (u.includes("admin_login_clear")) return new Response("{}", { status: 200 });
    if (u.includes("admin_mfa_state")) return new Response(JSON.stringify({ enabled: mfaEnabled, pending: false, recovery_left: 10 }), { status: 200 });
    if (u.includes("admin_mfa_secret")) return new Response(JSON.stringify({ secret_enc: secretEnc, confirmed }), { status: 200 });
    if (u.includes("admin_mfa_use_recovery")) return new Response(JSON.stringify(recoveryOk), { status: 200 });
    if (u.includes("admin_session_create")) return new Response("{}", { status: 200 });
    throw new Error("unexpected " + u + " " + JSON.stringify(b));
  };
}
const loginReq = () => new Request(ORIGIN + "/api/admin/login", {
  method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" },
  body: JSON.stringify({ email: "a@b.c", password: "pw" }),
});
const mfaReq = (payload, origin = ORIGIN) => new Request(ORIGIN + "/api/admin/mfa", {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(payload),
});
const cookies = (r) => (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("Set-Cookie")]).join("|");

// ١) MFA مفعّل → تحدي، ومفيش كوكي
stub();
const l1 = await login({ request: loginReq(), env });
const j1 = await l1.json();
check("MFA مفعّل → 200 بتحدي", l1.status === 200 && j1.mfa === true && typeof j1.nonce === "string");
check("مفيش كوكي جلسة قبل الكود", !/__Host-sah_admin=/.test(cookies(l1)));

// ٢) MFA مش مفعّل → جلسة على طول
stub({ mfaEnabled: false });
const l2 = await login({ request: loginReq(), env });
check("MFA مش مفعّل → جلسة عادية", l2.status === 200 && /__Host-sah_admin=/.test(cookies(l2)));

// ٣) التحقق من الـnonce
check("nonce سليم بيرجع المستخدم", (await lib.verifyNonce(env, j1.nonce)) === "u-1");
check("nonce متلاعب فيه يترفض", (await lib.verifyNonce(env, j1.nonce.replace(/.$/, "0"))) === null);
check("nonce بصيغة غلط يترفض", (await lib.verifyNonce(env, "abc")) === null);
const expired = await lib.signNonce(env, "u-1", -10);
check("nonce منتهي يترفض", (await lib.verifyNonce(env, expired)) === null);

// ٤) كود صح → جلسة
stub();
const good = await totp.totpAt(SECRET, Math.floor(Date.now() / 30000));
const okRes = await mfa({ request: mfaReq({ nonce: j1.nonce, code: good }), env });
check("كود TOTP صح → 200 + كوكي", okRes.status === 200 && /__Host-sah_admin=/.test(cookies(okRes)));

// ٥) رفض
stub();
check("كود غلط → 401", (await mfa({ request: mfaReq({ nonce: j1.nonce, code: "000000" }), env })).status === 401);
check("من غير كود → 400", (await mfa({ request: mfaReq({ nonce: j1.nonce }), env })).status === 400);
check("nonce غلط → 401", (await mfa({ request: mfaReq({ nonce: "x.y.z", code: good }), env })).status === 401);
check("أصل غريب → 403", (await mfa({ request: mfaReq({ nonce: j1.nonce, code: good }, "https://evil.example"), env })).status === 403);

// ٦) كود استرجاع
stub({ recoveryOk: true });
const rec = await mfa({ request: mfaReq({ nonce: j1.nonce, code: "ABCDEFGHJK" }), env });
check("كود استرجاع صح → جلسة", rec.status === 200 && /__Host-sah_admin=/.test(cookies(rec)));
stub({ recoveryOk: false });
check("كود استرجاع غلط → 401", (await mfa({ request: mfaReq({ nonce: j1.nonce, code: "ABCDEFGHJK" }), env })).status === 401);

// ٧) حالات إعداد ناقصة
stub({ confirmed: false });
check("MFA مش مؤكد → 409", (await mfa({ request: mfaReq({ nonce: j1.nonce, code: good }), env })).status === 409);
stub({ secretEnc: null });
check("مفيش سر → 409", (await mfa({ request: mfaReq({ nonce: j1.nonce, code: good }), env })).status === 409);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

// اختبارات تشفير توكن جلسة الأدمن (AES-GCM) + الدخول
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-token");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmp, "_lib.ts"));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/login.ts"), path.join(tmp, "login.ts"));
const { sealToken, openToken, sha256 } = await import("file://" + path.join(tmp, "_lib.ts"));
const { onRequestPost } = await import(path.join(tmp, "login.ts"));

const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";   // 32 بايت
const KEY2 = "YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODk=";  // 32 بايت تانية
const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: KEY };
const ORIGIN = "https://site.example";

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

// ١) رايح جاي
const plain = "tok-0123456789abcdef";
const sealed = await sealToken(env, plain);
check("تشفير ثم فك يرجع نفس التوكن", (await openToken(env, sealed)) === plain);
check("الشكل iv.ct (نقطتين بس)", sealed.split(".").length === 2 && sealed.split(".")[0].length > 10);
check("مش فيه نص واضح", !sealed.includes(plain));

// ٢) التلاعب
const [iv, ct] = sealed.split(".");
const flipped = ct.slice(0, -2) + (ct.slice(-2) === "AA" ? "BB" : "AA");
check("ciphertext متلاعب فيه → null", (await openToken(env, iv + "." + flipped)) === null);
check("iv متلاعب فيه → null", (await openToken(env, flipped + "." + ct)) === null);

// ٣) مفتاح تاني
check("مفتاح مختلف → null", (await openToken({ ...env, TOKEN_ENC_KEY: KEY2 }, sealed)) === null);
check("من غير مفتاح → null", (await openToken({ ...env, TOKEN_ENC_KEY: "" }, sealed)) === null);

// ٤) صيغ مش سليمة
check("نص من غير نقطة → null", (await openToken(env, plain)) === null);
check("فاضي → null", (await openToken(env, "")) === null);
check("مفتاح غلط الطول → null", (await openToken({ ...env, TOKEN_ENC_KEY: "c2hvcnQ=" }, sealed)) === null);

// ٥) IV عشوائي كل مرة
check("نفس النص → تشفير مختلف", (await sealToken(env, plain)) !== sealed);

// ٦) الدخول: الكوكي مش فيها التوكن الخام، والـhash اللي راح للقاعدة هو hash التوكن اللي جوه الكوكي
let captured = null;
function stub() {
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("admin_login_check")) return new Response(JSON.stringify({ allowed: true }), { status: 200 });
    if (u.includes("/auth/v1/token")) return new Response(JSON.stringify({ access_token: "at", user: { id: "u-1" } }), { status: 200 });
    if (u.includes("v2_is_admin")) return new Response("true", { status: 200 });
    if (u.includes("admin_login_clear")) return new Response("{}", { status: 200 });
    if (u.includes("admin_mfa_state")) return new Response(JSON.stringify({ enabled: false }), { status: 200 });
    if (u.includes("admin_session_create")) {
      captured = JSON.parse(opts.body);
      return new Response("{}", { status: 200 });
    }
    throw new Error("unexpected " + u);
  };
}
const loginReq = () => new Request(ORIGIN + "/api/admin/login", {
  method: "POST",
  headers: { Origin: ORIGIN, "Content-Type": "application/json" },
  body: JSON.stringify({ email: "a@b.c", password: "pw" }),
});

stub();
const res = await onRequestPost({ request: loginReq(), env });
check("الدخول نجح 200", res.status === 200);
const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("Set-Cookie")];
const sessionCookie = setCookies.find((c) => c.startsWith("__Host-sah_admin=")) || "";
const cookieVal = sessionCookie.split(";")[0].split("=").slice(1).join("=");
check("الكوكي موجودة وHttpOnly+Secure+Strict", !!cookieVal && /HttpOnly/.test(sessionCookie) && /Secure/.test(sessionCookie) && /SameSite=Strict/.test(sessionCookie));
check("الكوكي مش فيها التوكن الخام", !cookieVal.includes(captured.p_token_hash));
const decrypted = await openToken(env, cookieVal);
check("الكوكي بتتفك لتوكن", typeof decrypted === "string" && decrypted.length === 64);
check("hash التوكن اللي في الكوكي = اللي راح للقاعدة", (await sha256(decrypted)) === captured.p_token_hash);

// ٧) من غير مفتاح → 500 (fail-closed)
stub();
const noKey = await onRequestPost({ request: loginReq(), env: { ...env, TOKEN_ENC_KEY: "" } });
check("من غير مفتاح تشفير → 500", noKey.status === 500, "status=" + noKey.status);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

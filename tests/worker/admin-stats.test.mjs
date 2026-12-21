import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-test3");
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, "stats.ts"), fs.readFileSync(path.join(ROOT, "functions/api/admin/stats.ts"), "utf8").replace('from "./_lib"', 'from "./_lib.ts"'));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmp, "_lib.ts"));
const { onRequestGet } = await import(path.join(tmp, "stats.ts"));

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };
const { sealToken } = await import("file://" + path.join(tmp, "_lib.ts"));
const SEALED = await sealToken(env, "tok");
const ORIGIN = "https://site.example";
const CSRF = "csrf-9";
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const stats = { open: 3, deposit_paid: 1, done: 10 };

function stub() {
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes("admin_session_check")) return new Response(JSON.stringify({ ok: true, user_id: "u", csrf_hash: await sha(CSRF) }), { status: 200 });
    if (u.includes("admin_stats")) return new Response(JSON.stringify(stats), { status: 200 });
    throw new Error("unexpected " + u);
  };
}
const req = ({ origin = ORIGIN, csrf = CSRF, cookie = true } = {}) =>
  new Request(ORIGIN + "/api/admin/stats", { method: "GET", headers: { Origin: origin, "x-csrf": csrf, ...(cookie ? { Cookie: "__Host-sah_admin=" + SEALED } : {}) } });

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

stub(); check("من غير كوكي → 401", (await onRequestGet({ request: req({ cookie: false }), env })).status === 401);
stub(); check("أصل غريب → 403", (await onRequestGet({ request: req({ origin: "https://evil.example" }), env })).status === 403);
stub(); check("CSRF غلط → 403", (await onRequestGet({ request: req({ csrf: "x" }), env })).status === 403);
stub();
const r = await onRequestGet({ request: req(), env });
const body = await r.json();
check("سليم → 200 بالعدادات", r.status === 200 && body.stats.open === 3);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

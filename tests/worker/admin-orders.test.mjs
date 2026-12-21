// اختبار GET /api/admin/orders بستَب. مفيش اتصال حقيقي.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fix = (s) => s.replace('from "./_lib"', 'from "./_lib.ts"');
const tmp = path.join(ROOT, "functions/api/admin/.tmp-test");
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, "orders.ts"), fix(fs.readFileSync(path.join(ROOT, "functions/api/admin/orders.ts"), "utf8")));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmp, "_lib.ts"));
const { onRequestGet } = await import(path.join(tmp, "orders.ts"));

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };
const { sealToken } = await import("file://" + path.join(tmp, "_lib.ts"));
const SEALED = await sealToken(env, "tok");
const ORIGIN = "https://site.example";
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const CSRF = "csrf-token-1";

function stub({ session = true, rows = [{ id: "1" }] } = {}) {
  global.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("admin_session_check"))
      return new Response(JSON.stringify(session ? { ok: true, user_id: "u1", csrf_hash: await sha(CSRF) } : { ok: false }), { status: 200 });
    if (u.includes("admin_orders_list")) return new Response(JSON.stringify(rows), { status: 200 });
    throw new Error("unexpected " + u);
  };
}
const req = ({ cookie = "sah_admin_token=tok", csrf = CSRF, origin = ORIGIN, q = "" } = {}) =>
  new Request(ORIGIN + "/api/admin/orders" + q, {
    method: "GET",
    headers: { ...(origin ? { Origin: origin } : {}), "x-csrf": csrf, ...(cookie ? { Cookie: "__Host-sah_admin=" + SEALED } : {}) },
  });

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

stub();
check("من غير كوكي → 401", (await onRequestGet({ request: req({ cookie: null }), env })).status === 401);

stub();
check("أصل غريب → 403", (await onRequestGet({ request: req({ origin: "https://evil.example" }), env })).status === 403);

stub();
check("CSRF غلط → 403", (await onRequestGet({ request: req({ csrf: "wrong" }), env })).status === 403);

stub({ session: false });
check("جلسة منتهية → 401", (await onRequestGet({ request: req(), env })).status === 401);

stub();
const r = await onRequestGet({ request: req({ q: "?limit=999&offset=-5&status=x" }), env });
const body = await r.json();
check("طلب سليم → 200", r.status === 200 && body.ok === true);
check("الحدود بتتقصّ (999 → 100، -5 → 0)", body.limit === 100 && body.offset === 0, JSON.stringify({ limit: body.limit, offset: body.offset }));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

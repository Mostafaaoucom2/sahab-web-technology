import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fix = (s) => s.replace('from "../_lib"', 'from "../_lib.ts"');
const tmp = path.join(ROOT, "functions/api/admin/.tmp-test2");
fs.mkdirSync(path.join(tmp, "orders"), { recursive: true });
fs.writeFileSync(path.join(tmp, "orders/[id].ts"), fix(fs.readFileSync(path.join(ROOT, "functions/api/admin/orders/[id].ts"), "utf8")));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmp, "_lib.ts"));
const { onRequestGet } = await import(path.join(tmp, "orders/[id].ts"));

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s" };
const ORIGIN = "https://site.example";
const CSRF = "csrf-1";
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const UUID = "11111111-2222-3333-4444-555555555555";

function stub({ row = { id: UUID, total_price: 12000 } } = {}) {
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes("admin_session_check")) return new Response(JSON.stringify({ ok: true, user_id: "u", csrf_hash: await sha(CSRF) }), { status: 200 });
    if (u.includes("admin_order_get")) return new Response(JSON.stringify(row), { status: 200 });
    throw new Error("unexpected " + u);
  };
}
const req = (id, { origin = ORIGIN, csrf = CSRF } = {}) =>
  new Request(`${ORIGIN}/api/admin/orders/${id}`, { method: "GET", headers: { Origin: origin, "x-csrf": csrf, Cookie: "__Host-sah_admin=tok" } });

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

stub();
check("معرّف مش uuid → 404", (await onRequestGet({ request: req("abc"), env, params: { id: "abc" } })).status === 404);

stub();
check("أصل غريب → 403", (await onRequestGet({ request: req(UUID, { origin: "https://evil.example" }), env, params: { id: UUID } })).status === 403);

stub();
check("CSRF غلط → 403", (await onRequestGet({ request: req(UUID, { csrf: "no" }), env, params: { id: UUID } })).status === 403);

stub({ row: null });
check("طلب مش موجود → 404", (await onRequestGet({ request: req(UUID), env, params: { id: UUID } })).status === 404);

stub();
const r = await onRequestGet({ request: req(UUID), env, params: { id: UUID } });
const body = await r.json();
check("طلب موجود → 200 بالبيانات", r.status === 200 && body.order.id === UUID);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

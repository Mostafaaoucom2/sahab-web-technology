// اختبارات مسار الإيصال: /api/admin/orders/:id/receipt
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-receipt");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, "orders/[id]"), { recursive: true });
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_lib.ts"), path.join(tmp, "_lib.ts"));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/orders/[id]/_guard.ts"), path.join(tmp, "orders/[id]/_guard.ts"));
fs.copyFileSync(path.join(ROOT, "functions/api/admin/orders/[id]/receipt.ts"), path.join(tmp, "orders/[id]/receipt.ts"));
const { onRequestGet, onRequest } = await import(path.join(tmp, "orders/[id]/receipt.ts"));

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "k", ADMIN_RPC_SECRET: "s", TOKEN_ENC_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };
const { sealToken } = await import("file://" + path.join(tmp, "_lib.ts"));
const SEALED = await sealToken(env, "tok");
const ORIGIN = "https://site.example";
const CSRF = "csrf-7";
const ID = "4df0ebc9-2a49-4ad3-932d-61b74781ac75";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

function stub({ receipt = { mime: "image/png", size: PNG.length, uploaded_at: "2026-12-20T10:00:00Z", b64: PNG.toString("base64") }, fail = false } = {}) {
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes("admin_session_check")) return new Response(JSON.stringify({ ok: true, user_id: "u", csrf_hash: await sha(CSRF) }), { status: 200 });
    if (u.includes("admin_receipt_get")) return fail ? new Response("boom", { status: 500 }) : new Response(JSON.stringify(receipt), { status: 200 });
    throw new Error("unexpected " + u);
  };
}
const req = ({ origin = ORIGIN, csrf = CSRF, cookie = true, id = ID } = {}) =>
  new Request(ORIGIN + "/api/admin/orders/" + id + "/receipt", {
    method: "GET",
    headers: { Origin: origin, "x-csrf": csrf, ...(cookie ? { Cookie: "__Host-sah_admin=" + SEALED } : {}) },
  });
const call = (o) => onRequestGet({ request: req(o), env, params: { id: o?.id ?? ID } });

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

stub(); check("من غير كوكي → 401", (await call({ cookie: false })).status === 401);
stub(); check("أصل غريب → 403", (await call({ origin: "https://evil.example" })).status === 403);
stub(); check("CSRF غلط → 403", (await call({ csrf: "x" })).status === 403);
stub(); check("id مش uuid → 404", (await call({ id: "not-a-uuid" })).status === 404);
stub({ receipt: null }); check("مفيش إيصال → 404", (await call({})).status === 404);
stub({ fail: true }); { const rr = await call({}); check("فشل القاعدة → 502", rr.status === 502, "status=" + rr.status + " body=" + (await rr.text()).slice(0,80)); }

stub();
const r = await call({});
const body = new Uint8Array(await r.arrayBuffer());
check("إيصال موجود → 200", r.status === 200);
check("نوع المحتوى صح", r.headers.get("Content-Type") === "image/png");
check("البايتات مطابقة", body.length === PNG.length && Buffer.from(body).equals(PNG));
check("مفيش كاش", (r.headers.get("Cache-Control") || "").includes("no-store"));
check("nosniff موجود", r.headers.get("X-Content-Type-Options") === "nosniff");

check("POST → 405", (await onRequest({ request: new Request(ORIGIN + "/x", { method: "POST" }) })).status === 405);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

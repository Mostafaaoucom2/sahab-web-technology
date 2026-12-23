import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

async function gate(request: Request, env: Env) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { err: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env);
  if (!token) return { err: json({ ok: false }, 401) };
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return { err: json({ ok: false, mfa_required: s && s.mfa_required === true }, 401) };
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { err: json({ error: "bad_csrf" }, 403) };
  return { ok: true };
}

// GET /api/admin/customers?q=&tag=  — قايمة العملاء
// GET /api/admin/customers?key=…    — طلبات عميل واحد
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const url = new URL(request.url);
  const key = url.searchParams.get("key");
  try {
    if (key) {
      const rows = await rpc(env, "admin_customer_orders", { p_key: key, p_limit: 50 });
      return json({ ok: true, orders: Array.isArray(rows) ? rows : [] }, 200);
    }
    const rows = await rpc(env, "admin_customers", {
      p_q: url.searchParams.get("q") || null,
      p_tag: url.searchParams.get("tag") || null,
      p_limit: 200,
    });
    return json({ ok: true, customers: Array.isArray(rows) ? rows : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

// POST /api/admin/customers { email, tag, blocked, note }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.email) return json({ error: "bad_input" }, 400);
  try {
    const out = await rpc(env, "admin_customer_set", {
      p_email: String(b.email).slice(0, 200),
      p_tag: b.tag ? String(b.tag).slice(0, 20) : null,
      p_blocked: !!b.blocked,
      p_note: b.note ? String(b.note).slice(0, 500) : null,
    });
    return json({ ok: !!(out && out.ok) }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

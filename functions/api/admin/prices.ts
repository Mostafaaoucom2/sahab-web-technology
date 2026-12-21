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

// GET /api/admin/prices — قائمة الأسعار من price_book
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  try {
    const rows = await rpc(env, "admin_pricebook_list", {});
    if (rows && rows.__rpc_error) return json({ error: "upstream" }, 502);
    return json({ ok: true, rows: Array.isArray(rows) ? rows : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

// POST /api/admin/prices { kind, key, price }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const body = (await request.json().catch(() => null)) as { kind?: string; key?: string; price?: number } | null;
  if (!body || !body.kind || !body.key || typeof body.price !== "number" || !isFinite(body.price) || body.price < 0) {
    return json({ error: "bad_input" }, 400);
  }
  try {
    const out = await rpc(env, "admin_pricebook_set", {
      p_kind: String(body.kind).slice(0, 40),
      p_key: String(body.key).slice(0, 120),
      p_price: Math.round(body.price),
    });
    if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
    return json({ ok: true, row: out }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

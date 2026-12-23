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

// GET /api/admin/services — الخدمات بأسعارها وحالتها
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  try {
    const rows = await rpc(env, "admin_services", {});
    return json({ ok: true, services: Array.isArray(rows) ? rows : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

// POST /api/admin/services { slug, price, visible, sort, delivery_days }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.slug) return json({ error: "bad_input" }, 400);
  try {
    const out = await rpc(env, "admin_service_set", {
      p_slug: String(b.slug).slice(0, 80),
      p_price: b.price === null || b.price === undefined || b.price === "" ? null : Number(b.price),
      p_visible: b.visible !== false,
      p_sort: b.sort === null || b.sort === undefined || b.sort === "" ? null : Number(b.sort),
      p_delivery_days: b.delivery_days === null || b.delivery_days === undefined || b.delivery_days === "" ? null : Number(b.delivery_days),
      p_title_ar: b.title_ar ? String(b.title_ar).slice(0, 120) : null,
    });
    return json({ ok: !!(out && out.ok) }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

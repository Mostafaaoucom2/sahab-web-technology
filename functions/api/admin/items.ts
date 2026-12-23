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

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const kind = new URL(request.url).searchParams.get("kind") || "";
  try {
    const rows = await rpc(env, "admin_items", { p_kind: kind || null });
    return json({ ok: true, items: Array.isArray(rows) ? rows : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.action) return json({ error: "bad_input" }, 400);
  try {
    if (b.action === "delete") {
      await rpc(env, "admin_item_delete", { p_id: Number(b.id) });
      return json({ ok: true }, 200);
    }
    if (b.action === "save") {
      const out = await rpc(env, "admin_item_save", {
        p_id: b.id ? Number(b.id) : null,
        p_kind: String(b.kind || "").slice(0, 20),
        p_title: String(b.title || "").slice(0, 200),
        p_body: String(b.body || "").slice(0, 4000),
        p_image_url: String(b.image_url || "").slice(0, 500),
        p_sort: b.sort === undefined || b.sort === "" ? 100 : Number(b.sort),
        p_visible: b.visible !== false,
      });
      return json({ ok: !!(out && out.ok), id: out?.id ?? null }, 200);
    }
    return json({ error: "unknown_action" }, 400);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

// GET /api/admin/stats — عدادات اللوحة. قراءة بس.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);

  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);

  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false }, 401);

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  try {
    const out = await rpc(env, "admin_stats", {});
    return json({ ok: true, stats: out || {} }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

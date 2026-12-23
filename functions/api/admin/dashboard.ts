import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

// GET /api/admin/dashboard?days=1|7|30|0 — كل أرقام اللوحة من دالة واحدة.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);

  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const url = new URL(request.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days") || 0), 0), 3650);

  try {
    const out = await rpc(env, "admin_dashboard", { p_days: days });
    if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
    return json({ ok: true, data: out || {} }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

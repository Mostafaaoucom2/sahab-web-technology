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
  const q = new URL(request.url).searchParams.get("q") || "";
  try {
    const [camp, subs] = await Promise.all([
      rpc(env, "admin_campaigns", { p_days: 30 }).catch(() => []),
      rpc(env, "admin_subscribers", { p_q: q || null }).catch(() => []),
    ]);
    return json({ ok: true,
      campaigns: Array.isArray(camp) ? camp : [],
      subscribers: Array.isArray(subs) ? subs : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

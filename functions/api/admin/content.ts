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
  try {
    const items = await rpc(env, "admin_content_list", {});
    return json({ ok: true, items: items || {} }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.items || typeof b.items !== "object") return json({ error: "bad_input" }, 400);
  const clean: Record<string, { ar: string; en: string }> = {};
  for (const [k, v] of Object.entries(b.items).slice(0, 60)) {
    const key = String(k).slice(0, 60);
    const val = v as any;
    clean[key] = { ar: String(val?.ar ?? "").slice(0, 2000), en: String(val?.en ?? "").slice(0, 2000) };
  }
  try {
    const out = await rpc(env, "admin_content_set", { p_items: clean });
    return json({ ok: !!(out && out.ok), count: out?.count ?? 0 }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

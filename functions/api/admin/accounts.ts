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

// GET /api/admin/accounts — كل حسابات الموقع (من غير ما تحتاج طلبات)
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  try {
    const rows = await rpc(env, "admin_accounts_list", {});
    if (rows && rows.__rpc_error) return json({ error: "upstream" }, 502);
    return json({ ok: true, accounts: Array.isArray(rows) ? rows : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

// DELETE /api/admin/accounts?id=uuid — مسح حساب
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "bad_input" }, 400);
  try {
    const out = await rpc(env, "admin_account_delete", { p_user_id: id });
    if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
    return json({ ok: true, result: out }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

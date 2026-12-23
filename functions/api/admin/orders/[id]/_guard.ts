import { type Env, sameOrigin, rpc, sha256, readToken, json } from "../../_lib.ts";

// حارس مشترك لمسارات الكتابة تحت orders/:id. نفس ترتيب التلاتة الموجودين:
// أصل → كوكي → جلسة → CSRF → سر داخلي للقاعدة.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function guard(request: Request, env: Env) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { error: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env);
  if (!token) return { error: json({ ok: false }, 401) };
  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return { error: json({ ok: false }, 401) };
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { error: json({ error: "bad_csrf" }, 403) };
  return { session: s as { user_id: string } };
}

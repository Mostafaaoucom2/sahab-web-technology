import { type Env, sameOrigin, rpc, sha256, readCookie, json } from "./_lib.ts";

// الحالة: بيتحقق من الجلسة ويجدّدها، ويرجّع توكن CSRF متوقّع من الهيدر
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);
  const token = readCookie(request);
  if (!token) return json({ ok: false }, 401);
  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false }, 401);
  const given = request.headers.get("x-csrf") || "";
  const csrfOk = given ? (await sha256(given)) === s.csrf_hash : false;
  return json({ ok: true, user_id: s.user_id, csrf: csrfOk });
};

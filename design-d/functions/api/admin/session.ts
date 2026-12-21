import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

// قراءة بس: بيتحقق من الجلسة ويقول هل الـCSRF المبعوت مطابق. مفيش أي تغيير في حالة من هنا.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const hasOrigin = !!request.headers.get("Origin");
  const hasFetchSite = !!request.headers.get("Sec-Fetch-Site");
  if (!hasOrigin && !hasFetchSite) return json({ ok: false }, 401);
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);

  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);

  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false }, 401);

  const given = request.headers.get("x-csrf") || "";
  const csrfOk = !!given && (await sha256(given)) === s.csrf_hash;
  return json({ ok: true, user_id: s.user_id, csrf_ok: csrfOk });
};

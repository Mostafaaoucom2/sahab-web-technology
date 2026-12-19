import { type Env, sameOrigin, rpc, sha256, readCookie, cookie, json } from "./_lib.ts";

// الخروج: بيتحقق من الأصل، وبعدين من CSRF، وبعدها بيلغي الجلسة في القاعدة (الـhash) وبيمسح الكوكي.
// SameSite=Strict هي الطبقة الأولى، و CSRF طبقة تانية فوقها مش بديل عنها.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);

  const token = readCookie(request);
  if (!token) return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });

  const tokenHash = await sha256(token);
  const s = await rpc(env, "admin_session_check", { p_token_hash: tokenHash });
  if (!s.ok) return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  await rpc(env, "admin_session_revoke", { p_token_hash: tokenHash });
  return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
};

import { type Env, sameOrigin, rpc, sha256, readToken, cookie, csrfCookie, json } from "./_lib.ts";

// الخروج: بيتحقق من الأصل، وبعدين من CSRF، وبعدها بيلغي الجلسة في القاعدة (الـhash) وبيمسح الكوكي.
// SameSite=Strict هي الطبقة الأولى، و CSRF طبقة تانية فوقها مش بديل عنها.
// بيمسح كوكي الجلسة وكوكي الـCSRF مع بعض
const cleared = () => {
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  h.append("Set-Cookie", cookie("", 0));
  h.append("Set-Cookie", csrfCookie("", 0));
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: h });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);

  const token = await readToken(request, env);
  if (!token) return cleared();

  const tokenHash = await sha256(token);
  const s = await rpc(env, "admin_session_check", { p_token_hash: tokenHash });
  if (!s.ok) return cleared();

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  await rpc(env, "admin_session_revoke", { p_token_hash: tokenHash });
  return cleared();
};

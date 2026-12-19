import { type Env, sameOrigin, rpc, sha256, readCookie, cookie, json } from "./_lib.ts";

// الخروج: بيلغي الجلسة في القاعدة (الـhash) وبعدين يمسح الكوكي.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);
  const token = readCookie(request);
  if (token) await rpc(env, "admin_session_revoke", { p_token_hash: await sha256(token) }).catch(() => {});
  return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
};

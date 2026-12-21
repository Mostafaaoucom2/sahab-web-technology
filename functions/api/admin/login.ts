import { type Env, sameOrigin, rpc, rand, sha256, sealToken, cookie, csrfCookie, json } from "./_lib.ts";

// الدخول: يتحقق من إيميل/باسورد عند Supabase، يتأكد إنه أدمن، يعمل جلسة بتوكن عشوائي ٣٢ بايت،
// ويحط الكوكي first-party. التوكن الخام بيتحط في الكوكي بس؛ القاعدة بتشوف الـhash فقط.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);
  const { email, password } = await request.json().catch(() => ({}));
  if (!email || !password) return json({ error: "missing" }, 400);

  const bucket = await sha256(`${email}|${request.headers.get("CF-Connecting-IP") || "?"}`);
  const rate = await rpc(env, "admin_login_check", { p_bucket: bucket });
  if (!rate.allowed) return json({ error: "rate_limited" }, 429);

  const auth = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!auth.ok) {
    await rpc(env, "admin_login_fail", { p_bucket: bucket }).catch(() => {});
    return json({ error: "bad_credentials" }, 401);
  }
  const { access_token, user } = await auth.json();

  const who = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/v2_is_admin`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: "{}",
  }).then((r) => r.json()).catch(() => false);
  if (who !== true) return json({ error: "not_admin" }, 403);

  await rpc(env, "admin_login_clear", { p_bucket: bucket }).catch(() => {});
  if (!env.TOKEN_ENC_KEY) return json({ error: "config" }, 500);   // fail-closed: من غير مفتاح مفيش جلسة
  const token = rand(32);
  const csrf = rand(16);
  await rpc(env, "admin_session_create", {
    p_token_hash: await sha256(token),
    p_csrf_hash: await sha256(csrf),
    p_user: user.id,
    p_ttl: 1800,
  });
  // كوكي الجلسة HttpOnly + كوكي CSRF مقروء، الاتنين SameSite=Strict و Secure
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  // الكوكي بتشيل النص المشفّر (AES-GCM) — التوكن الخام مبيخرجش منها أبدًا.
  let sealed: string;
  try {
    sealed = await sealToken(env, token);
  } catch {
    return json({ error: "config" }, 500);
  }
  h.append("Set-Cookie", cookie(sealed, 1800));
  h.append("Set-Cookie", csrfCookie(csrf, 1800));
  return new Response(JSON.stringify({ ok: true, csrf }), { status: 200, headers: h });
};

import { type Env, sameOrigin, rpc, sha256, createSession, signNonce, json } from "./_lib.ts";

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

  // لو الـMFA مفعّل: مفيش جلسة هنا. بنرجع تحدي موقّع قصير العمر، والجلسة بتتعمل بعد الكود بس.
  const mfa = await rpc(env, "admin_mfa_state", { p_user: user.id }).catch(() => null);
  if (mfa && mfa.enabled) {
    return json({ ok: false, mfa: true, nonce: await signNonce(env, user.id) }, 200);
  }

  const s = await createSession(env, user.id, 1800);
  if (s.error) return s.error;
  return s.response;
};

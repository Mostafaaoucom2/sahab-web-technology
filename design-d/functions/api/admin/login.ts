import { type Env, sameOrigin, rpc, rpcError, sha256, createSession, signNonce, json } from "./_lib.ts";

// الدخول: يتحقق من إيميل/باسورد عند Supabase، يتأكد إنه أدمن، يعمل جلسة بتوكن عشوائي ٣٢ بايت،
// ويحط الكوكي first-party. التوكن الخام بيتحط في الكوكي بس؛ القاعدة بتشوف الـhash فقط.
// Turnstile على السيرفر: لو السر مضبوط، أي دخول من غيره بيترفض قبل أي محاولة تحقق.
async function turnstileOk(env: Env, token: string, ip: string) {
  if (!env.TURNSTILE_SECRET) return false; // fail-closed: مفيش سر = مفيش دخول (بدل ما يعدّي بدون تحقق)
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip });
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  if (!r.ok) return false;
  const j = await r.json().catch(() => ({}));
  return j.success === true;
}

export const onRequestPost: PagesFunction<Env> = async (ctx) => {
  try {
    return await handle(ctx);
  } catch (e: any) {
    // احتياطي أخير: أي استثناء غير متوقع بيرجع JSON مفهوم، مش صفحة خطأ
    return json({ error: "server", detail: String(e?.message || e).slice(0, 160) }, 500);
  }
};

const handle = async ({ request, env }: { request: Request; env: Env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);
  const { email, password, turnstile_token } = await request.json().catch(() => ({}));
  if (!email || !password) return json({ error: "missing" }, 400);
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  if (!(await turnstileOk(env, turnstile_token || "", ip))) return json({ error: "bad_credentials" }, 401);

  const bucket = await sha256(`${email}|${request.headers.get("CF-Connecting-IP") || "?"}`);
  const rate = await rpc(env, "admin_login_check", { p_bucket: bucket });
  const rateErr = rpcError(rate);
  if (rateErr) return json({ error: "rpc_failed", ...rateErr }, 500);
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
  // نفس الرد للاعتماد الغلط ولغير الأدمن — مفيش كشف لحالة الحساب
  if (who !== true) return json({ error: "bad_credentials" }, 401);

  await rpc(env, "admin_login_clear", { p_bucket: bucket }).catch(() => {});

  // لو الـMFA مفعّل: مفيش جلسة هنا. بنرجع تحدي موقّع قصير العمر، والجلسة بتتعمل بعد الكود بس.
  // fail-closed: لو حالة الـMFA مش معروفة، مفيش جلسة (مش بنعدّي كأنها متقفلة)
  const mfa = await rpc(env, "admin_mfa_state", { p_user: user.id });
  const mfaErr = rpcError(mfa);
  if (mfaErr) return json({ error: "rpc_failed", ...mfaErr }, 500);
  if (mfa && mfa.enabled) {
    return json({ ok: false, mfa: true, nonce: await signNonce(env, user.id) }, 200);
  }

  const s = await createSession(env, user.id, 1800);
  if (s.error) return s.error;
  return s.response;
};

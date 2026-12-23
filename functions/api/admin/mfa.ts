import { type Env, sameOrigin, rpc, sha256, openToken, verifyNonce, createSession, json } from "./_lib.ts";
import { totpVerify } from "./_totp.ts";

// POST /api/admin/mfa — الخطوة التانية بعد الباسورد: كود TOTP أو كود استرجاع.
// مفيش جلسة قبل ما الكود يتحقق. السر بيفضل مشفّر في القاعدة وبيتفك هنا بس.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return json({ error: "bad_origin" }, 403);

  let body: { nonce?: string; code?: string } = {};
  try {
    body = (await request.json()) as { nonce?: string; code?: string };
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const userId = await verifyNonce(env, String(body.nonce || ""));
  if (!userId) return json({ error: "bad_nonce" }, 401);

  const code = String(body.code || "").trim();
  if (!code) return json({ error: "missing_code" }, 400);

  // حد محاولات على الكود: ٦ محاولات لكل مستخدم+IP في ١٥ دقيقة. مفيش تخمين للأكواد.
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  const bucket = await sha256(`mfa|${userId}|${ip}`);
  const gate = await rpc(env, "rl_hit", { p_bucket: bucket, p_limit: 6, p_window_secs: 900 }, { keyed: false }).catch(() => null);
  if (gate === false) return json({ error: "rate_limited" }, 429);

  const row = await rpc(env, "admin_mfa_secret", { p_user: userId }).catch(() => null);
  if (!row || !row.secret_enc || row.confirmed !== true) return json({ error: "mfa_not_ready" }, 409);

  const secret = await openToken(env, String(row.secret_enc));
  if (!secret) return json({ error: "config" }, 500);

  let ok = false;
  if (/^\d{6}$/.test(code)) {
    ok = await totpVerify(secret, code);
  } else {
    // كود استرجاع: بيتقارن بالـhash، وبيتحرق أول استخدام
    const hash = await sha256(code.toUpperCase());
    ok = await rpc(env, "admin_mfa_use_recovery", { p_user: userId, p_hash: hash }).catch(() => false) === true;
  }
  if (!ok) return json({ error: "bad_code" }, 401);

  const s = await createSession(env, userId, 28800);
  if (s.error) return s.error;
  return s.response;
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

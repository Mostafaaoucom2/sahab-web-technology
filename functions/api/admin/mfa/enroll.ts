import { type Env, sameOrigin, rpc, sha256, readToken, sealToken, openToken, json } from "../_lib.ts";
import { newSecret, otpauthUrl, totpVerify, newRecoveryCodes } from "../_totp.ts";

// /api/admin/mfa/enroll — تسجيل الـMFA (لازم جلسة أدمن قايمة)
// GET  : الحالة (مفعّل؟ فيه تسجيل مبدئي؟ كام كود استرجاع فاضل)
// POST : يبدأ التسجيل ويرجّع السر مرة واحدة + رابط otpauth (السر بيتخزن مشفّر)
// PUT  : يأكد بأول كود، ويرجّع أكواد الاسترجاع مرة واحدة (بيتخزن hash منها بس)
async function guard(request: Request, env: Env) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { error: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env);
  if (!token) return { error: json({ ok: false }, 401) };
  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return { error: json({ ok: false }, 401) };
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { error: json({ error: "bad_csrf" }, 403) };
  return { userId: s.user_id as string };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;
  const st = await rpc(env, "admin_mfa_state", { p_user: g.userId }).catch(() => null);
  return json({ ok: true, state: st || { enabled: false, pending: false, recovery_left: 0 } }, 200);
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;
  if (!env.TOKEN_ENC_KEY) return json({ error: "config" }, 500);

  const st = await rpc(env, "admin_mfa_state", { p_user: g.userId }).catch(() => null);
  if (st && st.enabled) return json({ error: "already_enabled" }, 409);

  const secret = newSecret();
  await rpc(env, "admin_mfa_enroll", { p_user: g.userId, p_secret_enc: await sealToken(env, secret) });
  // السر بيترجع مرة واحدة بس، عشان المستخدم يضيفه في تطبيق المصادقة
  return json({ ok: true, secret, otpauth: otpauthUrl(secret, "admin@sahab") }, 200);
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;
  if (!env.TOKEN_ENC_KEY) return json({ error: "config" }, 500);

  let body: { code?: string } = {};
  try { body = (await request.json()) as { code?: string }; } catch { return json({ error: "bad_json" }, 400); }

  const row = await rpc(env, "admin_mfa_secret", { p_user: g.userId }).catch(() => null);
  if (!row || !row.secret_enc) return json({ error: "not_started" }, 409);
  const secret = await openToken(env, String(row.secret_enc));
  if (!secret) return json({ error: "config" }, 500);
  if (!(await totpVerify(secret, String(body.code || "")))) return json({ error: "bad_code" }, 401);

  const codes = newRecoveryCodes();
  const hashes = await Promise.all(codes.map((c) => sha256(c)));
  await rpc(env, "admin_mfa_confirm", { p_user: g.userId, p_recovery: JSON.stringify(hashes) });
  return json({ ok: true, recovery_codes: codes }, 200);
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

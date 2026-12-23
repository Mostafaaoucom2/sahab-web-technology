// GET /api/admin/retention — عرض فقط: إيه اللي هيتمسح لو طبّقنا التقادم. مفيش أي مسح هنا.
import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);

  const url = new URL(request.url);
  const pdf = Number(url.searchParams.get("pdf_days") || 365);
  const rec = Number(url.searchParams.get("receipt_days") || 90);
  const out = await rpc(env, "admin_retention_dry_run", { p_pdf_days: pdf, p_receipt_days: rec });
  if (!out || (out as any).__rpc_error) return json({ error: "upstream" }, 502);
  return json({ ok: true, dry_run: true, plan: out }, 200);
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

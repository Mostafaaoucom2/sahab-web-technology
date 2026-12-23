import { type Env, sameOrigin, rpc, sha256, readToken, json } from "../_lib.ts";

// GET /api/admin/orders — قائمة الطلبات مع بحث وفلترة (رقم/اسم/حالة/دفع/تاريخ).
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);

  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);

  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 25), 1), 200);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
  const status = (url.searchParams.get("status") || "").trim().slice(0, 40) || null;
  const pay = (url.searchParams.get("pay") || "").trim().slice(0, 40) || null;
  const q = (url.searchParams.get("q") || "").trim().slice(0, 80) || null;
  const from = (url.searchParams.get("from") || "").trim().slice(0, 30) || null;
  const to = (url.searchParams.get("to") || "").trim().slice(0, 30) || null;

  try {
    const out = await rpc(env, "admin_orders_search", {
      p_q: q, p_status: status, p_pay_status: pay,
      p_from: from, p_to: to,
      p_limit: limit, p_offset: offset,
    });
    if (out && out.__rpc_error) {
      // رجوع آمن للدالة القديمة لو الجديدة مش موجودة بعد
      const rows = await rpc(env, "admin_orders_list", { p_limit: limit, p_offset: offset, p_status: status });
      return json({ ok: true, rows: Array.isArray(rows) ? rows : [], limit, offset, total: null }, 200);
    }
    return json({ ok: true, rows: out?.rows || [], total: out?.total ?? null, count: out?.count ?? 0, limit, offset }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

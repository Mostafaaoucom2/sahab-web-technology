import { type Env, sameOrigin, rpc, sha256, readToken, json } from "../_lib.ts";

// GET /api/admin/orders — قائمة الطلبات. قراءة بس.
// المتصفح مايشوفش توكن؛ الكوكي __Host- بتتحقق هنا، والنداء للقاعدة بسر داخلي.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);

  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);

  // الجلسة لازم تكون حساب مفعّل عليه MFA — غير كده الصفحة بتعرض شاشة التسجيل
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);

  // قراءة محمية كمان بالـCSRF: نفس التوكن اللي الصفحة بتبعته مع أي نداء
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 25), 1), 100);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
  const status = (url.searchParams.get("status") || "").trim().slice(0, 40);

  try {
    const rows = await rpc(env, "admin_orders_list", {
      p_limit: limit,
      p_offset: offset,
      p_status: status || null,
    });
    return json({ ok: true, rows: Array.isArray(rows) ? rows : [], limit, offset }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async ({ request }) =>
  request.method === "GET" ? json({ error: "method" }, 405) : json({ error: "method" }, 405);

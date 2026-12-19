import { type Env, sameOrigin, rpc, sha256, readCookie, json } from "../_lib.ts";

// GET /api/admin/orders/:id — تفاصيل طلب واحد. قراءة بس.
export const onRequestGet: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);

  const token = readCookie(request);
  if (!token) return json({ ok: false }, 401);

  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false }, 401);

  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const id = String(params?.id || "").trim();
  // معرّف الطلب uuid. أي شكل تاني → 404 نظيف، مش 500.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return json({ error: "not_found" }, 404);

  try {
    const row = await rpc(env, "admin_order_get", { p_id: id });
    if (!row || row.id === undefined || row.id === null) return json({ error: "not_found" }, 404);
    return json({ ok: true, order: row }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

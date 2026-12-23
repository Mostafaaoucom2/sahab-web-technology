import { type Env, sameOrigin, rpc, sha256, readToken, json } from "../_lib.ts";

// /api/admin/orders/:id
// GET   — تفاصيل طلب واحد (قراءة).
// PATCH — تغيير الحالة (كتابة). الحالة لازم تكون من القائمة المسموحة في القاعدة.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// نفس القيم المسموحة في orders_v2.status — لو القاعدة اتغيرت لازم يتغير هنا كمان
const STATUSES = new Set(["new", "contacted", "in_progress", "done", "cancelled"]);

async function guard(request: Request, env: Env) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { error: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env);
  if (!token) return { error: json({ ok: false }, 401) };
  const s = await rpc(env, "admin_session_check", { p_token_hash: await sha256(token) });
  if (!s.ok) return { error: json({ ok: false }, 401) };
  // الـCSRF مطلوب في القراءة والكتابة: أي نداء من المتصفح لازم يثبت إنه من نفس الصفحة
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { error: json({ error: "bad_csrf" }, 403) };
  return { session: s as { user_id: string } };
}

export const onRequestGet: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;

  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);

  try {
    const row = await rpc(env, "admin_order_get", { p_id: id });
    if (!row || row.id === undefined || row.id === null) return json({ error: "not_found" }, 404);
    return json({ ok: true, order: row }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequestPatch: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;

  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const status = typeof body.status === "string" ? body.status.trim() : "";
  if (!STATUSES.has(status)) return json({ error: "bad_status" }, 400);

  try {
    const row = await rpc(env, "admin_order_update", { p_id: id, p_status: status, p_actor: g.session.user_id });
    if (!row || row.id === undefined || row.id === null) return json({ error: "not_found" }, 404);
    return json({ ok: true, order: row }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

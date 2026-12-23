import { type Env, json, rpc } from "../../_lib.ts";
import { guard, UUID } from "./_guard.ts";

// GET /api/admin/orders/:id — تفاصيل طلب واحد: البيانات + الرسايل + حالة الإيصال والدفع.
export const onRequestGet: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;
  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);
  const out = await rpc(env, "admin_order_get", { p_id: id });
  if (!out || out.id === undefined || out.id === null) return json({ error: "not_found" }, 404);
  return json({ ok: true, order: out }, 200);
};

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

import { type Env, json, rpc } from "../../_lib.ts";
import { guard, UUID } from "./_guard.ts";

// POST /api/admin/orders/:id/reject-payment — رفض الإيصال مع سبب. بيتسجل في order_events + رسالة للعميل.
export const onRequestPost: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;
  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ error: "bad_json" }, 400); }
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  if (reason.length < 3) return json({ error: "bad_reason" }, 400);
  const out = await rpc(env, "admin_order_reject_payment", { p_id: id, p_reason: reason, p_actor: g.session.user_id });
  if (!out || out.id === undefined || out.id === null) return json({ error: "not_found" }, 404);
  return json({ ok: true, order: out }, 200);
};

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

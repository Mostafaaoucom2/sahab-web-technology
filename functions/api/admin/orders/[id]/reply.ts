import { type Env, json } from "../../_lib.ts";
import { guard, UUID } from "./_guard.ts";
import { notifyOwner, messageEmail } from "../../../_notify.ts";

// POST /api/admin/orders/:id/reply — رد الأدمن على رسائل العميل. بيتسجل في order_events.
export const onRequestPost: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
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
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!text || text.length > 2000) return json({ error: "bad_body" }, 400);

  try {
    const out = await rpcCall(env, id, text, g.session.user_id);
    try {
      const mail = messageEmail({ orderNo: id.slice(0, 6).toUpperCase(), body: text, from: "الأدمن" });
      await notifyOwner(env as never, mail.subject, mail.html);
    } catch { /* fail-soft */ }
    return json({ ok: true, message: out }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

async function rpcCall(env: Env, id: string, text: string, actor: string) {
  const { rpc } = await import("../../_lib.ts");
  return rpc(env, "admin_order_reply", { p_id: id, p_body: text, p_actor: actor });
}

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

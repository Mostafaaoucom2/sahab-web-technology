import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

// POST /api/admin/order-action { id, action, ... } — إجراءات الطلب الداخلية
// action: fields | log | duplicate | trash | restore | delete | invoice
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.id || !b.action) return json({ error: "bad_input" }, 400);

  try {
    if (b.action === "fields") {
      const out = await rpc(env, "admin_order_set_fields", {
        p_id: b.id,
        p_notes: typeof b.notes === "string" ? b.notes.slice(0, 4000) : null,
        p_due: b.due ? new Date(b.due).toISOString() : null,
        p_assignee: typeof b.assignee === "string" ? b.assignee.slice(0, 120) : null,
        p_actor: s.user_id || null,
      });
      if (out && out.__rpc_error) return json({ error: "upstream", detail: out.__rpc_error.detail, fn: out.__rpc_error.fn }, 502);
      return json({ ok: true, row: out }, 200);
    }
    if (b.action === "log") {
      const out = await rpc(env, "admin_order_log", { p_id: b.id });
      return json({ ok: true, rows: Array.isArray(out) ? out : [] }, 200);
    }
    if (b.action === "duplicate") {
      const out = await rpc(env, "admin_order_duplicate", { p_id: b.id });
      if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
      return json({ ok: true, id: out?.id }, 200);
    }
    if (b.action === "trash" || b.action === "restore") {
      const out: any = await rpc(env, "admin_order_trash", { p_id: b.id, p_restore: b.action === "restore" });
      if (!out || out.__rpc_error) return json({ error: "upstream", detail: out && out.__rpc_error ? out.__rpc_error.detail : "no_result" }, 502);
      if (out.ok !== true) return json({ error: "not_deleted" }, 502);
      return json({ ok: true, deleted: b.action === "trash" }, 200);
    }
    if (b.action === "invoice") {
      const out = await rpc(env, "admin_invoice_set", {
        p_id: b.id,
        p_invoice_no: String(b.invoice_no || "").slice(0, 40),
        p_tax_rate: Number(b.tax_rate || 0),
      });
      if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
      return json({ ok: true }, 200);
    }
    if (b.action === "delete") {
      const out: any = await rpc(env, "admin_order_delete", { p_id: b.id });
      if (!out || out.__rpc_error) return json({ error: "upstream", detail: out && out.__rpc_error ? out.__rpc_error.detail : "no_result" }, 502);
      if (out.ok !== true) return json({ error: "not_deleted" }, 502);
      return json({ ok: true, deleted: true }, 200);
    }
    return json({ error: "unknown_action" }, 400);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

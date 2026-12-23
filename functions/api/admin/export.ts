import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// GET /api/admin/export?format=csv&... — تصدير الطلبات CSV (نفس فلاتر القائمة)
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return json({ ok: false, mfa_required: s && s.mfa_required === true }, 401);
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return json({ error: "bad_csrf" }, 403);

  const url = new URL(request.url);
  const status = (url.searchParams.get("status") || "").trim() || null;
  const pay = (url.searchParams.get("pay") || "").trim() || null;
  const q = (url.searchParams.get("q") || "").trim() || null;
  const from = (url.searchParams.get("from") || "").trim() || null;
  const to = (url.searchParams.get("to") || "").trim() || null;

  try {
    const out = await rpc(env, "admin_orders_search", {
      p_q: q, p_status: status, p_pay_status: pay, p_from: from, p_to: to, p_limit: 200, p_offset: 0,
    });
    if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
    const rows: any[] = Array.isArray(out?.rows) ? out.rows : [];
    const head = ["order_id", "created_at", "customer_name", "phone", "email", "service", "amount", "paid", "status", "pay_status", "receipt_uploaded_at", "payment_confirmed_at"];
    const lines = [head.join(",")];
    for (const r of rows) {
      lines.push([
        "SAH-" + String(r.id || "").slice(0, 6).toUpperCase(),
        r.created_at, r.customer_name, r.phone, r.customer_email, r.service_name,
        r.amount, r.paid_amount, r.status, r.pay_status, r.receipt_uploaded_at, r.payment_confirmed_at,
      ].map(csvCell).join(","));
    }
    const body = "\uFEFF" + lines.join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sahab-orders-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

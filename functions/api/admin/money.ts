import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

async function gate(request: Request, env: Env) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { err: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env);
  if (!token) return { err: json({ ok: false }, 401) };
  const s = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return { err: json({ ok: false, mfa_required: s && s.mfa_required === true }, 401) };
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { err: json({ error: "bad_csrf" }, 403) };
  return { ok: true };
}

// GET /api/admin/money — المصروفات والكوبونات
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  try {
    const q = new URL(request.url).searchParams.get("q") || "";
    const safe = async (fn: string, args: any) => { try { return await rpc(env, fn, args); } catch { return null; } };
    const [exp, coup, profit, pays] = await Promise.all([
      safe("admin_expenses", {}),
      safe("admin_coupons", {}),
      safe("admin_profit_report", { p_months: 6 }),
      safe("admin_payments_log", { p_q: q || null, p_limit: 50 }),
    ]);
    return json({ ok: true,
      expenses: Array.isArray(exp) ? exp : [],
      coupons: Array.isArray(coup) ? coup : [],
      profit: Array.isArray(profit) ? profit : [],
      payments: Array.isArray(pays) ? pays : [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

// POST /api/admin/money { action: expense_add | expense_delete | coupon_set }
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  const b = (await request.json().catch(() => null)) as any;
  if (!b || !b.action) return json({ error: "bad_input" }, 400);
  try {
    if (b.action === "expense_add") {
      const out = await rpc(env, "admin_expense_add", {
        p_title: String(b.title || "").slice(0, 160),
        p_amount: Number(b.amount || 0),
        p_category: String(b.category || "").slice(0, 60),
        p_note: String(b.note || "").slice(0, 500),
      });
      if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
      return json({ ok: true, id: out?.id }, 200);
    }
    if (b.action === "expense_delete") {
      await rpc(env, "admin_expense_delete", { p_id: b.id });
      return json({ ok: true }, 200);
    }
    if (b.action === "coupon_set") {
      const out = await rpc(env, "admin_coupon_set", {
        p_code: String(b.code || "").slice(0, 40),
        p_percent: b.percent === null || b.percent === undefined || b.percent === "" ? null : Number(b.percent),
        p_amount: b.amount === null || b.amount === undefined || b.amount === "" ? null : Number(b.amount),
        p_active: b.active !== false,
        p_first_only: !!b.first_order_only,
        p_expires: b.expires ? new Date(b.expires).toISOString() : null,
      });
      if (out && out.__rpc_error) return json({ error: "upstream" }, 502);
      return json({ ok: true }, 200);
    }
    return json({ error: "unknown_action" }, 400);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

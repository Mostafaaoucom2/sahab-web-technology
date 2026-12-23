import { type Env, json } from "./admin/_lib";

// /api/profile — بيانات العميل: قراءة وتعديل + تغيير الإيميل/الباسورد.
// كل النداءات بتوكن العميل نفسه؛ الحفظ بيمشي عبر دوال SECURITY DEFINER بتتحقق من auth.uid().

function tokenOf(request: Request): string {
  const h = request.headers.get("authorization") || "";
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const tk = tokenOf(request);
  if (!tk) return json({ ok: false, error: "auth" }, 401);
  const H = { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${tk}`, "Content-Type": "application/json" };
  try {
    const meRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: H });
    if (!meRes.ok) return json({ ok: false, error: "auth" }, 401);
    const me = (await meRes.json()) as { id?: string; email?: string; email_confirmed_at?: string; last_sign_in_at?: string; created_at?: string };
    if (!me.id) return json({ ok: false, error: "auth" }, 401);
    const pr = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_profile_get`, { method: "POST", headers: H, body: "{}" });
    const p = pr.ok ? ((await pr.json()) as Record<string, unknown>) : {};
    return json({
      ok: true,
      email: me.email || "",
      email_confirmed: !!me.email_confirmed_at,
      last_sign_in_at: me.last_sign_in_at || "",
      created_at: me.created_at || "",
      full_name: (p.full_name as string) || "",
      phone: (p.phone as string) || "",
      company_name: (p.company_name as string) || "",
      invoice_address: (p.invoice_address as string) || "",
    }, 200);
  } catch {
    return json({ ok: false, error: "server" }, 502);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const tk = tokenOf(request);
  if (!tk) return json({ ok: false, error: "auth" }, 401);
  const H = { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${tk}`, "Content-Type": "application/json" };
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ ok: false, error: "bad" }, 400); }

  const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const action = s(body.action, 20);

  try {
    if (action === "password") {
      const pw = typeof body.password === "string" ? body.password : "";
      if (pw.length < 8) return json({ ok: false, error: "short" }, 400);
      const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { method: "PUT", headers: H, body: JSON.stringify({ password: pw }) });
      return json({ ok: r.ok, error: r.ok ? undefined : "auth" }, r.ok ? 200 : 400);
    }

    if (action === "email") {
      const em = s(body.email, 160).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)) return json({ ok: false, error: "email" }, 400);
      const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { method: "PUT", headers: H, body: JSON.stringify({ email: em }) });
      if (r.ok) return json({ ok: true }, 200);
      let code = "";
      let detail = "";
      try {
        const e = (await r.json()) as { msg?: string; error_code?: string; message?: string };
        code = e.error_code || "";
        detail = e.msg || e.message || "";
      } catch { /* ignore */ }
      // نفرّق بين «الإيميل الجديد مش صالح» و«التغيير نفسه فشل»
      if ((r.status === 401 || r.status === 403) && /jwt|expired|token/i.test(detail)) {
        return json({ ok: false, error: "unauth" }, 401);
      }
      const mentionsNew = detail.toLowerCase().includes(em.toLowerCase());
      const invalid = code === "email_address_invalid" || /is invalid|invalid email/i.test(detail);
      if (invalid && mentionsNew) {
        return json({
          ok: false,
          error: "email",
          reason: "new_email_invalid",
          message: "الإيميل الجديد مش صالح. اكتب إيميل حقيقي تاني.",
        }, 400);
      }
      if (invalid) {
        return json({
          ok: false,
          error: "email",
          reason: "account_email_invalid",
          message: "الحساب مسجّل بإيميل مش صالح عند مزوّد الحساب (زي example.com)، فالتغيير مرفوض. سجّل بإيميل حقيقي أو كلّمنا على واتساب.",
        }, 400);
      }
      return json({
        ok: false,
        error: "email",
        reason: "change_failed",
        message: "مش قادرين نغيّر الإيميل دلوقتي. جرّب تاني بعد شوية أو كلّمنا على واتساب.",
      }, 400);
    }

    const up = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_profile_save`, {
      method: "POST",
      headers: H,
      body: JSON.stringify({
        p_full_name: s(body.full_name, 120),
        p_phone: s(body.phone, 30),
        p_company: s(body.company_name, 120),
        p_address: s(body.invoice_address, 400),
      }),
    });
    if (!up.ok) return json({ ok: false, error: "save" }, 502);
    const saved = (await up.json()) as Record<string, unknown>;
    if (!saved || saved.ok !== true) return json({ ok: false, error: "save" }, 502);
    return json({ ok: true }, 200);
  } catch {
    return json({ ok: false, error: "server" }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

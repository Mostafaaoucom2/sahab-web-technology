import { type Env, json } from "./admin/_lib";

// GET /api/company — بيانات الشركة المعلنة (الاسم، العنوان، واتساب، الدفع) من إعدادات اللوحة.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/public_company`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!r.ok) return json({ ok: false }, 502);
    const c = (await r.json()) as Record<string, unknown>;
    return new Response(JSON.stringify({ ok: true, company: c || {} }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  } catch {
    return json({ ok: false }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

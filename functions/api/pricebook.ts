import { json } from "./admin/_lib.ts";

type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };

// GET /api/pricebook — أسعار الخدمات والباقات المعلنة (بيانات عامة، بدون جلسة).
// الصفحات بتعرض القيم الثابتة أولاً، وبعدها بتحدّثها من هنا. لو الخدمة وقعت، القيم الثابتة تفضل.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/public_prices`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!r.ok) return json({ ok: false }, 502);
    const out = await r.json();
    return new Response(JSON.stringify({ ok: true, services: out?.services || {}, packages: out?.packages || {} }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
    });
  } catch {
    return json({ ok: false }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

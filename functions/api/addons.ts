import { type Env, json } from "./admin/_lib";

// GET /api/addons?service=<slug> — الخدمات الإضافية المتاحة للخدمة مع سعرها المسجّل في قاعدة البيانات.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const slug = (new URL(request.url).searchParams.get("service") || "").toLowerCase();
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return json({ ok: false, addons: [] }, 400);
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/public_addons`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_service: slug }),
    });
    if (!r.ok) return json({ ok: false, addons: [] }, 502);
    const rows = (await r.json()) as { id: string; price: number }[];
    return new Response(JSON.stringify({ ok: true, addons: Array.isArray(rows) ? rows : [] }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120" },
    });
  } catch {
    return json({ ok: false, addons: [] }, 502);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

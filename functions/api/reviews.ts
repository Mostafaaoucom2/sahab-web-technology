// GET /api/reviews — تقييمات العملاء المنشورة (نجوم + تعليق). بيانات مجهولة: مفيش أسماء ولا أرقام طلبات.
type Env = { SUPABASE_URL: string; SUPABASE_SERVICE_KEY?: string };
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" } });

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.SUPABASE_SERVICE_KEY) return json({ ok: false, items: [], count: 0 }, 200);
  try {
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/order_ratings?select=stars,comment,created_at&stars=gte.4&comment=not.is.null&order=created_at.desc&limit=12`,
      { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` } },
    );
    if (!r.ok) return json({ ok: false, items: [], count: 0 }, 200);
    const rows = (await r.json()) as { stars: number; comment: string; created_at: string }[];
    const items = (Array.isArray(rows) ? rows : [])
      .filter((x) => (x.comment || "").trim().length >= 12)
      .map((x) => ({ stars: Number(x.stars) || 5, comment: String(x.comment).trim().slice(0, 400), when: String(x.created_at || "").slice(0, 10) }));
    const avg = items.length ? Math.round((items.reduce((a, b) => a + b.stars, 0) / items.length) * 10) / 10 : 0;
    return json({ ok: true, count: items.length, avg, items });
  } catch {
    return json({ ok: false, items: [], count: 0 }, 200);
  }
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

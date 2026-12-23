import { type Env, rpc, json } from "./admin/_lib";

// GET /api/items?kind=portfolio|faq|testimonial — العناصر العامة
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kind = new URL(request.url).searchParams.get("kind") || "";
  if (!kind) return json({ ok: false, items: [] }, 200);
  try {
    const rows = await rpc(env, "public_items", { p_kind: kind }, { keyed: false });
    return new Response(JSON.stringify({ ok: true, items: Array.isArray(rows) ? rows : [] }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" },
    });
  } catch {
    return json({ ok: false, items: [] }, 200);
  }
};

// POST /api/status — تتبّع الطلب برقمه + آخر ٤ أرقام من الموبايل.
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const GENERIC = { found: false };
export async function onRequestPost(ctx: { request: Request; env: Env }) {
  const { request, env } = ctx;
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json(GENERIC, 403);
  let body: { no?: string; phone_last?: string } = {};
  try { body = await request.json(); } catch { return json(GENERIC, 400); }
  const no = String(body.no || "").trim();
  const pl = String(body.phone_last || "").trim();
  if (!no || !/^[0-9]{4}$/.test(pl)) return json({ found: false, error: "bad_input" }, 400);
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_order_status`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_no: no.slice(0, 40), p_phone_last: pl }),
    });
    if (!r.ok) return json(GENERIC, 502);
    return json(await r.json());
  } catch { return json(GENERIC, 502); }
}

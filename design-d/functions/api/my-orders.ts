// GET /api/my-orders — طلبات المستخدم المسجّل، بهويته هو (JWT من Supabase Auth).
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
export async function onRequestGet(ctx: { request: Request; env: Env }) {
  const { request, env } = ctx;
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S{20,}$/.test(auth)) return json({ ok: false, error: "unauth" }, 401);
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_my_orders`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: auth, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!r.ok) return json({ ok: false, error: "rpc" }, 502);
    return json(await r.json());
  } catch { return json({ ok: false, error: "rpc" }, 502); }
}

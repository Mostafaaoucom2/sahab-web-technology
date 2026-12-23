// POST /api/rate — تقييم العميل بعد التسليم (نجوم + ملاحظة).
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; SUPABASE_SERVICE_KEY?: string };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost(ctx: { request: Request; env: Env }) {
  const { request, env } = ctx;
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false }, 403);
  let b: { no?: string; phone_last?: string; stars?: number; comment?: string } = {};
  try { b = await request.json(); } catch { return json({ ok: false, error: "bad_input" }, 400); }
  const no = String(b.no || "").trim().slice(0, 40);
  const pl = String(b.phone_last || "").trim();
  const stars = Number(b.stars);
  const comment = String(b.comment || "").trim().slice(0, 500);
  if (!no || !/^[0-9]{4}$/.test(pl) || !Number.isInteger(stars) || stars < 1 || stars > 5) return json({ ok: false, error: "bad_input" }, 400);
  if (!env.SUPABASE_SERVICE_KEY) return json({ ok: false }, 500);

  // نتأكد إن الطلب موجود وبياناته صح وإنه اتسلّم فعلاً
  const chk = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_order_status`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_no: no, p_phone_last: pl }),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!chk || !chk.found) return json({ ok: false, error: "not_found" }, 404);
  const st = String(chk.status || "");
  if (st !== "done" && st !== "delivered") return json({ ok: false, error: "not_delivered" }, 400);

  const ins = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/save_rating`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_no: no, p_stars: stars, p_comment: comment }),
  }).catch(() => null);
  if (!ins || !ins.ok) return json({ ok: false, error: "save_failed" }, 502);
  return json({ ok: true });
}

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

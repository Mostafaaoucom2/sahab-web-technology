// POST /api/resend-confirm — يبعت لينك تأكيد الإيميل للمستخدم المسجّل (بهويته هو).
// المفاتيح بتفضل على السيرفر؛ المتصفح بيبعت توكن الجلسة بس.
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S{20,}$/.test(auth)) return json({ ok: false, error: "unauth" }, 401);
  const u = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: auth },
  });
  if (!u.ok) return json({ ok: false, error: "unauth" }, 401);
  const me: any = await u.json().catch(() => null);
  const email = me?.email;
  if (!email) return json({ ok: false, error: "no_email" }, 400);
  if (me.email_confirmed_at) return json({ ok: true, already: true }, 200);
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/resend`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "signup", email }),
  });
  return json({ ok: r.ok }, r.ok ? 200 : 502);
}

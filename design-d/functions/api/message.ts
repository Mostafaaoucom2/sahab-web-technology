import { notifyOwner, messageEmail } from "./_notify.ts";

// POST /api/message — العميل يبعت رسالة للفريق على طلبه (بعد التحقق برقم الطلب + آخر ٤ أرقام).
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; RESEND_API_KEY?: string; NOTIFY_TO?: string; NOTIFY_FROM?: string };
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: "bad_origin" }, 403);
  let b: { no?: string; phone_last?: string; body?: string } = {};
  try { b = await request.json(); } catch { return json({ ok: false, error: "bad_input" }, 400); }
  const no = String(b.no || "").trim().slice(0, 40);
  const pl = String(b.phone_last || "").trim();
  const text = String(b.body || "").trim().slice(0, 2000);
  if (!no || !/^[0-9]{4}$/.test(pl) || !text) return json({ ok: false, error: "bad_input" }, 400);

  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_send_message`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_no: no, p_phone_last: pl, p_body: text }),
  });
  if (!r.ok) return json({ ok: false, error: "rpc" }, 502);
  const d = await r.json().catch(() => null);
  if (!d || !d.ok) return json(d || { ok: false, error: "rpc" }, d && d.error === "rate_limited" ? 429 : 400);
  // إشعار للمالك — fail-soft، الرسالة اتسجلت خلاص
  try {
    const mail = messageEmail({ orderNo: d.order_no || no, body: text, from: "العميل" });
    await notifyOwner(env as never, mail.subject, mail.html);
  } catch { /* fail-soft */ }
  return json({ ok: true, at: d.at }, 200);
}

import { AGREEMENT_VERSION, agreementText, agreementHash } from "./_agreement.ts";

// /api/sign — توقيع اتفاقية التنفيذ على طلب معيّن.
// GET  ?no=&phone_last= : هل الطلب متوقّع؟ وباسم مين وامتى.
// POST {no, phone_last, name, accept} : يسجّل التوقيع (الاسم، الوقت، IP، نسخة الاتفاقية ونصها).
// التحقق من ملكية الطلب: رقم الطلب + آخر ٤ أرقام من الموبايل، زي صفحة التتبّع بالظبط.
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function rpc(env: Env, fn: string, body: unknown) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) return null;
  return r.json().catch(() => null);
}

export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  const u = new URL(request.url);
  const no = (u.searchParams.get("no") || "").trim().slice(0, 40);
  const pl = (u.searchParams.get("phone_last") || "").trim();
  if (!no || !/^[0-9]{4}$/.test(pl)) return json({ ok: false, error: "bad_input" }, 400);
  const d = await rpc(env, "api_order_signature", { p_no: no, p_phone_last: pl });
  if (!d) return json({ ok: false, error: "rpc" }, 502);
  // النسخة اللي بتتعرض هي اللي اتوقّعت فعلًا (متخزنة مع التوقيع)، والنسخة الحالية بترجع كمرجع بس
  const out: Record<string, unknown> = { ...d, current_version: AGREEMENT_VERSION };
  if (!d.signed) out.version = AGREEMENT_VERSION;
  return json(out, 200);
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: "bad_origin" }, 403);
  let b: { no?: string; phone_last?: string; name?: string; accept?: boolean } = {};
  try { b = await request.json(); } catch { return json({ ok: false, error: "bad_input" }, 400); }
  const no = String(b.no || "").trim().slice(0, 40);
  const pl = String(b.phone_last || "").trim();
  const name = String(b.name || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (!no || !/^[0-9]{4}$/.test(pl)) return json({ ok: false, error: "bad_input" }, 400);
  if (name.length < 3) return json({ ok: false, error: "bad_name" }, 400);
  if (b.accept !== true) return json({ ok: false, error: "not_accepted" }, 400);

  const ip = request.headers.get("CF-Connecting-IP") || "?";
  const ua = (request.headers.get("User-Agent") || "").slice(0, 300);
  const d = await rpc(env, "api_sign_order", {
    p_no: no,
    p_phone_last: pl,
    p_name: name,
    p_ip: ip,
    p_ua: ua,
    p_version: AGREEMENT_VERSION,
    p_hash: await agreementHash(),
    p_text: agreementText(),
  });
  if (!d) return json({ ok: false, error: "rpc" }, 502);
  return json(d, d.ok ? 200 : 400);
}

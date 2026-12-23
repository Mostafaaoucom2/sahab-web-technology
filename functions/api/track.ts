// تسجيل زيارة من المتصفح: بيقرا UTM من عنوان الصفحة ويسجّله في page_views.
// (الحافة كانت بتسجّل الزيارة بس من غير UTM، فاتنقل التسجيل هنا.)
type Env = { SUPABASE_URL: string; SUPABASE_SERVICE_KEY?: string; IP_SALT?: string };

const enc = new TextEncoder();
const sha = async (s: string) => {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const BOT = /bot|crawler|spider|slurp|headless|python-requests|curl|wget|facebookexternalhit|preview/i;
const cut = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export const onRequestPost: PagesFunction<Env> = async (ctx) => {
  const { request, env } = ctx;
  const cors = { "content-type": "application/json", "cache-control": "no-store" };
  const deny = (code = 403) => new Response('{"ok":false}', { status: code, headers: cors });
  const origin = request.headers.get("origin");
  const host = new URL(request.url).host;
  if (!origin || origin !== `https://${host}`) return deny();
  const ua = request.headers.get("user-agent") || "";
  if (!ua || ua.length < 12 || BOT.test(ua)) return deny();
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 600) return deny(413);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return deny(500);
  let b: any = {};
  try { b = await request.json(); } catch { return deny(400); }

  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const visitor = await sha(`${ip}|${ua}|${env.IP_SALT || "sahab"}|${day}`);

  let refHost: string | null = null;
  const ref = cut(b.ref, 300);
  if (ref) { try { const h = new URL(ref).hostname.replace(/^www\./, ""); if (h && h !== new URL(request.url).hostname) refHost = h; } catch { /* مرجع غلط */ } }

  const row = [{
    path: (cut(b.path, 120) || "/").slice(0, 120),
    ref_host: refHost,
    visitor_hash: visitor.slice(0, 32),
    is_bot: BOT.test(ua),
    utm_source: cut(b.utm_source, 60) || null,
    utm_medium: cut(b.utm_medium, 60) || null,
    utm_campaign: cut(b.utm_campaign, 80) || null,
  }];

  const p = fetch(`${env.SUPABASE_URL}/rest/v1/page_views`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
  }).then((r) => r.text()).then((t) => t).catch(() => "");
  if (typeof ctx.waitUntil === "function") ctx.waitUntil(p);
  return new Response('{"ok":true}', { status: 200, headers: cors });
};

export const onRequestOptions: PagesFunction<Env> = async () =>
  new Response(null, { status: 204, headers: { "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST,OPTIONS" } });

// عدّاد زيارات على السيرفر: بدون كوكيز، وبدون أي سكربت تتبع.
// كل زيارة HTML تتسجّل: المسار + نطاق المرجع + هاش يومي (IP + المتصفح + الملح) + تصنيف بوت.
// زيارات الأدمن (اللي معاها كوكي جلسة) مبتتحسبش خالص.

type Env = { SUPABASE_URL: string; SUPABASE_SERVICE_KEY?: string; IP_SALT?: string };

const enc = new TextEncoder();
const sha = async (s: string) => {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

const BOT = /bot|crawler|spider|slurp|headless|python-requests|curl|wget|facebookexternalhit|preview/i;
const SKIP = /^\/(api|db|assets)\//;

export const onRequest: PagesFunction<Env> = async (ctx) => {
  const { request, env, next } = ctx;
  const url = new URL(request.url);

  // بنكمّل الطلب الأول؛ التسجيل بعدين في الخلفية عشان ميتأثرش سرعة الصفحة
  const res = await next();

  try {
    if (request.method !== "GET") return res;
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return res;
    if (SKIP.test(url.pathname)) return res;
    if (url.pathname.startsWith("/admin")) return res;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return res;
    if (request.headers.get("cookie")?.includes("__Host-sah_admin")) return res; // زيارات الأدمن مستثناة

    const ua = request.headers.get("user-agent") || "";
    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const day = new Date().toISOString().slice(0, 10);
    const salt = env.IP_SALT || "sahab";
    const visitor = await sha(`${ip}|${ua}|${salt}|${day}`);

    let refHost: string | null = null;
    const ref = request.headers.get("referer");
    if (ref) {
      try {
        const h = new URL(ref).hostname.replace(/^www\./, "");
        if (h && h !== url.hostname) refHost = h;
      } catch { /* مرجع غلط */ }
    }

    const body = JSON.stringify([{
      path: url.pathname.slice(0, 120),
      ref_host: refHost,
      visitor_hash: visitor.slice(0, 32),
      is_bot: BOT.test(ua),
    }]);

    const p = fetch(`${env.SUPABASE_URL}/rest/v1/page_views`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body,
    }).catch(() => {});
    if (typeof ctx.waitUntil === "function") ctx.waitUntil(p);
  } catch { /* العدّاد مايوقفش الموقع أبدًا */ }

  return res;
};

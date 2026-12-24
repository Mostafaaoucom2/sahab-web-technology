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


// ===== SEO من القاعدة في رد السيرفر (مش JS) =====
const SEO_MAP: Record<string, string> = { "/": "home", "/services": "services", "/pricing": "pricing", "/order": "order" };
let seoCache: { at: number; data: Record<string, string> } | null = null;

async function contentMap(env: Env): Promise<Record<string, string>> {
  if (seoCache && Date.now() - seoCache.at < 60_000) return seoCache.data;
  let data: Record<string, string> = {};
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/public_content`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_KEY || "",
        Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY || ""}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    const j = await r.json();
    if (j && typeof j === "object") data = j as Record<string, string>;
  } catch { /* المحتوى مايوقفش الموقع */ }
  seoCache = { at: Date.now(), data };
  return data;
}

const escAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function withSeo(res: Response, env: Env, pathname: string): Promise<Response> {
  const key = SEO_MAP[pathname.replace(/\/$/, "") || "/"];
  if (!key) return res;
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("text/html")) return res;
  const c = await contentMap(env);
  const title = c[`seo_${key}_title`];
  const desc = c[`seo_${key}_desc`];
  if (!title && !desc) return res;
  let html = await res.text();
  if (title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(title)}</title>`);
    html = html.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escAttr(title)}">`);
    html = html.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${escAttr(title)}">`);
  }
  if (desc) {
    html = html.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escAttr(desc)}">`);
    html = html.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escAttr(desc)}">`);
    html = html.replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${escAttr(desc)}">`);
  }
  const h = new Headers(res.headers);
  h.delete("content-length");
  h.set("cache-control", "no-store");
  return new Response(html, { status: res.status, headers: h });
}

export const onRequest: PagesFunction<Env> = async (ctx) => {
  const { request, env, next } = ctx;
  const url = new URL(request.url);

  // بيئة المعاينة (أي *.pages.dev غير الدومين الأساسي) للقراءة فقط — ممنوع تكتب في قاعدة الإنتاج
  const host = url.hostname.toLowerCase();
  const PROD_HOSTS = ["sahab-design-d.pages.dev"];
  const isProdHost = PROD_HOSTS.includes(host);
  const isPreviewHost = !isProdHost;
  if (isPreviewHost && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return new Response(JSON.stringify({ ok: false, error: "preview_read_only" }), {
      status: 403,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }

  // security.txt — الملفات اللي بتبدأ بنقطة مش بتترفع على Pages، فبنخدمه من هنا
  if (url.pathname === "/.well-known/security.txt") {
    const body = [
      "Contact: https://wa.me/201101329027",
      "Contact: mailto:mustafaamer686@gmail.com",
      "Expires: 2027-12-31T23:59:00.000Z",
      "Preferred-Languages: ar, en",
      "Canonical: " + url.origin + "/.well-known/security.txt",
      "Policy: " + url.origin + "/security",
      "",
    ].join("\n");
    return new Response(body, { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }

  // بنكمّل الطلب الأول؛ التسجيل بعدين في الخلفية عشان ميتأثرش سرعة الصفحة
  let res = await next();
  try { res = await withSeo(res, env, url.pathname); } catch { /* SEO مايوقفش الموقع */ }

  try {
    if (request.method === "GET" && !/^\/(api|assets|db)\//.test(url.pathname)) {
      const p = url.pathname.replace(/\/$/, "") || "/";
      // صفحة الخطأ لازم ترجع 404 حتى لو اتطلبت بالمسار بتاعها
      if (p === "/404" || p === "/404.html") {
        const body = await res.text();
        return new Response(body, { status: 404, headers: new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }) });
      }
      const known = new Set(["/","/services","/pricing","/portfolio","/contact","/order","/status","/admin","/agreement","/sign-pdf","/en","/en/services","/en/pricing","/en/portfolio","/en/contact","/en/order","/en/status","/en/login","/en/signup","/en/reset","/en/account","/en/agreement","/robots.txt","/sitemap.xml","/404.html","/terms","/privacy","/refund","/about","/sla","/addons-proposal","/thank-you","/demos","/demos/landing","/demos/site","/demos/store","/security","/help","/.well-known/security.txt"]);
      const isFile = /\.[a-z0-9]{2,5}$/i.test(p);
      const isServicePage = /^\/(en\/)?services\/[a-z0-9-]+$/.test(p);
      const isCaseStudy = /^\/portfolio\/[a-z0-9-]+$/.test(p);
      if (!known.has(p) && !isFile && !isServicePage && !isCaseStudy && res.status === 404) {
        const page = await fetch(new URL("/404.html", request.url).toString());
        const body = page.ok ? await page.text() : "404";
        return new Response(body, { status: 404, headers: new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }) });
      }
    }
  } catch { }

  // HTML ميتخزنش على الحافة: أي تعديل يظهر فورًا بدل ما نسخة قديمة تفضل تتبعت
  try {
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("text/html")) {
      const h2 = new Headers(res.headers);
      h2.set("cache-control", "no-store, no-cache, must-revalidate");
      h2.set("CDN-Cache-Control", "no-store");
      res = new Response(res.body, { status: res.status, statusText: res.statusText, headers: h2 });
    }
  } catch { /* لو فشل، منكمل */ }

  // هيدرز أمان على كل رد
  try {
    const h = new Headers(res.headers);
    h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    h.set("X-Frame-Options", "SAMEORIGIN");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "strict-origin-when-cross-origin");
    h.set("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()");
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    h.set("X-Permitted-Cross-Domain-Policies", "none");
    if (isPreviewHost) h.set("X-Robots-Tag", "noindex, nofollow");
    h.set("Content-Security-Policy-Report-Only",
      "default-src 'self'; " +
      "img-src 'self' data:; " +
      "style-src 'self' 'unsafe-inline'; " +
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; " +
      "frame-src https://challenges.cloudflare.com; " +
      "connect-src 'self' https://*.supabase.co; " +
      "font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    res = new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch { /* الهيدرز مايوقفوش الموقع */ }

  return res;
};

// POST /api/order — إنشاء طلب. التصميم في db/ORDER-ENDPOINT-DESIGN.md.
// المتصفح مايشوفش أي مفتاح قاعدة، والسعر النهائي بيتحسب في السيرفر.
import { json, sameOrigin, sha256, rpc } from "./admin/_lib";
import { notifyOwner, orderEmail } from "./_notify";

export type OrderEnv = {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  ORDER_RPC_SECRET: string;
  TURNSTILE_SECRET: string;
  IP_SALT: string;
  ORDER_IP_LIMIT?: string;
  RESEND_API_KEY?: string;
  NOTIFY_TO?: string;
  NOTIFY_FROM?: string;
};

const GENERIC = { error: "request_rejected" }; // نفس الرد لكل رفض: مفيش تفاصيل بتساعد المهاجم
const MAX = { details: 4000, name: 120, email: 160, phone: 40, deadline: 200, slug: 80 };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const phoneOk = (p: string) => /^0?1[0-9]{9}$/.test(p.replace(/\s/g, ""));

async function turnstileOk(env: OrderEnv, token: string, ip: string) {
  if (!env.TURNSTILE_SECRET) return false; // مفيش سر = مفيش تحقق = رفض
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip });
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  if (!r.ok) return false;
  const j = (await r.json()) as { success?: boolean };
  return j.success === true;
}

export async function onRequestPost(ctx: { request: Request; env: OrderEnv }) {
  const { request, env } = ctx;

  // ١) الأصل قبل أي قراءة
  if (!sameOrigin(request)) return json(GENERIC, 403);

  const ip = request.headers.get("CF-Connecting-IP") || "0.0.0.0";
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json(GENERIC, 400);
  }

  // ٢) Turnstile في السيرفر
  if (!(await turnstileOk(env, str(body.turnstile_token), ip))) return json(GENERIC, 403);

  // ٣) حد على الـIP (الـIP الخام مايتخزنش)
  const ipHash = await sha256(ip + env.IP_SALT);
  let ipAllowed = false;
  try {
    const ipLimit = Number(env.ORDER_IP_LIMIT || 5) || 5;
    ipAllowed = (await rpc(env as never, "rl_hit", { p_bucket: `ip:${ipHash}`, p_limit: ipLimit, p_window_secs: 3600 }, { keyed: false })) === true;
  } catch {
    return json(GENERIC, 503);
  }
  if (!ipAllowed) return json(GENERIC, 429);

  // ٤) تحقق الشكل قبل أي كتابة
  const service_slug = str(body.service_slug);
  const details = str(body.details);
  const phone = str(body.phone);
  if (!service_slug || service_slug.length > MAX.slug) return json(GENERIC, 400);
  if (!details || details.length > MAX.details) return json(GENERIC, 400);
  if (!phoneOk(phone)) return json(GENERIC, 400);
  const addons = Array.isArray(body.addons)
    ? body.addons
        .map((a) => (typeof a === "string" ? a : str((a as Record<string, unknown>)?.id)))
        .filter((id) => id && id.length <= 60)
    : [];

  // ٤.٤) موافقة الشروط: لازم تيجي من الفورم، والقيمة بتتخزن مع الطلب
  if (body.terms_accepted !== true) return json(GENERIC, 400);
  const termsVersion = str(body.terms_version).slice(0, 20) || "unknown";
  const termsAt = str(body.terms_accepted_at).slice(0, 40) || new Date().toISOString();
  const detailsWithConsent =
    details + `\n\n[موافقة الشروط ${termsVersion} — ${termsAt}]`;

  // ٤.٥) عميل محظور؟ (customer_meta.blocked) — fail-soft: لو الفحص وقع، الطلب بيكمّل
  const emailIn = str(body.email).slice(0, MAX.email);
  if (emailIn || phone) {
    try {
      const blocked = await rpc(env as never, "customer_is_blocked", { p_email: emailIn, p_phone: phone }, { keyed: false });
      if (blocked === true) return json({ error: "blocked_customer" }, 403);
    } catch { /* متجاهل عمدًا */ }
  }

  // ٥) النداء للقاعدة بدالة داخلية بتتحقق من سر. السعر بيتحسب هناك.
  // ملاحظة: العميل مبيبعتش أي إجمالي، وأي رقم بيجي في الجسم بيتجاهل تمامًا.
  try {
    const out = (await rpc(env as never, "api_order_create_secure", {
      p_secret: env.ORDER_RPC_SECRET, // السر الداخلي: الدالة بترفض أي نداء من غيره
      p_service_slug: service_slug,
      p_details: detailsWithConsent,
      p_phone: phone,
      p_name: str(body.name).slice(0, MAX.name),
      p_email: str(body.email).slice(0, MAX.email),
      p_deadline: str(body.deadline).slice(0, MAX.deadline),
      p_addons: addons,
      p_urgent: body.urgent === true,
    }, { keyed: false })) as { token?: string; id?: string; estimate_total?: number };
    if (!out || !out.token) return json(GENERIC, 502);

    // إشعار المالك — fail-soft: نتيجته مش بتغيّر رد الطلب أبدًا
    try {
      const mail = orderEmail({
        id: out.id, // التوكن الخام مبيتبعتش في إيميل — اللينك بيفتح اللوحة بالمعرّف
        service: service_slug,
        name: str(body.name),
        phone,
        total: out.estimate_total ?? null,
      });
      await notifyOwner(env, mail.subject, mail.html);
    } catch { /* متجاهل عمدًا */ }

    // التوكن الخام بيرجع للعميل هنا مرة واحدة بس؛ القاعدة مخزنة sha256 بتاعه ومش بترجّعه تاني
    return json({ token: out.token, id: out.id ?? null, estimate_total: out.estimate_total ?? null }, 200);
  } catch {
    return json(GENERIC, 502);
  }
}


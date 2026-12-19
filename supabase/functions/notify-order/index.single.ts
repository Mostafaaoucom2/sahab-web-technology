/* دالة إشعارات سحاب (Supabase Edge Function).
   بتستقبل نداء من قاعدة البيانات (webhook) أو نداء يدوي، وبتبعت إيميل لمصطفى.

   المتغيرات المطلوبة (Supabase → Edge Functions → Secrets):
     EMAIL_PROVIDER = resend | brevo      (افتراضي resend)
     RESEND_API_KEY أو BREVO_API_KEY
     EMAIL_FROM     = "سحاب <orders@yourdomain>"  (لازم دومين موثّق عند المزود)
     ORDER_EMAIL    = mustafaamer686@gmail.com     (افتراضي كده)
   المفاتيح التلقائية: SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY (موجودين في Supabase).

   ⚠️ مفيش إيميل بيتبعت من هنا غير لما المفاتيح تتحدد.
*/
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";


const TO = Deno.env.get("ORDER_EMAIL") || "mustafaamer686@gmail.com";
const FROM = Deno.env.get("EMAIL_FROM") || "";
const PROVIDER = (Deno.env.get("EMAIL_PROVIDER") || "resend").toLowerCase();
const SITE = Deno.env.get("SITE_URL") || "https://sahab-web-technology.pages.dev";


/* ---------- القوالب ---------- */
/* قوالب إيميلات سحاب — HTML بسيط بيتفتح في كل برامج البريد.
   بيتستخدم من دالة الإشعارات (Deno) ومن معاينة محلية (node). */


const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const money = (n) => Number(n || 0).toLocaleString("en-US");

function shell(title, inner) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#0B1829;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0B1829;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#101F33;border:1px solid #22344d;border-radius:18px;font-family:'Tajawal','Segoe UI',Tahoma,sans-serif;color:#EAF0F8;">
  <tr><td style="padding:20px 22px 8px;">
    <div style="font-size:18px;font-weight:800;color:#ffffff;">سحاب ويب تكنولوجي</div>
    <div style="font-size:11px;letter-spacing:.8px;color:#8FA0B8;">SAHAB WEB TECHNOLOGY</div>
  </td></tr>
  <tr><td style="padding:8px 22px 20px;">${inner}</td></tr>
  <tr><td style="padding:14px 22px 22px;border-top:1px solid #22344d;font-size:11.5px;color:#8FA0B8;">
    الرسالة دي بتوصل من موقع سحاب. لو مش متوقعها، تجاهلها.
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function kv(label, value) {
  return `<tr>
    <td style="padding:7px 0;border-bottom:1px solid #1c2c42;color:#9FB0C6;font-size:13px;width:38%;">${esc(label)}</td>
    <td style="padding:7px 0;border-bottom:1px solid #1c2c42;color:#ffffff;font-size:13.5px;font-weight:700;">${value}</td>
  </tr>`;
}

function orderNo(id) {
  return "SAH-" + String(id || "").slice(0, 6).toUpperCase();
}

function orderEmail(o, opts = {}) {
  const adds = Array.isArray(o.addons) && o.addons.length
    ? o.addons.map((a) => `${esc(a.ar)} (+${money(a.price)})`).join("، ")
    : "—";
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">طلب جديد ${esc(orderNo(o.id))}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${kv("الاسم", esc(o.customer_name || "—"))}
      ${kv("الموبايل", `<span dir="ltr">${esc(o.phone || "—")}</span>`)}
      ${kv("الإيميل", `<span dir="ltr">${esc(o.customer_email || "—")}</span>`)}
      ${kv("الخدمة", esc(o.service_name || "—"))}
      ${kv("الطلب", esc(o.details || "—"))}
      ${kv("الإضافات", adds)}
      ${kv("الإجمالي", money(o.total_price) + " جنيه")}
      ${kv("التسليم", esc(o.deadline || "—"))}
    </table>
    ${opts.pdfUrl ? `<p style="margin:16px 0 0;"><a href="${esc(opts.pdfUrl)}" style="display:inline-block;background:#EE6A4C;color:#fff;text-decoration:none;font-weight:700;font-size:13.5px;padding:11px 16px;border-radius:12px;">الورقة الموقّعة (PDF)</a></p>` : ""}
    ${opts.statusUrl ? `<p style="margin:14px 0 0;font-size:12.5px;color:#9FB0C6;">صفحة الطلب: <a href="${esc(opts.statusUrl)}" style="color:#F5A38E;">${esc(opts.statusUrl)}</a></p>` : ""}
  `;
  return { subject: `طلب جديد ${orderNo(o.id)} — ${o.customer_name || o.phone || ""}`, html: shell("طلب جديد", inner) };
}

function messageEmail(o, msg, opts = {}) {
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">رسالة جديدة من العميل</div>
    <div style="background:#16273d;border:1px solid #22344d;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.8;color:#EAF0F8;">${esc(msg.body)}</div>
    <p style="margin:14px 0 0;font-size:13px;color:#9FB0C6;">من ${esc(o.customer_name || "عميل")} · طلب ${esc(orderNo(o.id))}</p>
    ${opts.statusUrl ? `<p style="margin:12px 0 0;"><a href="${esc(opts.statusUrl)}" style="display:inline-block;background:#EE6A4C;color:#fff;text-decoration:none;font-weight:700;font-size:13.5px;padding:11px 16px;border-radius:12px;">افتح الطلب ورد من هنا</a></p>` : ""}
  `;
  return { subject: `رسالة جديدة — ${orderNo(o.id)}`, html: shell("رسالة جديدة", inner) };
}

function paidEmail(o) {
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">تم تأكيد الدفع ${esc(orderNo(o.id))}</div>
    <p style="margin:0 0 12px;font-size:13.5px;line-height:1.8;color:#EAF0F8;">
      الفلوس وصلت والطلب مؤكد. الطلب دلوقتي في مرحلة التنفيذ.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${kv("الإجمالي", money(o.total_price) + " جنيه")}
      ${kv("الخدمة", esc(o.service_name || "—"))}
    </table>
  `;
  return { subject: `تم تأكيد الدفع — ${orderNo(o.id)}`, html: shell("تم تأكيد الدفع", inner) };
}

/* رسالة للعميل نفسه بعد ما يحوّل (تأكيد استلام الإيصال) */
function receiptEmail(o) {
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">وصلنا إيصال التحويل</div>
    <p style="margin:0;font-size:13.5px;line-height:1.8;color:#EAF0F8;">
      استلمنا إيصال التحويل لطلب ${esc(orderNo(o.id))}. سحاب بيراجع التحويل بنفسه، وأول ما يتأكد هيوصلك تأكيد.
    </p>
  `;
  return { subject: `وصلنا إيصالك — ${orderNo(o.id)}`, html: shell("وصلنا إيصالك", inner) };
}

/* ---------- الدالة ---------- */
const svcKey = (() => {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  try {
    const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const vals = Object.values(j) as string[];
    return vals.length ? vals[0] : "";
  } catch { return ""; }
})();
const admin = createClient(Deno.env.get("SUPABASE_URL")!, svcKey, { auth: { persistSession: false } });

async function send(to: string, subject: string, html: string) {
  if (PROVIDER === "brevo") {
    const key = Deno.env.get("BREVO_API_KEY");
    if (!key) return { ok: false, error: "missing BREVO_API_KEY" };
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        sender: parseFrom(FROM),
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    return { ok: r.ok, error: r.ok ? null : await r.text() };
  }
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return { ok: false, error: "missing RESEND_API_KEY" };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM || "Sahab <onboarding@resend.dev>", to: [to], subject, html }),
  });
  return { ok: r.ok, error: r.ok ? null : await r.text() };
}

function parseFrom(v: string) {
  const m = /^\s*(.*?)\s*<(.+)>\s*$/.exec(v || "");
  if (m) return { name: m[1] || "Sahab", email: m[2] };
  return { name: "Sahab", email: v || "no-reply@example.com" };
}

async function pdfLink(o: any) {
  if (!o?.pdf_path) return null;
  const { data } = await admin.storage.from("signed").createSignedUrl(o.pdf_path, 60 * 60 * 24 * 30);
  return data?.signedUrl || null;
}

Deno.serve(async (req) => {
  try {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  let body: any = {};
  try { body = await req.json(); } catch { /* body فاضي */ }

  if (body.dry) return json({ ok: true, dry: true, keyLen: svcKey.length });
  const type = body.type || "order";
  const orderId = body.order_id || body.record?.id;
  if (!orderId) return json({ ok: false, error: "order_id required" }, 400);

  const { data: o, error } = await admin.from("orders_v2").select("*").eq("id", orderId).single();
  if (error || !o) return json({ ok: false, error: "order not found", detail: error && error.message, keyLen: svcKey.length, envKeys: Object.fromEntries(Object.entries(Deno.env.toObject()).filter(([k])=>/KEY|SECRET/.test(k)).map(([k,v])=>[k,String(v).length])) }, 404);

  const statusUrl = `${SITE}/status-v2.html?t=${o.token}`;
  let mail: { subject: string; html: string };
  let to = TO;

  if (type === "message") {
    const msg = body.message || body.record || {};
    mail = messageEmail(o, { body: msg.body || "" }, { statusUrl });
  } else if (type === "paid") {
    mail = paidEmail(o);
    if (o.customer_email) to = o.customer_email; // العميل هو اللي ياخد التأكيد
  } else if (type === "receipt") {
    mail = receiptEmail(o);
    if (o.customer_email) to = o.customer_email;
  } else {
    mail = orderEmail(o, { pdfUrl: await pdfLink(o), statusUrl });
  }

  const res = await send(to, mail.subject, mail.html);
  await admin.from("order_notifications").insert({
    order_id: o.id, kind: type, to_email: to, subject: mail.subject,
    status: res.ok ? "sent" : "failed", error: res.error,
  });
  return json({ ok: res.ok, to, error: res.error });
  } catch (e) {
    return json({ ok: false, error: String(e && (e.stack || e.message || e)) }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
}

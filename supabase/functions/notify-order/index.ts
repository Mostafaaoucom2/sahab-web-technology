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
import { orderEmail, messageEmail, paidEmail, receiptEmail, ORDER_EMAIL } from "./template.mjs";

const TO = Deno.env.get("ORDER_EMAIL") || ORDER_EMAIL;
const FROM = Deno.env.get("EMAIL_FROM") || "";
const PROVIDER = (Deno.env.get("EMAIL_PROVIDER") || "resend").toLowerCase();
const SITE = Deno.env.get("SITE_URL") || "https://sahab-web-technology.pages.dev";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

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
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  let body: any = {};
  try { body = await req.json(); } catch { /* body فاضي */ }

  const type = body.type || "order";
  const orderId = body.order_id || body.record?.id;
  if (!orderId) return json({ ok: false, error: "order_id required" }, 400);

  const { data: o, error } = await admin.from("orders_v2").select("*").eq("id", orderId).single();
  if (error || !o) return json({ ok: false, error: "order not found" }, 404);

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
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
}

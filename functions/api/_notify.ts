// إشعارات إيميل للمالك — Resend. كل حاجة هنا **fail-soft**: لو الإيميل وقع، الطلب مايتأثرش.
export type NotifyEnv = {
  RESEND_API_KEY?: string;
  NOTIFY_TO?: string;
  NOTIFY_FROM?: string;
};

const DEFAULT_TO = "mustafaamer686+admin@gmail.com";
const DEFAULT_FROM = "Sahab <onboarding@resend.dev>";

export async function notifyOwner(env: NotifyEnv, subject: string, html: string): Promise<boolean> {
  const key = env.RESEND_API_KEY || "";
  if (!key) return false;                      // مفيش مفتاح = مفيش إرسال، ومن غير أي خطأ
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.NOTIFY_FROM || DEFAULT_FROM,
        to: [env.NOTIFY_TO || DEFAULT_TO],
        subject,
        html,
      }),
    });
    return r.ok;
  } catch {
    return false;                              // شبكة وقعت؟ الطلب بيكمل عادي
  }
}

const esc = (s: unknown) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function orderEmail(o: { id?: string; service?: string; name?: string; phone?: string; total?: number | null }) {
  const subject = `طلب جديد — ${o.service || "خدمة"}`;
  const html = `
  <div dir="rtl" style="font-family:system-ui,sans-serif;line-height:1.8">
    <h2 style="margin:0 0 8px">طلب جديد</h2>
    <p style="margin:0 0 4px"><b>الخدمة:</b> ${esc(o.service)}</p>
    <p style="margin:0 0 4px"><b>العميل:</b> ${esc(o.name || "بدون اسم")}</p>
    <p style="margin:0 0 4px"><b>الموبايل:</b> <span dir="ltr">${esc(o.phone)}</span></p>
    <p style="margin:0 0 4px"><b>التقدير:</b> ${esc(o.total ?? "—")} جنيه</p>
    <p style="margin:0"><b>الطلب في لوحة الأدمن:</b> <a href="https://sahab-web-technology.pages.dev/admin-v2?order=${esc(o.id)}">افتح الطلب</a></p>
  </div>`;
  return { subject, html };
}

export function messageEmail(o: { orderNo?: string; body?: string; from?: string }) {
  return {
    subject: `رسالة جديدة على الطلب ${o.orderNo || ""}`.trim(),
    html: `<div dir="rtl" style="font-family:system-ui,sans-serif;line-height:1.8">
      <h2 style="margin:0 0 8px">رسالة من ${esc(o.from || "العميل")}</h2>
      <p style="white-space:pre-wrap;margin:0">${esc(o.body)}</p></div>`,
  };
}

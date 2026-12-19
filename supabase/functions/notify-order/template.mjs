/* قوالب إيميلات سحاب — HTML بسيط بيتفتح في كل برامج البريد.
   بيتستخدم من دالة الإشعارات (Deno) ومن معاينة محلية (node). */

export const ORDER_EMAIL = "mustafaamer686@gmail.com";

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

export function orderNo(id) {
  return "SAH-" + String(id || "").slice(0, 6).toUpperCase();
}

export function orderEmail(o, opts = {}) {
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

export function messageEmail(o, msg, opts = {}) {
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">رسالة جديدة من العميل</div>
    <div style="background:#16273d;border:1px solid #22344d;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.8;color:#EAF0F8;">${esc(msg.body)}</div>
    <p style="margin:14px 0 0;font-size:13px;color:#9FB0C6;">من ${esc(o.customer_name || "عميل")} · طلب ${esc(orderNo(o.id))}</p>
    ${opts.statusUrl ? `<p style="margin:12px 0 0;"><a href="${esc(opts.statusUrl)}" style="display:inline-block;background:#EE6A4C;color:#fff;text-decoration:none;font-weight:700;font-size:13.5px;padding:11px 16px;border-radius:12px;">افتح الطلب ورد من هنا</a></p>` : ""}
  `;
  return { subject: `رسالة جديدة — ${orderNo(o.id)}`, html: shell("رسالة جديدة", inner) };
}

export function paidEmail(o) {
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
export function receiptEmail(o) {
  const inner = `
    <div style="font-size:16px;font-weight:800;color:#fff;margin:6px 0 12px;">وصلنا إيصال التحويل</div>
    <p style="margin:0;font-size:13.5px;line-height:1.8;color:#EAF0F8;">
      استلمنا إيصال التحويل لطلب ${esc(orderNo(o.id))}. سحاب بيراجع التحويل بنفسه، وأول ما يتأكد هيوصلك تأكيد.
    </p>
  `;
  return { subject: `وصلنا إيصالك — ${orderNo(o.id)}`, html: shell("وصلنا إيصالك", inner) };
}

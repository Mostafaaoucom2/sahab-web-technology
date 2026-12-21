// إشعارات المالك: الإرسال، الرفض الهادئ، وإن الطلب مايتأثرش لو الإيميل وقع
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/.tmp-notify");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.copyFileSync(path.join(ROOT, "functions/api/_notify.ts"), path.join(tmp, "_notify.ts"));
const { notifyOwner, orderEmail, messageEmail } = await import(path.join(tmp, "_notify.ts"));

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

let calls = [];
function stub(res = { ok: true }, throws = false) {
  calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url: String(url), headers: opts.headers, body: JSON.parse(opts.body) });
    if (throws) throw new Error("network down");
    return new Response("{}", { status: res.ok ? 200 : 500 });
  };
}

stub();
check("من غير مفتاح → مفيش إرسال أصلاً", (await notifyOwner({}, "s", "h")) === false && calls.length === 0);

stub();
const ok = await notifyOwner({ RESEND_API_KEY: "re_x" }, "طلب جديد", "<p>hi</p>");
check("بمفتاح → بينادي Resend ويرجع true", ok === true && calls.length === 1 && calls[0].url.includes("api.resend.com/emails"));
check("بيبعث للمالك الافتراضي", calls[0].body.to[0] === "mustafaamer686+admin@gmail.com");
check("التوكن في الهيدر مش في الجسم", calls[0].headers.Authorization === "Bearer re_x" && !JSON.stringify(calls[0].body).includes("re_x"));
check("الموضوع والمحتوى وصلوا", calls[0].body.subject === "طلب جديد" && calls[0].body.html === "<p>hi</p>");

stub({ ok: false });
check("Resend رفض → false مش استثناء", (await notifyOwner({ RESEND_API_KEY: "re_x" }, "s", "h")) === false);

stub({}, true);
check("شبكة وقعت → false مش استثناء", (await notifyOwner({ RESEND_API_KEY: "re_x" }, "s", "h")) === false);

// قوالب
const oe = orderEmail({ id: "ord-123", service: "متجر", name: "أحمد <x>", phone: "01000000000", total: 12000 });
check("قالب الطلب فيه الخدمة والاسم مهروب", oe.html.includes("متجر") && oe.html.includes("أحمد &lt;x&gt;") && !oe.html.includes("<x>"));
check("قالب الطلب فيه لينك لوحة الأدمن", oe.html.includes("admin-v2?order=ord-123") && !oe.html.includes("?t="));
const me = messageEmail({ orderNo: "B38714", body: "تم الشغل", from: "الأدمن" });
check("قالب الرسالة فيه رقم الطلب والنص", me.subject.includes("B38714") && me.html.includes("تم الشغل"));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

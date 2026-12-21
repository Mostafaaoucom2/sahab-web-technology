// POST /api/receipt — رفع إيصال الدفع من العميل (multipart/form-data).
// التحقق: رقم الطلب + آخر ٤ أرقام. النوع بيتحدد من أول بايتات الملف (مش من الامتداد ولا من Content-Type),
// الحد 10 ميجا، والتخزين في جدول خاص مفيش عليه أي قراءة عامة.
type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const MAX = 10 * 1024 * 1024;
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// بيرجّع الـMIME الحقيقي من البايتات، أو null لو مش مسموح
function sniff(b: Uint8Array): string | null {
  const at = (i: number) => b[i] ?? 0;
  if (b.length > 3 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "image/jpeg";
  if (b.length > 8 && at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47 &&
      at(4) === 0x0d && at(5) === 0x0a && at(6) === 0x1a && at(7) === 0x0a) return "image/png";
  if (b.length > 12 && at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46 &&
      at(8) === 0x57 && at(9) === 0x45 && at(10) === 0x42 && at(11) === 0x50) return "image/webp";
  if (b.length > 5 && at(0) === 0x25 && at(1) === 0x50 && at(2) === 0x44 && at(3) === 0x46 && at(4) === 0x2d) return "application/pdf";
  return null;
}

function toB64(bytes: Uint8Array): string {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(s);
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: "bad_origin" }, 403);
  let form: FormData;
  try { form = await request.formData(); } catch { return json({ ok: false, error: "bad_form" }, 400); }
  const no = String(form.get("no") || "").trim().slice(0, 40);
  const pl = String(form.get("phone_last") || "").trim();
  const file = form.get("file");
  if (!no || !/^[0-9]{4}$/.test(pl)) return json({ ok: false, error: "bad_input" }, 400);
  if (!(file instanceof File) || file.size === 0) return json({ ok: false, error: "no_file" }, 400);
  if (file.size > MAX) return json({ ok: false, error: "too_large" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) return json({ ok: false, error: "bad_type" }, 415);

  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/api_receipt_upload`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_no: no, p_phone_last: pl, p_mime: mime, p_b64: toB64(bytes), p_ua: (request.headers.get("User-Agent") || "").slice(0, 300) }),
  });
  if (!r.ok) return json({ ok: false, error: "rpc" }, 502);
  const d = await r.json().catch(() => null);
  if (!d) return json({ ok: false, error: "rpc" }, 502);
  const status = d.ok ? 200 : d.error === "too_large" ? 413 : d.error === "rate_limited" ? 429 : 400;
  return json(d, status);
}

import { type Env, json, sameOrigin, rpc, sha256, readToken } from "../../_lib.ts";
import { UUID } from "./_guard.ts";

// GET /api/admin/orders/:id/receipt — الإيصال كبايتات، من غير أي جلسة Supabase في المتصفح.
// القراءة بدالة محمية بـadmin_guard، والـbase64 بيتفك هنا وبيترجع كـimage مباشر.
export const onRequestGet: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  // قراءة بس: أصل + جلسة أدمن. مفيش CSRF هنا لأن الصورة بتتفتح في تاب جديد
  // ومفيش طريقة تبعث هيدر مخصص، وCSRF أصلاً بيحمي من تغييرات مش من قراءة.
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const token = await readToken(request, env);
  if (!token) return json({ ok: false }, 401);
  const sess = await rpc(env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!sess.ok) return json({ ok: false, mfa_required: sess && sess.mfa_required === true }, 401);

  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);

  const row: { mime?: string; size?: number; b64?: string } | null = await rpc(env, "admin_receipt_get", { p_id: id });
  if (row && row.__rpc_error) return json({ error: "upstream" }, 502);
  if (!row || !row.b64) return json({ error: "not_found" }, 404);

  const bytes = Uint8Array.from(atob(row.b64), (c) => c.charCodeAt(0));
  const mime = row.mime || "image/jpeg";
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": 'inline; filename="receipt"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
    },
  });
};

export const onRequest: PagesFunction<Env, "id"> = async () => json({ error: "method" }, 405);

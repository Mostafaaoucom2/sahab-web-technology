import { type Env, json } from "../../_lib.ts";
import { guard, UUID } from "./_guard.ts";

// GET /api/admin/orders/:id/receipt — الإيصال كبايتات، من غير أي جلسة Supabase في المتصفح.
// القراءة بدالة محمية بـadmin_guard، والـbase64 بيتفك هنا وبيترجع كـimage مباشر.
export const onRequestGet: PagesFunction<Env, "id"> = async ({ request, env, params }) => {
  const g = await guard(request, env);
  if (g.error) return g.error;

  const id = String(params?.id || "").trim();
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);

  let row: { mime?: string; size?: number; b64?: string } | null = null;
  try {
    const { rpc } = await import("../../_lib.ts");
    row = await rpc(env, "admin_receipt_get", { p_id: id });
  } catch {
    return json({ error: "upstream" }, 502);
  }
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

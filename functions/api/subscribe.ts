import { type Env, rpc, json, sameOrigin } from "./admin/_lib";

// POST /api/subscribe { email, source } — اشتراك في النشرة
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ ok: false, error: "bad_origin" }, 403);
  const b = (await request.json().catch(() => null)) as any;
  const email = String(b?.email || "").trim().slice(0, 160);
  if (!email) return json({ ok: false, error: "missing" }, 400);
  try {
    const out = await rpc(env, "subscribe_public", { p_email: email, p_source: String(b?.source || "footer").slice(0, 40) }, { keyed: false });
    return json(out || { ok: false }, out && out.ok ? 200 : 400);
  } catch {
    return json({ ok: false, error: "upstream" }, 502);
  }
};

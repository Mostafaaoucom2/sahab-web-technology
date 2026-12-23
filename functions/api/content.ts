import { type Env, rpc, json } from "./admin/_lib";

// GET /api/content — المحتوى العام اللي الصفحات بتقراه (نصوص، شريط إعلان، لينكات تواصل)
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const items = await rpc(env, "public_content", {}, { keyed: false });
    return new Response(JSON.stringify({ ok: true, items: items || {} }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" },
    });
  } catch {
    return json({ ok: false, items: {} }, 200);
  }
};

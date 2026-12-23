// GET /api/admin/backup — نسخة احتياطية JSON لكل بيانات اللوحة
import { type Env, sameOrigin, rpc, sha256, readToken } from "./_lib.ts";

type EnvX = Env & { SUPABASE_SERVICE_KEY?: string };

const jsonRes = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function callRpc(env: EnvX, name: string, params: any) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY || "",
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY || ""}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  }).catch(() => null);
  if (!r || !r.ok) return null;
  return r.json().catch(() => null);
}

export const onRequestGet: PagesFunction<EnvX> = async ({ request, env }) => {
  if (!env.SUPABASE_SERVICE_KEY) return jsonRes({ ok: false, error: "no_key" }, 500);
  const url = new URL(request.url);

  // مسار الـCron: مفتاح API بدل جلسة الأدمن
  if (url.searchParams.get("run") === "1") {
    const key = request.headers.get("x-backup-key") || url.searchParams.get("key") || "";
    if (!key) return jsonRes({ ok: false, error: "no_key_given" }, 401);
    const okKey = await callRpc(env, "api_key_check", { p_hash: await sha256(key) });
    if (okKey !== true) return jsonRes({ ok: false, error: "bad_key" }, 403);
    const res = await callRpc(env, "backup_capture", {});
    return jsonRes(res || { ok: false }, res ? 200 : 502);
  }

  if (!sameOrigin(request, { allowMissingOrigin: true })) return new Response("bad_origin", { status: 403 });
  const token = await readToken(request, env as Env);
  if (!token) return new Response("unauthorized", { status: 401 });
  const s = await rpc(env as Env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return new Response("unauthorized", { status: 401 });

  if (url.searchParams.get("list") === "1") {
    const list = await callRpc(env, "admin_backup_list", {});
    return jsonRes({ ok: true, backups: list || [] }, 200);
  }

  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_backup_dump`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  }).catch(() => null);
  if (!r || !r.ok) return new Response("backup_failed", { status: 502 });
  const out = await r.json().catch(() => null);
  if (!out) return new Response("backup_failed", { status: 502 });
  const body = JSON.stringify(out);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="sahab-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
};

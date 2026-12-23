// الشغل الداخلي: مهام · مواعيد · ملاحظات · قوالب ردود · سجل نشاط
import { type Env, sameOrigin, rpc, sha256, readToken, json } from "./_lib.ts";

type EnvX = Env & { SUPABASE_SERVICE_KEY?: string };

async function gate(request: Request, env: EnvX) {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return { err: json({ error: "bad_origin" }, 403) };
  const token = await readToken(request, env as Env);
  if (!token) return { err: json({ ok: false }, 401) };
  const s = await rpc(env as Env, "admin_session_check_mfa", { p_token_hash: await sha256(token) });
  if (!s.ok) return { err: json({ ok: false, mfa_required: s && s.mfa_required === true }, 401) };
  const given = request.headers.get("x-csrf") || "";
  if (!given || (await sha256(given)) !== s.csrf_hash) return { err: json({ error: "bad_csrf" }, 403) };
  return { ok: true };
}

const H = (env: EnvX) => ({
  apikey: env.SUPABASE_SERVICE_KEY || "",
  Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY || ""}`,
  "Content-Type": "application/json",
});

async function logIt(env: EnvX, action: string, detail: string) {
  try {
    await fetch(`${env.SUPABASE_URL}/rest/v1/activity_log`, {
      method: "POST",
      headers: { ...H(env), Prefer: "return=minimal" },
      body: JSON.stringify([{ actor: "admin", action, detail: detail.slice(0, 300) }]),
    });
  } catch { /* السجل مايوقفش الشغل */ }
}

export const onRequestGet: PagesFunction<EnvX> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  if (!env.SUPABASE_SERVICE_KEY) return json({ error: "no_key" }, 500);
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_internal_list`, {
      method: "POST",
      headers: H(env),
      body: "{}",
    });
    if (!r.ok) return json({ error: "upstream" }, 502);
    const d = await r.json().catch(() => null);
    return json({ ok: true, items: (d && d.items) || [], log: (d && d.log) || [] }, 200);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

export const onRequestPost: PagesFunction<EnvX> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  if (!env.SUPABASE_SERVICE_KEY) return json({ error: "no_key" }, 500);
  let b: any = {};
  try { b = await request.json(); } catch { return json({ error: "bad_body" }, 400); }
  const action = String(b.action || "");
  const callRpc = async (name: string, params: any) => {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: H(env),
      body: JSON.stringify(params),
    }).catch(() => null);
    return !!(r && r.ok);
  };
  try {
    if (action === "save") {
      const it = b.item || {};
      const kind = ["task", "appointment", "note", "template"].includes(it.kind) ? it.kind : "task";
      const title = String(it.title || "").trim().slice(0, 200);
      if (!title) return json({ error: "title_required" }, 400);
      const ok = await callRpc("admin_internal_save", {
        p_id: it.id || null,
        p_kind: kind,
        p_title: title,
        p_body: String(it.body || "").slice(0, 4000) || null,
        p_due: it.due_at ? new Date(it.due_at).toISOString() : null,
        p_priority: it.priority === "high" ? "high" : null,
      });
      return ok ? json({ ok: true }, 200) : json({ error: "save_failed" }, 502);
    }
    if (action === "toggle") {
      const id = String(b.id || "");
      if (!id) return json({ error: "id_required" }, 400);
      const ok = await callRpc("admin_internal_toggle", { p_id: id, p_done: !!b.done });
      return ok ? json({ ok: true }, 200) : json({ error: "save_failed" }, 502);
    }
    if (action === "delete") {
      const id = String(b.id || "");
      if (!id) return json({ error: "id_required" }, 400);
      const ok = await callRpc("admin_internal_delete", { p_id: id });
      return ok ? json({ ok: true }, 200) : json({ error: "delete_failed" }, 502);
    }
    return json({ error: "bad_action" }, 400);
  } catch {
    return json({ error: "upstream" }, 502);
  }
};

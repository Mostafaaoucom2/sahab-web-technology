// الأمان + الإعدادات (المرحلة ٧)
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
  const hash = await sha256(token);
  const role = (await callRpc(env, "admin_role_current", { p_token_hash: hash })) as string | null;
  return { ok: true, role: role || "viewer" };
}

const H = (env: EnvX) => ({
  apikey: env.SUPABASE_SERVICE_KEY || "",
  Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY || ""}`,
  "Content-Type": "application/json",
});

async function callRpc(env: EnvX, name: string, params: any) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST", headers: H(env), body: JSON.stringify(params),
  }).catch(() => null);
  if (!r || !r.ok) return null;
  return r.json().catch(() => null);
}

export const onRequestGet: PagesFunction<EnvX> = async ({ request, env }) => {
  const g = await gate(request, env);
  if (g.err) return g.err;
  if (!env.SUPABASE_SERVICE_KEY) return json({ error: "no_key" }, 500);
  const what = new URL(request.url).searchParams.get("what") || "";
  try {
    if (what === "security") {
      const d = await callRpc(env, "admin_security_overview", {});
      return json({ ok: !!d, sessions: (d && d.sessions) || [], attempts: (d && d.attempts) || [] }, 200);
    }
    if (what === "keys") {
      const d = await callRpc(env, "admin_keys_list", {});
      return json({ ok: true, keys: d || [] }, 200);
    }
    if (what === "report") {
      const days = Math.max(1, Math.min(365, Number(new URL(request.url).searchParams.get("days") || 30)));
      const [svc, per] = await Promise.all([
        callRpc(env, "admin_report_services", { p_days: days }),
        callRpc(env, "admin_report_period", { p_days: days }),
      ]);
      return json({ ok: true, services: svc || [], period: per || {} }, 200);
    }
    if (what === "members") {
      const d = await callRpc(env, "admin_members_list", {});
      return json({ ok: true, members: d || [], role: g.role }, 200);
    }
    if (what === "settings") {
      const d = await callRpc(env, "admin_settings_get", {});
      return json({ ok: true, settings: d || {} }, 200);
    }
    return json({ error: "bad_what" }, 400);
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
  if (String(b.action) === "member_set") {
    if (g.role !== "owner" && g.role !== "admin") return json({ error: "forbidden" }, 403);
    const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
    const role = ["owner", "admin", "viewer"].includes(String(b.role)) ? String(b.role) : "viewer";
    if (!email || !email.includes("@")) return json({ error: "bad_email" }, 400);
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_member_set`, {
      method: "POST", headers: H(env), body: JSON.stringify({ p_email: email, p_role: role }),
    }).catch(() => null);
    return json({ ok: !!(r && r.ok) }, 200);
  }
  if (String(b.action) === "member_delete") {
    if (g.role !== "owner") return json({ error: "forbidden" }, 403);
    const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
    if (!email) return json({ error: "bad_email" }, 400);
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_member_delete`, {
      method: "POST", headers: H(env), body: JSON.stringify({ p_email: email }),
    }).catch(() => null);
    return json({ ok: !!(r && r.ok) }, 200);
  }
  if (String(b.action) === "key_create") {
    const name = String(b.name || "").trim().slice(0, 60);
    if (!name) return json({ error: "name_required" }, 400);
    const raw = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const key = "shk_" + raw;
    const hash = await sha256(key);
    const id = await callRpc(env, "admin_key_create", { p_name: name, p_prefix: key.slice(0, 12), p_hash: hash });
    return json({ ok: id !== null, id, key: id !== null ? key : null }, 200);
  }
  if (String(b.action) === "key_revoke") {
    const id = String(b.id || "");
    if (!id) return json({ error: "id_required" }, 400);
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_key_revoke`, {
      method: "POST", headers: H(env), body: JSON.stringify({ p_id: id }),
    }).catch(() => null);
    return json({ ok: !!(r && r.ok) }, 200);
  }
  if (String(b.action) !== "settings") return json({ error: "bad_action" }, 400);
  const key = String(b.key || "").slice(0, 60);
  if (!key) return json({ error: "key_required" }, 400);
  const value = b.value && typeof b.value === "object" ? b.value : {};
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_settings_set`, {
    method: "POST", headers: H(env), body: JSON.stringify({ p_key: key, p_value: value }),
  }).catch(() => null);
  return json({ ok: !!(r && r.ok) }, 200);
};

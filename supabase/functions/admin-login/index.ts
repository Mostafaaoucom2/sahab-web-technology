// Admin login: verifies the Supabase JWT, checks admin role, then sets an HttpOnly session cookie.
// The browser never stores the Supabase JWT for admin use.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") || "https://sahab-web-technology.pages.dev",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Credentials": "true",
};

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const sign = async (payload: string, key: string) => {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return new Response("method not allowed", { status: 405, headers: CORS });

  const { access_token } = await req.json().catch(() => ({}));
  if (!access_token) return json({ error: "no_token" }, 400);

  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${access_token}` } },
  });
  const { data: { user }, error } = await supa.auth.getUser(access_token);
  if (error || !user) return json({ error: "bad_token" }, 401);

  const { data: isAdmin } = await supa.rpc("v2_is_admin");
  if (isAdmin !== true) return json({ error: "not_admin" }, 403);

  const secret = Deno.env.get("ADMIN_COOKIE_SECRET")!;
  const exp = Math.floor(Date.now() / 1000) + 900; // 15 دقيقة
  const csrf = crypto.randomUUID();
  const payload = b64(JSON.stringify({ sub: user.id, exp, csrf }));
  const token = `${payload}.${await sign(payload, secret)}`;

  return json({ ok: true, csrf, exp }, 200, {
    "Set-Cookie": `sah_admin=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=900`,
  });
});

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", ...extra } });
}

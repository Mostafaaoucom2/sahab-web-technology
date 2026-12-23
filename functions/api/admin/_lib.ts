// مشترك بين دوال الأدمن. التوكن والسر مبيظهروش في المتصفح ولا في اللوج.
export type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; SUPABASE_SERVICE_KEY?: string; ADMIN_RPC_SECRET: string; TOKEN_ENC_KEY?: string; TURNSTILE_SECRET?: string };

const enc = new TextEncoder();
export const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
export const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)).buffer);

export type RpcErr = { fn: string; status: number; detail: string };
export const rpcError = (res: any): RpcErr | null => (res && res.__rpc_error ? res.__rpc_error : null);

export async function rpc(env: Env, fn: string, args: Record<string, unknown>, opts: { keyed?: boolean } = {}) {
  // p_key_hash بيتحط بس لدوال الأدمن اللي بتقبله — أي دالة تانية بتاخد معاملاتها زي ما هي
  const keyed = opts.keyed !== false;
  // دوال الأدمن بتحتاج مفتاح service_role (مش متاح للعميل) — anon مسحوب منها في القاعدة
  const key = keyed && env.SUPABASE_SERVICE_KEY ? env.SUPABASE_SERVICE_KEY : env.SUPABASE_ANON_KEY;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(keyed ? { p_key_hash: await sha256(env.ADMIN_RPC_SECRET), ...args } : args),
  });
  // أي فشل بيرجع JSON فيه __rpc_error بدل ما يرمي استثناء (مفيش صفحة خطأ Cloudflare للمستخدم)
  if (!r.ok) {
    let detail = "";
    try {
      const j: any = await r.json();
      detail = j?.message || j?.hint || j?.code || "";
    } catch { /* مش JSON */ }
    return { __rpc_error: { fn, status: r.status, detail: String(detail).slice(0, 160) } };
  }
  return r.json();
}

/* ---------- تشفير توكن الجلسة (AES-GCM) ----------
   الكوكي بيشيل النص المشفّر بس. القاعدة بتشوف hash التوكن الخام زي ما هو.
   لو المفتاح مش متظبط، أي عملية تشفير/فك بتفشل مقفولة (fail-closed). */
const b64u = {
  enc: (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  dec: (s: string) => {
    const t = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = t.length % 4 ? "=".repeat(4 - (t.length % 4)) : "";
    return Uint8Array.from(atob(t + pad), (c) => c.charCodeAt(0));
  },
};

async function tokenKey(env: Env): Promise<CryptoKey> {
  const raw = env.TOKEN_ENC_KEY || "";
  if (!raw) throw new Error("no_token_key");
  let bytes: Uint8Array;
  try {
    bytes = b64u.dec(raw);
  } catch {
    throw new Error("bad_token_key");
  }
  if (bytes.byteLength !== 32) throw new Error("bad_token_key");
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function sealToken(env: Env, plain: string): Promise<string> {
  const key = await tokenKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain)));
  return b64u.enc(iv) + "." + b64u.enc(ct);
}

export async function openToken(env: Env, sealed: string): Promise<string | null> {
  const parts = String(sealed || "").split(".");
  if (parts.length !== 2) return null;
  try {
    const key = await tokenKey(env);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64u.dec(parts[0]) }, key, b64u.dec(parts[1]));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

// بيقرا الكوكي ويفك تشفيرها. بيرجع null لو الكوكي مش موجودة أو مش سليمة.
export async function readToken(req: Request, env: Env): Promise<string | null> {
  const sealed = readCookie(req);
  if (!sealed) return null;
  return openToken(env, sealed);
}

/* ---------- nonce قصير العمر لتحدي الـMFA ----------
   التوكن ده بيتحول بعد الباسورد وقبل الـMFA، وعمره ٣٠ دقيقة، وموقّع بالسر الداخلي. */
export async function signNonce(env: Env, userId: string, ttlSec = 1800): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const body = `${userId}.${exp}`;
  return `${body}.${await sha256(`${body}|${env.ADMIN_RPC_SECRET}`)}`;
}

export async function verifyNonce(env: Env, nonce: string): Promise<string | null> {
  const parts = String(nonce || "").split(".");
  if (parts.length !== 3) return null;
  const [uid, expStr, mac] = parts;
  if (!/^\d+$/.test(expStr) || Number(expStr) < Math.floor(Date.now() / 1000)) return null;
  return (await sha256(`${uid}.${expStr}|${env.ADMIN_RPC_SECRET}`)) === mac ? uid : null;
}

/* ---------- إنشاء جلسة أدمن (مشترك بين الدخول العادي وبعد الـMFA) ---------- */
export async function createSession(env: Env, userId: string, ttl = 28800) {
  if (!env.TOKEN_ENC_KEY) return { error: json({ error: "config" }, 500) };
  const token = rand(32);
  const csrf = rand(16);
  await rpc(env, "admin_session_create", {
    p_token_hash: await sha256(token),
    p_csrf_hash: await sha256(csrf),
    p_user: userId,
    p_ttl: ttl,
  });
  const sealed = await sealToken(env, token);
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  h.append("Set-Cookie", cookie(sealed, ttl));
  h.append("Set-Cookie", csrfCookie(csrf, ttl));
  return { response: new Response(JSON.stringify({ ok: true, csrf }), { status: 200, headers: h }) };
}

export const cookieName = "__Host-sah_admin";
export const cookie = (value: string, maxAge: number) =>
  `${cookieName}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
// كوكي CSRF مقروء (مش HttpOnly) بنمط double-submit: الصفحة بتقراه وتبعته في x-csrf،
// والـWorker يفضل يقارنه بالـhash المخزن في الجلسة. كوكي الجلسة نفسه بيفضل HttpOnly.
export const csrfCookie = (value: string, maxAge: number) =>
  `sah_csrf=${value}; Path=/; Secure; SameSite=Strict; Max-Age=${maxAge}`;
export const readCsrfCookie = (req: Request) => {
  const c = req.headers.get("Cookie") || "";
  const m = c.match(/(?:^|;\s*)sah_csrf=([^;]+)/);
  return m ? m[1] : null;
};
export const readCookie = (req: Request) => {
  const c = req.headers.get("Cookie") || "";
  const m = c.match(new RegExp(`(?:^|;\\s*)${cookieName}=([^;]+)`));
  return m ? m[1] : null;
};
// فحص الأصل. مش دفاع كامل لوحده: الأساس هو الكوكي __Host- (Secure + Path=/ + بدون Domain)
// و SameSite=Strict. الفحص ده طبقة إضافية فوقهم، مش بديل عنهم.
// allowMissingOrigin تُستخدم في GET بس؛ أي POST لازم يبقى معاه Origin.
export const sameOrigin = (req: Request, opts: { allowMissingOrigin?: boolean } = {}) => {
  const origin = req.headers.get("Origin");
  const sfs = req.headers.get("Sec-Fetch-Site");
  const here = new URL(req.url).origin;
  if (origin) return origin === here;
  if (sfs) return sfs === "same-origin";
  return opts.allowMissingOrigin === true;
};

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

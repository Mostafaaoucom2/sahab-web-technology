// مشترك بين دوال الأدمن. التوكن والسر مبيظهروش في المتصفح ولا في اللوج.
export type Env = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; ADMIN_RPC_SECRET: string };

const enc = new TextEncoder();
export const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
export const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)).buffer);

export async function rpc(env: Env, fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_key_hash: await sha256(env.ADMIN_RPC_SECRET), ...args }),
  });
  if (!r.ok) throw new Error(`rpc ${fn} ${r.status}`);
  return r.json();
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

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
export const readCookie = (req: Request) => {
  const c = req.headers.get("Cookie") || "";
  const m = c.match(new RegExp(`(?:^|;\\s*)${cookieName}=([^;]+)`));
  return m ? m[1] : null;
};
// الطلب لازم ييجي من نفس الدومين: بنقارن Origin بالـorigin بتاع الطلب نفسه،
// وبنشترط Sec-Fetch-Site: same-origin. بنعمل ده قبل ما نقرا أي كوكي.
export const sameOrigin = (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && origin !== new URL(req.url).origin) return false;
  const sfs = req.headers.get("Sec-Fetch-Site");
  if (sfs && sfs !== "same-origin") return false;
  return true;
};

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

// تحدي بديل للتحقق الأمني لما Turnstile ميوصلش (شبكة/حجب/مانع إعلانات).
// إثبات شغل (proof-of-work) + حد محاولات على السيرفر. مفيش أي سكربت خارجي.
import { type Env, sameOrigin, sha256, json } from "./_lib.ts";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request, { allowMissingOrigin: true })) return json({ error: "bad_origin" }, 403);
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const exp = Date.now() + 120_000;
  const mac = await sha256(`${nonce}|${exp}|${env.ADMIN_RPC_SECRET}`);
  return json({ ok: true, nonce, exp, mac, difficulty: 4 }, 200, { "cache-control": "no-store" });
};

export const onRequest: PagesFunction<Env> = async () => json({ error: "method" }, 405);

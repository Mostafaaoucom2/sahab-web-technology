const CORS = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") || "https://sahab-web-technology.pages.dev",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Credentials": "true",
};
Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  // السيرفر بيمسح الكوكي فورًا؛ مفيش جلسة بتفضل في المتصفح
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...CORS, "Content-Type": "application/json", "Set-Cookie": "sah_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" },
  });
});

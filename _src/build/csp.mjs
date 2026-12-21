// Post-build pass: hash every inline script and drop 'unsafe-inline' from script-src.
// Runs after build.mjs; deploy.py pushes the result.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.env.SAHAB_ROOT || process.cwd();
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "assets" || d.name.startsWith(".") ? [] : walk(p);
  return d.name.endsWith(".html") ? [p] : [];
});

const files = walk(ROOT);
let changed = 0, totalHashes = 0;
for (const f of files) {
  let html = fs.readFileSync(f, "utf8");
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
  if (!m) continue;
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
  // مضيفو Supabase المستخدمين فعليًا في الصفحات (إنتاج أو معاينة) — بدل ما يكونوا ثابتين في الـCSP
const SB_HOSTS = (() => {
  const set = new Set();
  for (const p of walk(ROOT)) {
    const t = fs.readFileSync(p, "utf8");
    for (const m of t.matchAll(/https:\/\/([a-z0-9]+\.supabase\.co)/g)) set.add(m[1]);
  }
  return [...set];
})();
if (!SB_HOSTS.length) SB_HOSTS.push("toqxoobcldvwksmjotus.supabase.co");
console.log("csp: supabase hosts = " + SB_HOSTS.join(", "));

const hashes = [...new Set(scripts.map((s) => "'sha256-" + crypto.createHash("sha256").update(s, "utf8").digest("base64") + "'"))];
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://gc.zgo.at https://challenges.cloudflare.com " + hashes.join(" "),
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${SB_HOSTS.map(h=>"https://"+h).join(" ")}`,
    "media-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self' https://sahab-web.goatcounter.com ${SB_HOSTS.map(h=>"https://"+h+" wss://"+h).join(" ")}`,
    "frame-src 'self' https://challenges.cloudflare.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
  html = html.replace(m[0], '<meta http-equiv="Content-Security-Policy" content="' + policy + '">');
  fs.writeFileSync(f, html);
  changed++; totalHashes += hashes.length;
}
console.log("csp: " + changed + " pages, " + totalHashes + " inline-script hashes");

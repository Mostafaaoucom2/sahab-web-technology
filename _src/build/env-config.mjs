// Rewrites the Supabase URL/key in the built pages when SAHAB_SUPABASE_URL / SAHAB_SUPABASE_KEY are set.
// No-op when they are not set, so production keeps the values already in the files.
// Use: set both vars on the Cloudflare Pages *preview* environment only.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SAHAB_ROOT || process.cwd();
const URL_ = process.env.SAHAB_SUPABASE_URL || "";
const KEY = process.env.SAHAB_SUPABASE_KEY || "";
if (!URL_ || !KEY) { console.log("env-config: no override (production values kept)"); process.exit(0); }

const CUR_URL = "https://toqxoobcldvwksmjotus.supabase.co";
const CUR_KEY = "sb_publishable_GE58Hh7bO_fU0qb2gfAHrw__u0EPD5e";

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "assets" || d.name.startsWith(".") ? [] : walk(p);
  return d.name.endsWith(".html") ? [p] : [];
});

let n = 0;
for (const f of walk(ROOT)) {
  const s = fs.readFileSync(f, "utf8");
  if (!s.includes(CUR_URL) && !s.includes(CUR_KEY)) continue;
  fs.writeFileSync(f, s.split(CUR_URL).join(URL_).split(CUR_KEY).join(KEY));
  n++;
}
console.log("env-config: rewrote " + n + " pages to the preview project");

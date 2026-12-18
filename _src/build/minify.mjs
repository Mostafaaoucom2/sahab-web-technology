// Post-build: emit minified CSS/JS next to the sources and point the built HTML at them.
// Sources stay readable; only the deployed copies are minified.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.env.SAHAB_ROOT || process.cwd();

function minCss(src) {
  let out = src.replace(/\/\*[\s\S]*?\*\//g, "");
  // keep strings intact while collapsing whitespace
  out = out.replace(/("[^"]*"|'[^']*')|\s+/g, (m, str) => (str ? str : " "));
  out = out.replace(/\s*([{};:,>])\s*/g, "$1").replace(/;}/g, "}");
  return out.trim();
}

function minJs(src) {
  // conservative: drop full-line // comments and block comments, collapse indentation only
  let out = src.replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  out = out.split("\n").map((l) => l.replace(/^\s+/, "")).filter((l) => l.trim() !== "").join("\n");
  return out;
}

const jobs = [
  ["assets/css/tokens.css", "assets/css/tokens.min.css", minCss],
  ["assets/css/style.css", "assets/css/style.min.css", minCss],
  ["assets/css/account.css", "assets/css/account.min.css", minCss],
  ["assets/js/site.js", "assets/js/site.min.js", minJs],
  ["assets/js/catalog.js", "assets/js/catalog.min.js", minJs],
];
const version = {};
for (const [from, to, fn] of jobs) {
  const src = fs.readFileSync(path.join(ROOT, from), "utf8");
  const out = fn(src);
  fs.writeFileSync(path.join(ROOT, to), out);
  version[path.basename(from)] = crypto.createHash("sha1").update(out).digest("hex").slice(0, 8);
  console.log(from + ": " + (src.length / 1024).toFixed(1) + "k -> " + (out.length / 1024).toFixed(1) + "k");
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "assets" || d.name.startsWith(".") ? [] : walk(p);
  return d.name.endsWith(".html") ? [p] : [];
});
let n = 0;
for (const f of walk(ROOT)) {
  let html = fs.readFileSync(f, "utf8");
  const before = html;
  html = html
    .replace(/assets\/css\/tokens\.css\?v=[^"]*/g, "assets/css/tokens.min.css?v=" + version["tokens.css"])
    .replace(/assets\/css\/style\.css\?v=[^"]*/g, "assets/css/style.min.css?v=" + version["style.css"])
    .replace(/assets\/css\/account\.css\?v=[^"]*/g, "assets/css/account.min.css?v=" + version["account.css"])
    .replace(/assets\/js\/site\.js\?v=[^"]*/g, "assets/js/site.min.js?v=" + version["site.js"])
    .replace(/assets\/js\/catalog\.js\?v=[^"]*/g, "assets/js/catalog.min.js?v=" + version["catalog.js"]);
  if (html !== before) { fs.writeFileSync(f, html); n++; }
}
console.log("minify: rewrote refs in " + n + " pages");

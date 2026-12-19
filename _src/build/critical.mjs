// يدمج CSS المتغيّرات والخطوط داخل <head> عشان يشيل ٣ طلبات بتعطّل أول رسم.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const fonts = read("assets/fonts/almarai.css") + read("assets/fonts/tajawal.css");
const critical =
  fonts
    .replace(/url\(\.\.\/fonts\//g, "url(/assets/fonts/")
    .replace(/url\((?!\/|data:)/g, "url(/assets/fonts/") +
  read("assets/css/tokens.min.css");

const MARK = "/*critical:inlined*/";
const styleTag = `<style>${MARK}\n${critical}</style>`;

const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (["node_modules", ".git", "_src", "preview"].includes(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) files.push(p);
  }
})(ROOT);

let changed = 0;
for (const f of files) {
  let html = readFileSync(f, "utf8");
  if (html.includes(MARK)) continue;
  const before = html;
  // شيل لينكات الخطوط والمتغيّرات (بأي ترتيب) وحطّ الـstyle مكان أول واحد
  const linkRe = /<link rel="stylesheet" href="[^"]*(?:almarai\.css|tajawal\.css|tokens\.min\.css)[^"]*">\s*/g;
  if (!linkRe.test(html)) continue;
  linkRe.lastIndex = 0;
  let placed = false;
  html = html.replace(linkRe, () => {
    if (placed) return "";
    placed = true;
    return styleTag + "\n";
  });
  if (html !== before) {
    writeFileSync(f, html);
    changed++;
  }
}
console.log(`✓ critical CSS inline — ${changed} صفحة اتعدّلت من ${files.length}`);

import { chromium } from "@playwright/test";
const BASE = "https://review-phase-1.sahab-web-technology.pages.dev";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
const seen = new Set(), queue = ["/"], problems = [], external = new Set();
let pages = 0;
while (queue.length && pages < 90) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);
  const errs = [];
  const onMsg = m => { const t = m.text(); if (m.type() === "error") { if (/429/.test(t)) external.add("429"); else errs.push(t.slice(0, 100)); } };
  p.on("console", onMsg);
  let res = null;
  try { res = await p.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 25000 }); } catch { problems.push(`${path} → فشل تحميل`); p.off("console", onMsg); continue; }
  await p.waitForTimeout(600);
  pages++;
  const status = res ? res.status() : 0;
  const info = await p.evaluate(() => {
    const h1 = document.querySelectorAll("h1").length;
    const imgs = [...document.querySelectorAll("img")].filter(i => !i.hasAttribute("alt"));
    const inputs = [...document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=submit]),select,textarea")]
      .filter(i => !(i.labels?.length || i.getAttribute("aria-label") || i.getAttribute("aria-labelledby") || i.placeholder || i.getAttribute("aria-hidden") === "true" || i.tabIndex < 0));
    const btns = [...document.querySelectorAll("button")].filter(x => !(x.innerText || "").trim() && !x.getAttribute("aria-label"));
    const html = document.documentElement.outerHTML;
    const wa = new Set([...html.matchAll(/wa\.me\/(\d{10,15})/g)].map(m => m[1]));
    const shown = [...html.matchAll(/(?:\+20|0020)[\s-]?(1\d(?:[\s-]?\d){8})/g)].map(m => "20" + m[1].replace(/\D/g, ""));
    const mismatch = [...new Set(shown)].filter(s => wa.size && !wa.has(s));
    const links = [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href"));
    return { h1, noAlt: imgs.length, noLabel: inputs.length, unnamed: btns.length, mismatch, links, title: document.title };
  });
  p.off("console", onMsg);
  if (status >= 400) problems.push(`${path} → HTTP ${status}`);
  if (!info.h1) problems.push(`${path} → مفيش h1`);
  if (!info.title || info.title.length < 5) problems.push(`${path} → title فاضي`);
  if (info.noAlt) problems.push(`${path} → ${info.noAlt} صورة من غير alt`);
  if (info.noLabel) problems.push(`${path} → ${info.noLabel} حقل من غير label`);
  if (info.unnamed) problems.push(`${path} → ${info.unnamed} زرار من غير اسم`);
  if (info.mismatch.length) problems.push(`${path} → رقم مش مطابق: ${info.mismatch.join(",")}`);
  if (errs.length) problems.push(`${path} → كونسول: ${errs.slice(0, 2).join(" | ")}`);
  for (const h of info.links) {
    if (!h || h.startsWith("#") || h.startsWith("mailto") || h.startsWith("tel")) continue;
    if (/^https?:\/\//.test(h)) { if (!h.includes("sahab-web-technology.pages.dev")) external.add(h.split("/")[2]); continue; }
    const u = new URL(h, "https://x" + path).pathname;
    if (!seen.has(u)) queue.push(u);
  }
}
console.log("صفحات مفحوصة:", pages, "| مشاكل:", problems.length);
problems.slice(0, 25).forEach(x => console.log("  *", x));
console.log("نطاقات خارجية:", [...external].join(", ") || "—");
await b.close();

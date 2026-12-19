import { chromium } from "@playwright/test";
const BASE = "https://review-phase-1.sahab-web-technology.pages.dev";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
for (const path of ["/en/quick-v2", "/en/calc-v2"]) {
  await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1500);
  const hits = await p.evaluate(() => [...document.querySelectorAll("body *")].filter(e => e.children.length===0 && /[\u0600-\u06FF]/.test(e.textContent||"")).map(e => e.textContent.trim().slice(0,50)).slice(0,8));
  console.log(path, JSON.stringify(hits));
}
await b.close();

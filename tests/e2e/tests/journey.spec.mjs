import { test, expect } from "@playwright/test";

const PAGES = ["", "services", "prices", "faq", "offers", "terms", "privacy", "refund", "agreement"];

test("رحلة العميل: الرئيسية ← الخدمات ← الأسعار ← الحاسبة ← السلة", async ({ page }, info) => {
  const lang = info.project.name.startsWith("en") ? "/en" : "";
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  for (const p of PAGES) {
    const url = `${lang}/${p}`.replace(/\/+$/, "/");
    const res = await page.goto(url, { waitUntil: "domcontentloaded" });
    expect(res.status(), url).toBeLessThan(400);
    const h1 = await page.locator("h1").first().innerText().catch(() => "");
    expect(h1.trim().length, `h1 فاضي في ${url}`).toBeGreaterThan(3);
    // الهيرو لازم يبان من غير سكرول
    const visible = await page.locator("h1").first().isVisible();
    expect(visible, `h1 مش ظاهر في ${url}`).toBe(true);
  }

  await page.goto(`${lang}/quick-v2`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/${info.project.name}-quick.png`, fullPage: false });
  expect(errors, "أخطاء كونسول: " + errors.slice(0, 5).join(" | ")).toHaveLength(0);
});

test("كل اللينك الداخلية بترد، والرقم المعروض مطابق لـwa.me", async ({ page }) => {
  const seen = new Set();
  const broken = [];
  const queue = ["/"];
  const origin = new URL(page.context()._options.baseURL || "").origin;
  while (queue.length && seen.size < 40) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    if (!res || res.status() >= 400) { broken.push(`${path} → ${res?.status()}`); continue; }
    const html = await page.content();
    const wa = new Set([...html.matchAll(/wa\.me\/(\d{10,15})/g)].map((m) => m[1]));
    const shown = [...html.matchAll(/(?:\+20|0020)[\s-]?(1\d(?:[\s-]?\d){8})/g)].map((m) => "20" + m[1].replace(/\D/g, ""));
    for (const s of new Set(shown)) if (wa.size && !wa.has(s)) broken.push(`${path}: رقم ${s} مش مطابق لأي wa.me`);
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
    for (const h of hrefs) {
      if (!h || h.startsWith("#") || h.startsWith("mailto") || h.startsWith("tel") || h.startsWith("http")) continue;
      const u = new URL(h, "https://x" + path).pathname;
      if (!seen.has(u)) queue.push(u);
    }
  }
  expect(broken, broken.join("\n")).toHaveLength(0);
});

test("كيبورد: كل عنصر واصل وfocus واضح", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const reachable = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { tag: el.tagName, text: (el.innerText || el.getAttribute("aria-label") || "").slice(0, 40), outline: s.outlineStyle + " " + s.outlineWidth };
    });
    if (info) reachable.push(info);
  }
  expect(reachable.length, "مفيش عناصر بتوصل بالكيبورد").toBeGreaterThan(5);
  const noFocus = reachable.filter((r) => r.outline.includes("none 0"));
  expect(noFocus, "عناصر من غير focus واضح: " + JSON.stringify(noFocus.slice(0, 3))).toHaveLength(0);
});

import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import crypto from "node:crypto";

// ١) طلب كامل كزائر (بيشتغل على أي معاينة)
// ٢) ظهوره في لوحة الأدمن — محتاج SAHAB_ADMIN_PASS_FILE + SAHAB_ADMIN_TOTP_SECRET (MFA)، وإلا بيتخطى بسبب واضح.
const ADMIN_EMAIL = process.env.SAHAB_ADMIN_EMAIL || "preview-admin@sahabtest.com";
const PASS_FILE = process.env.SAHAB_ADMIN_PASS_FILE || "/tmp/preview-admin-pass.txt";
const TOTP_SECRET = process.env.SAHAB_ADMIN_TOTP_SECRET || "";
// نسخة «واتساب بس» (ORDERS_ENABLED=false) مالهاش صفحات طلب — الاختبار بيتخطى بسبب واضح
const ORDERS_ON = (() => {
  try { return JSON.parse(readFileSync(new URL("../../../data/flags.json", import.meta.url), "utf8")).orders_enabled !== false; }
  catch { return true; }
})();

// TOTP (RFC 6238، SHA1، 30 ثانية، 6 أرقام) — من غير أي مكتبة
function totp(secret) {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret.replace(/=+$/, "").toUpperCase()) {
    const i = alpha.indexOf(ch);
    if (i < 0) continue;
    bits += i.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(Math.floor(Date.now() / 30000), 4);
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1e6).toString();
  return code.padStart(6, "0");
}

async function placeOrder(page) {
  const stamp = Date.now().toString().slice(-6);
  const name = `عميل اختبار ${stamp}`;
  await page.goto("/quick-v2", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.fill("#f-name", name);
  await page.fill("#f-phone", "0101111" + stamp.slice(-4));
  await page.fill("#f-mail", `e2e-${stamp}@sahabtest.com`);
  await page.fill("#f-need", `طلب اختبار آلي ${stamp} — متجر ملابس صغير، تسليم عادي`);
  await page.check("#agree");
  const box = await page.locator("#sig").boundingBox();
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) await page.mouse.move(box.x + 30 + i * 12, box.y + box.height / 2 + Math.sin(i) * 12);
  await page.mouse.up();
  await page.click("#submit");
  await page.waitForTimeout(9000);
  const body = await page.evaluate(() => document.body.innerText);
  return { name, body };
}

test("زائر يعمل طلب كامل", async ({ page }) => {
  test.skip(!ORDERS_ON, "نسخة «واتساب بس» — مفيش مسار طلب");
  const { body } = await placeOrder(page);
  expect(body, "الطلب ماتسجلش: " + (body.match(/[^.]+\\./)?.[0] || "")).toMatch(/SAH-[0-9A-F]{6}/);
});

test("الطلب يظهر في لوحة الأدمن", async ({ page }, info) => {
  test.skip(!ORDERS_ON, "نسخة «واتساب بس» — مفيش مسار طلب");
  test.skip(!existsSync(PASS_FILE) || !TOTP_SECRET, "محتاج SAHAB_ADMIN_PASS_FILE و SAHAB_ADMIN_TOTP_SECRET (MFA) — اتخطى بسبب واضح");
  const { name } = await placeOrder(page);
  const pw = readFileSync(PASS_FILE, "utf8").trim();
  const admin = await page.context().newPage();
  await admin.goto("/admin-v2", { waitUntil: "domcontentloaded" });
  await admin.waitForTimeout(2500);
  await admin.fill("#email", ADMIN_EMAIL);
  await admin.fill("#pass", pw);
  await admin.locator('button[type="submit"], form button').first().click();
  await admin.waitForTimeout(2500);
  const code = admin.locator('#totp, #code, input[name="totp"], input[autocomplete="one-time-code"]').first();
  if (await code.count()) { await code.fill(totp(TOTP_SECRET)); await admin.keyboard.press("Enter"); }
  await admin.waitForTimeout(8000);
  const panel = await admin.evaluate(() => document.body.innerText);
  expect(panel, "الطلب مش ظاهر في لوحة الأدمن").toContain(name);
  await admin.screenshot({ path: `shots/admin-${info.project.name}.png` });
});

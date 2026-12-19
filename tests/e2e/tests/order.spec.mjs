import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// طلب كامل كزائر + ظهوره في لوحة الأدمن.
// محتاج: SAHAB_ADMIN_EMAIL و SAHAB_ADMIN_PASS_FILE (مسار ملف فيه الباسورد).
const ADMIN_EMAIL = process.env.SAHAB_ADMIN_EMAIL || "preview-admin@sahabtest.com";
const PASS_FILE = process.env.SAHAB_ADMIN_PASS_FILE || "/tmp/preview-admin-pass.txt";

test("زائر يعمل طلب كامل ويظهر في لوحة الأدمن", async ({ page }, info) => {
  const stamp = Date.now().toString().slice(-6);
  const name = `عميل اختبار ${stamp}`;

  await page.goto("/quick-v2", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.fill("#f-name", name);
  await page.fill("#f-phone", "0101111" + stamp.slice(-4));
  await page.fill("#f-mail", `e2e-${stamp}@sahabtest.com`);
  await page.fill("#f-need", `طلب اختبار آلي ${stamp} — متجر ملابس صغير، تسليم عادي`);
  await page.check("#agree");

  // التوقيع إجباري — نرسم خط على الكانفس
  const box = await page.locator("#sig").boundingBox();
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) await page.mouse.move(box.x + 30 + i * 12, box.y + box.height / 2 + Math.sin(i) * 12);
  await page.mouse.up();

  await page.click("#submit");
  await page.waitForTimeout(9000);
  const body = await page.evaluate(() => document.body.innerText);
  expect(body, "الطلب ماتسجلش: " + (body.match(/[^.]+\./)?.[0] || "")).toMatch(/SAH-[0-9A-F]{6}/);
  const orderNo = body.match(/SAH-[0-9A-F]{6}/)[0];

  // لوحة الأدمن
  const pw = readFileSync(PASS_FILE, "utf8").trim();
  const admin = await page.context().newPage();
  await admin.goto("/admin-v2", { waitUntil: "domcontentloaded" });
  await admin.waitForTimeout(2500);
  await admin.fill("#email", ADMIN_EMAIL);
  await admin.fill("#pass", pw);
  await admin.click("#login");
  await admin.waitForTimeout(8000);
  const panel = await admin.evaluate(() => document.body.innerText);
  expect(panel, "الطلب مش ظاهر في لوحة الأدمن").toContain(name);
  await admin.screenshot({ path: `shots/admin-${info.project.name}.png` });
});

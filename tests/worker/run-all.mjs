// يشغّل كل اختبارات الـWorkers في تشغيل واحد ويلخص النتيجة.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = ["order.test.mjs", "admin-orders.test.mjs", "admin-order-get.test.mjs", "admin-stats.test.mjs", "admin-receipt.test.mjs", "admin-token.test.mjs", "admin-totp.test.mjs", "admin-login.test.mjs", "admin-mfa.test.mjs", "admin-mfa-enroll.test.mjs", "notify.test.mjs", "promises.test.mjs", "prices.test.mjs", "bundles.test.mjs"];
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", path.join(dir, f)], { encoding: "utf8" });
  const last = (r.stdout || "").trim().split("\n").filter((l) => l.includes("نجح")).pop() || "(no summary)";
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${f}: ${last}`);
  if (!ok) process.stdout.write(r.stdout || "");
}
console.log(failed ? `\n✗ ${failed} ملف فشل` : "\n✓ كل اختبارات الـWorkers عدّت");
process.exit(failed ? 1 : 0);

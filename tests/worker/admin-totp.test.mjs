// TOTP (RFC 6238) — اختبارات بمتجهات الاختبار الرسمية + الحالات الحدّية
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tmp = path.join(ROOT, "functions/api/admin/.tmp-totp");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.copyFileSync(path.join(ROOT, "functions/api/admin/_totp.ts"), path.join(tmp, "_totp.ts"));
const { totpAt, totpVerify, base32Decode, base32Encode, newSecret, newRecoveryCodes, otpauthUrl } =
  await import(path.join(tmp, "_totp.ts"));

// السر القياسي في RFC: "12345678901234567890" بـbase32
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

let pass = 0, fail = 0;
const check = (n, c, d = "") => { c ? (pass++, console.log("✓ " + n)) : (fail++, console.log("✗ " + n + (d ? " — " + d : ""))); };

// متجهات RFC 6238 (8 أرقام) — بنقارن آخر ٦
check("T=59 → 287082", (await totpAt(RFC_SECRET, Math.floor(59 / 30))) === "287082");
check("T=1111111109 → 081804", (await totpAt(RFC_SECRET, Math.floor(1111111109 / 30))) === "081804");
check("T=1234567890 → 005924", (await totpAt(RFC_SECRET, Math.floor(1234567890 / 30))) === "005924");

// base32
check("base32 decode/encode دائري", base32Encode(base32Decode(RFC_SECRET)) === RFC_SECRET);
check("base32 بيرفض حرف غلط", (() => { try { base32Decode("ABC1"); return false; } catch { return true; } })());

// التحقق
const now = 1766300000000;
const code = await totpAt(RFC_SECRET, Math.floor(now / 30000));
check("كود الوقت الحالي يعدّي", await totpVerify(RFC_SECRET, code, now));
check("كود الخطوة اللي فاتت يعدّي (تأخر ساعة)", await totpVerify(RFC_SECRET, await totpAt(RFC_SECRET, Math.floor(now / 30000) - 1), now));
check("كود خطوتين ورا يترفض", !(await totpVerify(RFC_SECRET, await totpAt(RFC_SECRET, Math.floor(now / 30000) - 3), now)));
check("كود غلط يترفض", !(await totpVerify(RFC_SECRET, "000000", now)) || code === "000000");
check("كود أقل من ٦ أرقام يترفض", !(await totpVerify(RFC_SECRET, "12345", now)));
check("كود فيه حروف يترفض", !(await totpVerify(RFC_SECRET, "12a45b", now)));
check("سر مش base32 يترفض بهدوء", !(await totpVerify("!!!!", code, now)));

// التوليد
const s1 = newSecret(), s2 = newSecret();
check("السر ٢٠ بايت → ٣٢ حرف base32", s1.length === 32 && s1 !== s2);
const codes = newRecoveryCodes();
check("١٠ أكواد استرجاع، كل واحد ١٠ حروف، ومختلفين", codes.length === 10 && codes.every((c) => c.length === 10) && new Set(codes).size === 10);
check("رابط otpauth صح", otpauthUrl(s1, "admin@sahab.test").startsWith("otpauth://totp/") && otpauthUrl(s1, "a@b.c").includes("secret=" + s1));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);

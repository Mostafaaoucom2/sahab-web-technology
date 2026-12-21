// TOTP (RFC 6238) بدون أي مكتبة خارجية — HMAC-SHA1 عبر WebCrypto.
// كل الحساب على السيرفر؛ السر الخام مبيوصلش المتصفح غير مرة واحدة وقت التسجيل.

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(s: string): Uint8Array {
  const clean = String(s || "").toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error("bad_base32");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

async function hmacSha1(key: Uint8Array, msg: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, msg));
}

export async function totpAt(secretB32: string, counter: number, digits = 6): Promise<string> {
  const key = base32Decode(secretB32);
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const mac = await hmacSha1(key, msg);
  const off = mac[mac.length - 1] & 0x0f;
  const code = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(code % 10 ** digits).padStart(digits, "0");
}

// بيتحقق من الكود في نافذة ±1 خطوة (٩٠ ثانية إجمالًا) — كفاية لتأخر الساعة، ومش بيفتح باب واسع.
export async function totpVerify(secretB32: string, code: string, nowMs = Date.now(), window = 3): Promise<boolean> {
  const given = String(code || "").replace(/\D/g, "");
  if (given.length !== 6) return false;
  const step = Math.floor(nowMs / 30000);
  try {
    for (let i = -window; i <= window; i++) {
      if ((await totpAt(secretB32, step + i)) === given) return true;
    }
  } catch {
    return false;   // سر مش سليم → رفض، مش استثناء
  }
  return false;
}

export function newSecret(bytes = 20): string {
  return base32Encode(crypto.getRandomValues(new Uint8Array(bytes)));
}

export function otpauthUrl(secretB32: string, account: string, issuer = "Sahab Admin"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

// أكواد استرجاع: ١٠ أكواد، كل واحد ١٠ حروف، وبيتخزن hash منهم بس.
export function newRecoveryCodes(n = 10): string[] {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const b = crypto.getRandomValues(new Uint8Array(10));
    out.push([...b].map((x) => A[x % A.length]).join(""));
  }
  return out;
}

// تحقق الحزم على السيرفر — نفس القاعدة اللي في promises.json: سعر الحزمة أقل من مجموع أعضائها.
// مفيش أي سعر بيتحسب هنا؛ الأسعار بتيجي من price_book، والدالة دي بترفض أي تركيبة غلط.
export type BundleCheck =
  | { ok: true; sum: number; price: number }
  | { ok: false; error: "no_members" | "unknown_member" | "missing_price" | "not_cheaper" | "bad_price" };

export function checkBundle(
  members: string[],
  priceOf: Record<string, number | null | undefined>,
  bundlePrice: number | null | undefined,
): BundleCheck {
  if (!Array.isArray(members) || members.length === 0) return { ok: false, error: "no_members" };
  if (bundlePrice == null) return { ok: false, error: "bad_price" };
  if (!(bundlePrice > 0)) return { ok: false, error: "bad_price" };

  let sum = 0;
  for (const m of members) {
    if (!(m in priceOf)) return { ok: false, error: "unknown_member" };
    const p = priceOf[m];
    if (p == null || !(p > 0)) return { ok: false, error: "missing_price" };
    sum += p;
  }
  if (!(bundlePrice < sum)) return { ok: false, error: "not_cheaper" };
  return { ok: true, sum, price: bundlePrice };
}

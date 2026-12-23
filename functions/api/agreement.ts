import { AGREEMENT_VERSION, AGREEMENT_TITLE, AGREEMENT_CLAUSES, agreementText, agreementHash } from "./_agreement.ts";

// GET /api/agreement — نص الاتفاقية ونسختها وhashها. الصفحة بتعرض منه، والتوقيع بيعتمد عليه.
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });

export async function onRequestGet() {
  return json({
    ok: true,
    version: AGREEMENT_VERSION,
    title: AGREEMENT_TITLE,
    clauses: AGREEMENT_CLAUSES,
    hash: await agreementHash(),
    text: agreementText(),
  });
}

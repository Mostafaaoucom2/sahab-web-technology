// Pre-deploy gate. Checks the built pages in a real browser before anything is pushed.
// Usage: node build/predeploy.mjs   (exit code 1 = do not deploy)
import { spawn } from "node:child_process";
import fs from "node:fs";
const ROOT = process.env.SAHAB_ROOT || "/downloads/sahab-site";
// بوابة الأمان أول حاجة: تسريب سر أو صفحة من غير CSP = وقف فوري
{
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, [ROOT + "/_src/build/check-security.mjs"], { encoding: "utf8", env: process.env });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ فحص الأمان فشل — النشر متوقف"); process.exit(1); }
}
const PAGES = (process.env.CHECK || "index,services,prices,offers,order,cart,faq,terms,privacy,refund,agreement,login,account,admin,404").split(",");
// اختبارات e2e على المعاينة: فشلها بيوقف النشر. مفيش تخطي صامت —
// لو Playwright أو المتصفح مش متاح، البوابة بتفشل وتقول السبب.
{
  const { spawnSync } = await import("node:child_process");
  const fsMod = await import("node:fs");
  const url = process.env.SAHAB_URL || "https://design-c.sahab-web-technology.pages.dev";
  const dir = ROOT + "/tests/e2e";
  if (!fsMod.existsSync(dir + "/node_modules/@playwright/test")) {
    console.error("✗ e2e: Playwright مش متثبت في tests/e2e — شغّل npm i مرة واحدة. البوابة مش هتتخطى.");
    process.exit(1);
  }
  console.log("→ e2e على " + url);
  const r = spawnSync("npx", ["playwright", "test"], { cwd: dir, encoding: "utf8", env: { ...process.env, SAHAB_URL: url } });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ اختبارات e2e فشلت — النشر متوقف"); process.exit(1); }
}

const PORT = 9411;
const chrome = spawn("/usr/bin/google-chrome", ["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage",
  "--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader",
  "--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-pre-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("chrome did not start");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
  ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
  ws.addEventListener("error",rej);
  ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const IGNORE = [/favicon/i, /goatcounter/i, /gc\.zgo\.at/i, /ERR_FILE_NOT_FOUND.*fonts/i, /supabase\.co\/auth/i, /Failed to load resource: the server responded with a status of 401/i, /net::ERR_INTERNET_DISCONNECTED/i];
const ver = await waitPort();
// فحص أرقام الواتساب: كل رقم معروض لازم يطابق لينك wa.me
{const { spawnSync } = await import("node:child_process");
 const r = spawnSync(process.execPath, [ROOT + "/_src/build/check-phones.mjs"], { cwd: ROOT, encoding: "utf8" });
 process.stdout.write(r.stdout || ""); if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ فحص الأرقام فشل — البناء متوقف"); process.exit(1); }}

// اختبارات e2e على المعاينة: فشلها بيوقف النشر. مفيش تخطي صامت —
// لو Playwright أو المتصفح مش متاح، البوابة بتفشل وتقول السبب.
{
  const { spawnSync } = await import("node:child_process");
  const url = process.env.SAHAB_URL || "https://design-c.sahab-web-technology.pages.dev";
  const dir = ROOT + "/tests/e2e";
  if (!fs.existsSync(dir + "/node_modules/@playwright/test")) {
    console.error("✗ e2e: Playwright مش متثبت في tests/e2e — شغّل npm i مرة واحدة. البوابة مش هتتخطى.");
    process.exit(1);
  }
  console.log("→ e2e على " + url);
  const r = spawnSync("npx", ["playwright", "test"], { cwd: dir, encoding: "utf8", env: { ...process.env, SAHAB_URL: url } });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ اختبارات e2e فشلت — النشر متوقف"); process.exit(1); }
}

// فحص النشر: مفيش ملفات داخلية تتنشر، ومفيش صفحة فيها unsafe-inline
{
  const fsMod = await import("node:fs");
  const ignore = fsMod.existsSync(ROOT + "/.assetsignore") ? fsMod.readFileSync(ROOT + "/.assetsignore", "utf8") : "";
  const must = ["db/", "docs/", "tests/", "_src/", "*.md", "*.sql"];
  const missing = must.filter((m) => !ignore.includes(m));
  if (missing.length) { console.error("✗ .assetsignore ناقص: " + missing.join(", ") + " — ملفات داخلية هتتنشر"); process.exit(1); }
  const walkAll = (d) => fsMod.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = d + "/" + e.name;
    if (e.isDirectory()) return e.name === "assets" || e.name.startsWith(".") ? [] : walkAll(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
  const bad = [];
  for (const f of walkAll(ROOT)) {
    const t = fsMod.readFileSync(f, "utf8");
    if (/Content-Security-Policy/.test(t) && /unsafe-inline/.test(t)) bad.push(f.slice(ROOT.length + 1));
  }
  if (bad.length) { console.error("✗ صفحات فيها CSP unsafe-inline:\n - " + bad.slice(0, 6).join("\n - ")); process.exit(1); }
  console.log("✓ النشر: .assetsignore كامل، وصفر unsafe-inline في CSP");
}

// فحص الروابط: ممنوع أي أثر لـ github.io في صفحة مبنية، والكانونيكال لازم يطابق نطاق البناء
{const fs = await import("node:fs"); const path = await import("node:path");
 const ORIGIN = (process.env.SITE_ORIGIN || process.env.SAHAB_SITE_ORIGIN || "https://sahab-web-technology.pages.dev/").replace(/\/?$/, "/");
 const bad = [];
 const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
   const p = path.join(d, e.name);
   if (e.isDirectory()) return e.name === "assets" || e.name.startsWith(".") ? [] : walk(p);
   return e.name.endsWith(".html") ? [p] : [];
 });
 for (const f of walk(ROOT)) {
   const t = fs.readFileSync(f, "utf8");
   if (t.includes("github.io")) bad.push("github.io في " + f.slice(ROOT.length + 1));
   for (const m of t.matchAll(/rel="canonical" href="([^"]+)"/g)) {
     if (!m[1].startsWith(ORIGIN)) { bad.push("canonical مش على النطاق في " + f.slice(ROOT.length + 1) + " → " + m[1]); break; }
   }
 }
 if (bad.length) { console.error("✗ روابط غلط:\n - " + bad.slice(0, 8).join("\n - ")); process.exit(1); }
 console.log("✓ الروابط: صفر github.io، وكل canonical على " + ORIGIN);
}

{const { spawnSync } = await import("node:child_process");
 const r = spawnSync(process.execPath, [ROOT + "/_src/build/check-env.mjs"], { cwd: ROOT, encoding: "utf8" });
 process.stdout.write(r.stdout || ""); if (r.status !== 0) { process.stderr.write(r.stderr || ""); process.exit(1); }}

// اختبارات أمان الطلبات (سعر/توكن/حدود).
// قاعدة صارمة: مفيش تخطي صامت. لو البوابة مش قادرة تشغّل الاختبارات، البناء بيقف ويقول السبب.
// والاختبارات بتبني صفوف، فممنوع تشتغل على قاعدة الإنتاج نهائيًا.
{
  const { spawnSync } = await import("node:child_process");
  const PROD_REF = "toqxoobcldvwksmjotus";
  const SB_URL = (process.env.SAHAB_SB_URL || process.env.SAHAB_SUPABASE_URL || "").trim();
  const SB_KEY = (process.env.SAHAB_SB_KEY || process.env.SAHAB_SUPABASE_KEY || "").trim();
  if (!SB_URL || !SB_KEY) {
    console.error("✗ بوابة الأمان: اختبارات أمان الطلبات محتاجة قاعدة تشتغل عليها، ومفيش SAHAB_SB_URL/SAHAB_SB_KEY ولا SAHAB_SUPABASE_URL/SAHAB_SUPABASE_KEY.");
    console.error("  ظبط المتغيرين على مشروع المعاينة (wmpdgigfbzqkdnlenshl) وأعد البناء. البناء متوقف عمدًا: مفيش تخطي صامت لاختبارات الأمان.");
    process.exit(1);
  }
  if (SB_URL.includes(PROD_REF)) {
    console.error("✗ بوابة الأمان: الاختبارات بترفض تشتغل على قاعدة الإنتاج (" + PROD_REF + ") لأنها بتكتب صفوف اختبار.");
    console.error("  وجّه SAHAB_SB_URL/SAHAB_SB_KEY على مشروع المعاينة. البناء متوقف.");
    process.exit(1);
  }
  const r = spawnSync(process.execPath, [ROOT + "/tests/security/check-orders.mjs"], { cwd: ROOT, encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); console.error("✗ اختبارات أمان الطلبات فشلت — البناء متوقف"); process.exit(1); }
}

const fails = [];
for (const page of PAGES) {
  const { targetId } = await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget", { url: "about:blank" });
  const c = await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/, "/devtools/page/" + targetId));
  await c.send("Runtime.enable");
  await c.send("Log.enable");
  await c.send("Page.enable");
  const errors = [];
  c.onEvent = null;
  const { targetInfo } = { targetInfo: null };
  const subs = [];
  const wsl = c; // console events arrive as method "Runtime.consoleAPICalled" / "Log.entryAdded"
  await c.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await c.send("Page.navigate", { url: `file://${ROOT}/${page}.html` });
  for (let i = 0; i < 80; i++) { const r = await c.send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true }); if (r.result.value === "complete") break; await sleep(100); }
  await sleep(1200);
  const probe = await c.send("Runtime.evaluate", { expression: `JSON.stringify({
      title: document.title,
      hasHeader: !!document.querySelector('header, .nav, .site-head, .brand'),
      hasMain: !!document.querySelector('main, .section, .whero'),
      hasFooter: !!document.querySelector('footer, .site-foot, contentinfo'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      empty: document.body.innerText.trim().length < 40
    })`, returnByValue: true });
  const d = JSON.parse(probe.result.value);
  const bad = [];
  if (!d.title) bad.push("no title");
  if (d.empty) bad.push("page looks empty");
  if (!d.hasMain) bad.push("no main content");
  if (d.overflow > 2) bad.push(`horizontal overflow ${d.overflow}px at 390`);
  if (bad.length) fails.push(`${page}: ${bad.join(", ")}`);
  console.log(`${bad.length ? "FAIL" : "ok  "} ${page} — ${d.title.slice(0, 60)}`);
  await c.send("Page.close").catch(() => {});
}
chrome.kill();
// بوابة الأرقام والوعود: أي رقم/وعد لسه "غير مؤكد" في data/promises.json بيوقف النشر.
try {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["./_src/build/promises.mjs", "--check"], { encoding: "utf8" });
  if (r.status !== 0) {
    fails.push("أرقام ووعود غير مؤكدة (docs/PROMISES.md) — " + (r.stderr || "").trim().split("\n")[0]);
    process.stderr.write(r.stderr || "");
  } else {
    console.log("ok   promises — كل الأرقام والوعود مؤكدة");
  }
} catch (e) {
  fails.push("تعذّر تشغيل فحص الوعود: " + e.message);
}

if (fails.length) { console.error("\nBLOCKED:\n" + fails.map(f => " - " + f).join("\n")); process.exit(1); }
console.log("\npre-deploy checks passed (" + PAGES.length + " pages)");

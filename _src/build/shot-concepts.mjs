import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DIR = "/downloads/sahab-site/concepts";
const OUT = "/downloads/sahab-concepts";
const PORT = 9344;
fs.mkdirSync(OUT, { recursive: true });

const only = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter((f) => /^\d\d\.html$/.test(f)).sort()
  .filter((f) => !only.length || only.includes(f.slice(0, 2)));

const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--disable-dev-shm-usage", "--remote-debugging-port=" + PORT,
  "--user-data-dir=/tmp/chrome-concepts", "about:blank",
], { stdio: ["ignore", "ignore", "ignore"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitPort() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return await r.json(); } catch (e) { }
    await sleep(250);
  }
  throw new Error("no chrome");
}
function connect(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); let id = 0; const pending = new Map();
    ws.addEventListener("open", () => res({
      send(method, params = {}) {
        const mid = ++id; ws.send(JSON.stringify({ id: mid, method, params }));
        return new Promise((ok, no) => pending.set(mid, { ok, no }));
      }, close() { ws.close(); },
    }));
    ws.addEventListener("error", rej);
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.no(new Error(JSON.stringify(m.error))) : p.ok(m.result); }
    });
  });
}

const ver = await waitPort();
const browser = await connect(ver.webSocketDebuggerUrl);

for (const f of files) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const sess = await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/, "/devtools/page/" + targetId));
  await sess.send("Page.enable");
  await sess.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sess.send("Page.navigate", { url: "file://" + path.join(DIR, f) });
  for (let i = 0; i < 60; i++) {
    const r = await sess.send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
    if (r.result.value === "complete") break;
    await sleep(100);
  }
  await sess.send("Runtime.evaluate", { expression: "document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,250)))", awaitPromise: true });
  const res = await sess.send("Page.captureScreenshot", { format: "png", fromSurface: true, clip: { x: 0, y: 0, width: 1440, height: 900, scale: 1 } });
  const out = path.join(OUT, f.replace(".html", ".png"));
  fs.writeFileSync(out, Buffer.from(res.data, "base64"));
  console.log("ok", out, Math.round(Buffer.from(res.data, "base64").length / 1024) + "KB");
  await browser.send("Target.closeTarget", { targetId });
}
browser.close(); chrome.kill();

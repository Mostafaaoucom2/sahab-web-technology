import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SITE = "/downloads/sahab-site";
const OUT = "/downloads/sahab-shots";
const PORT = 9333;
fs.mkdirSync(OUT, { recursive: true });

const pages = [
  ["index", "index.html"],
  ["services", "services.html"],
  ["work", "work.html"],
  ["order", "order.html"],
];
for (const f of fs.readdirSync(path.join(SITE, "services"))) {
  if (f.endsWith(".html")) pages.push(["service-" + f.replace(".html", ""), "services/" + f]);
}

const views = [
  { tag: "mobile", width: 390, height: 844, dsf: 2, mobile: true },
  { tag: "desktop", width: 1440, height: 900, dsf: 1, mobile: false },
];

const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--disable-dev-shm-usage", "--remote-debugging-port=" + PORT,
  "--user-data-dir=/tmp/chrome-shots", "about:blank",
], { stdio: ["ignore", "ignore", "ignore"] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitPort() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch (e) { }
    await sleep(250);
  }
  throw new Error("chrome did not start");
}

function connect(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener("open", () => res({
      send(method, params = {}) {
        const mid = ++id;
        ws.send(JSON.stringify({ id: mid, method, params }));
        return new Promise((ok, no) => pending.set(mid, { ok, no }));
      },
      on(fn) { listeners.push(fn); },
      close() { ws.close(); },
    }));
    ws.addEventListener("error", rej);
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.no(new Error(JSON.stringify(msg.error))) : p.ok(msg.result);
      } else if (msg.method) {
        listeners.forEach((fn) => fn(msg));
      }
    });
  });
}

const ver = await waitPort();
const browser = await connect(ver.webSocketDebuggerUrl);

async function shot(pagePath, view) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const sess = await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/, "/devtools/page/" + targetId));
  await sess.send("Page.enable");
  await sess.send("Emulation.setDeviceMetricsOverride", {
    width: view.width, height: view.height, deviceScaleFactor: view.dsf, mobile: view.mobile,
  });
  const url = "file://" + path.join(SITE, pagePath);
  await sess.send("Page.navigate", { url });
  for (let i = 0; i < 80; i++) {
    const r = await sess.send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
    if (r.result.value === "complete") break;
    await sleep(100);
  }
  await sess.send("Runtime.evaluate", {
    expression: "(async()=>{document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in'));await document.fonts.ready;await new Promise(r=>setTimeout(r,350));return true})()",
    awaitPromise: true, returnByValue: true,
  });
  const m = await sess.send("Page.getLayoutMetrics");
  const h = Math.ceil(m.cssContentSize.height);
  const w = view.width;
  const res = await sess.send("Page.captureScreenshot", {
    format: "png", fromSurface: true, captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: w, height: h, scale: 1 },
  });
  return { buf: Buffer.from(res.data, "base64"), height: h };
}

const manifest = [];
for (const [name, p] of pages) {
  for (const v of views) {
    try {
      const { buf, height } = await shot(p, v);
      const file = path.join(OUT, `${name}-${v.tag}.png`);
      fs.writeFileSync(file, buf);
      manifest.push({ name, view: v.tag, file, height, kb: Math.round(buf.length / 1024) });
      console.log("ok", name, v.tag, height + "px", Math.round(buf.length / 1024) + "KB");
    } catch (e) {
      console.log("FAIL", name, v.tag, e.message.slice(0, 200));
    }
  }
}
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1));
browser.close();
chrome.kill();
console.log("done", manifest.length);

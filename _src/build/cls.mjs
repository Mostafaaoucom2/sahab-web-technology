import { spawn } from "node:child_process";
const BASE = process.env.BASE || "https://mostafaaoucom2.github.io/sahab-web-technology";
const pages = (process.env.PAGES || "index,services,work,videos,offers,faq,terms,contact,order,cart").split(",");
const views = [{ tag: "1440", width: 1440, height: 900, dsf: 1, mobile: false }, { tag: "390", width: 390, height: 844, dsf: 2, mobile: true }];
const PORT = 9377;
const chrome = spawn("/usr/bin/google-chrome", ["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage",
 "--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader",
 "--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-cls-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));},close(){ws.close();}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const HOOK = `window.__cls=0;window.__shifts=[];
new PerformanceObserver((l)=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;window.__cls+=e.value;
 const s=(e.sources||[]).map(x=>x.node?(x.node.className||x.node.tagName||x.node.nodeName||"?"):"?");window.__shifts.push({v:e.value,t:Math.round(e.startTime),n:s.join("|")});}}).observe({type:"layout-shift",buffered:true});`;
const ver = await waitPort();
for (const p of pages) for (const v of views) {
  const { targetId } = await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget", { url: "about:blank" });
  const sess = await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/, "/devtools/page/" + targetId));
  await sess.send("Page.enable");
  await sess.send("Network.enable");
  await sess.send("Network.setCacheDisabled", { cacheDisabled: true });
  await sess.send("Page.addScriptToEvaluateOnNewDocument", { source: HOOK });
  await sess.send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: v.dsf, mobile: v.mobile });
  const t0 = Date.now();
  await sess.send("Page.navigate", { url: `${BASE}/${p}.html?z=${Math.random()}` });
  for (let i = 0; i < 120; i++) { const r = await sess.send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true }); if (r.result.value === "complete") break; await sleep(100); }
  await sleep(2200);
  const r = await sess.send("Runtime.evaluate", { expression: "JSON.stringify({cls:+window.__cls.toFixed(4),shifts:window.__shifts.slice(0,6),h:document.documentElement.scrollHeight})", returnByValue: true });
  const d = JSON.parse(r.result.value);
  console.log(`${p}\t${v.tag}\tCLS=${d.cls}\tshifts=${d.shifts.length}\th=${d.h}\tload=${Date.now()-t0}ms\t${JSON.stringify(d.shifts.slice(0,3))}`);
  await sess.send("Page.close").catch(() => {});
}
chrome.kill();
console.log("done");

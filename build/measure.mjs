import { spawn } from "node:child_process";
const PORT=9355;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-meas","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));},close(){ws.close();}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const ver=await waitPort();
const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await sess.send("Page.enable");
await sess.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await sess.send("Page.navigate",{url:"file:///downloads/sahab-site/preview/w3.html"});
for(let i=0;i<80;i++){const r=await sess.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
await sess.send("Runtime.evaluate",{expression:"document.fonts.ready",awaitPromise:true});
const sizes=[150,160,170,180,190,200];
for(const s of sizes){
  const r=await sess.send("Runtime.evaluate",{expression:`(()=>{const h=document.querySelector('h1');h.style.fontSize='${s}px';const rg=document.createRange();const t=h.childNodes;let w=0;const rects=[...h.getClientRects()];const lh=h.getBoundingClientRect();
   return JSON.stringify({size:${s},scrollH:document.documentElement.scrollHeight,vh:innerHeight,h1w:Math.round(lh.width),h1h:Math.round(lh.height),lines:Math.round(lh.height/(${s}*0.8))})})()`,returnByValue:true});
  console.log(r.result.value);
}
chrome.kill();

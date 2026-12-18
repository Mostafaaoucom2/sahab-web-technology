import { spawn } from "node:child_process";
import fs from "node:fs";
const PORT=9388, OUT="/downloads/sahab-proof/pager-local.png";
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-pg-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
const s=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await s.send("Page.enable");
await s.send("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await s.send("Page.navigate",{url:"file:///downloads/sahab-site/admin.html"});
for(let i=0;i<80;i++){const r=await s.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
const js=`(async()=>{
 document.getElementById('adminBody').hidden=false;
 const w=document.getElementById('adminOrders');
 w.innerHTML='<article class="ordercard ordercard--admin"><div class="ordercard__top"><b>طلب</b><span class="badge badge--new">جديد</span></div><p class="ordercard__details">نص</p></article><div class="admpager"><button class="btn btn--ghost" id="olderBtn" type="button">هات الأقدم</button></div>';
 await new Promise(r=>setTimeout(r,400));
 const b=document.getElementById('olderBtn'), p=document.querySelector('.admpager');
 b.scrollIntoView({block:'center'}); await new Promise(r=>setTimeout(r,300));
 const rb=b.getBoundingClientRect(), rp=p.getBoundingClientRect();
 return JSON.stringify({btn:{w:Math.round(rb.width),h:Math.round(rb.height)},pager:{w:Math.round(rp.width),h:Math.round(rp.height)},align:getComputedStyle(p).alignSelf});
})()`;
const r=await s.send("Runtime.evaluate",{expression:js,awaitPromise:true,returnByValue:true});
console.log(r.result.value);
const shot=await s.send("Page.captureScreenshot",{format:"png",fromSurface:true});
fs.writeFileSync(OUT,Buffer.from(shot.data,"base64"));
console.log("saved",OUT);
chrome.kill();

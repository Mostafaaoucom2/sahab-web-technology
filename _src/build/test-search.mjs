import { spawn } from "node:child_process";
import fs from "node:fs";
const SITE="/downloads/sahab-site", OUT="/downloads/sahab-views", PORT=9366;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-search","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<60;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw 1;}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();ws.addEventListener("open",()=>res({send(m,q={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:q}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));ws.addEventListener("error",rej);ws.addEventListener("message",ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){const x=p.get(m.id);p.delete(m.id);m.error?x.no(new Error(JSON.stringify(m.error))):x.ok(m.result);}});});}
const ver=await waitPort();const b=await connect(ver.webSocketDebuggerUrl);
const {targetId}=await b.send("Target.createTarget",{url:"about:blank"});
const s=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await s.send("Page.enable");
await s.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await s.send("Page.navigate",{url:"file://"+SITE+"/services.html"});
await sleep(1200);
const ev=async(expr)=>JSON.parse(JSON.stringify((await s.send("Runtime.evaluate",{expression:expr,returnByValue:true,awaitPromise:true})).result.value));
console.log("total rows:", await ev("document.querySelectorAll('#svcList .svc').length"));
console.log("initial visible:", await ev("[...document.querySelectorAll('#svcList .svc')].filter(r=>!r.hidden).length"));
// type "متجر"
await ev("(()=>{const i=document.getElementById('svcSearch');i.value='متجر';i.dispatchEvent(new Event('input'));return 1})()");
await sleep(300);
console.log("after 'متجر':", await ev("document.getElementById('svcCount').textContent"), "| visible:", await ev("[...document.querySelectorAll('#svcList .svc')].filter(r=>!r.hidden).length"), "| names:", await ev("[...document.querySelectorAll('#svcList .svc')].filter(r=>!r.hidden).map(r=>r.querySelector('h3').textContent).join(' / ')"));
await s.send("Page.captureScreenshot",{format:"png",clip:{x:0,y:0,width:1440,height:900,scale:1}}).then(r=>fs.writeFileSync(OUT+"/search-mutjar.png",Buffer.from(r.data,"base64")));
// normalisation: "لوجو" with alef variants
await ev("(()=>{const i=document.getElementById('svcSearch');i.value='لوحو';i.dispatchEvent(new Event('input'));return 1})()");
await sleep(200);
console.log("after 'لوحو' (ة->ه test):", await ev("document.getElementById('svcCount').textContent"));
await ev("(()=>{const i=document.getElementById('svcSearch');i.value='ريال';i.dispatchEvent(new Event('input'));return 1})()");
await sleep(200);
console.log("no-match test:", await ev("document.getElementById('svcCount').textContent"), "emptyShown:", await ev("!document.getElementById('svcEmpty').hidden"));
await s.send("Page.captureScreenshot",{format:"png",clip:{x:0,y:0,width:1440,height:900,scale:1}}).then(r=>fs.writeFileSync(OUT+"/search-empty.png",Buffer.from(r.data,"base64")));
// chip filter: video
await ev("(()=>{document.getElementById('svcSearch').value='';document.getElementById('svcSearch').dispatchEvent(new Event('input'));document.querySelector('[data-filter=video]').click();return 1})()");
await sleep(300);
console.log("video chip:", await ev("document.getElementById('svcCount').textContent"), "| names:", await ev("[...document.querySelectorAll('#svcList .svc')].filter(r=>!r.hidden).map(r=>r.querySelector('h3').textContent).join(' / ')"));
await s.send("Page.captureScreenshot",{format:"png",clip:{x:0,y:0,width:1440,height:900,scale:1}}).then(r=>fs.writeFileSync(OUT+"/filter-video.png",Buffer.from(r.data,"base64")));
b.close();chrome.kill();

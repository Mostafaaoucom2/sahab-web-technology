import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const SITE = "/downloads/sahab-site";
const OUT = "/downloads/sahab-views";
const PORT = 9355;
fs.mkdirSync(OUT, { recursive: true });
const pages = [["home","index.html"],["services","services.html"],["work","work.html"],["order","order.html"],["service-landing","services/landing-page.html"],["service-store","services/online-store.html"]];
const views = [{tag:"desktop",width:1440,height:900,dsf:1,mobile:false},{tag:"mobile",width:390,height:844,dsf:2,mobile:true}];
const chrome = spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-views","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<60;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();ws.addEventListener("open",()=>res({send(m,q={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:q}));return new Promise((ok,no)=>p.set(mid,{ok,no}));},close(){ws.close();}}));ws.addEventListener("error",rej);ws.addEventListener("message",(ev)=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){const x=p.get(m.id);p.delete(m.id);m.error?x.no(new Error(JSON.stringify(m.error))):x.ok(m.result);}});});}
const ver=await waitPort();const browser=await connect(ver.webSocketDebuggerUrl);
for(const [name,file] of pages){for(const v of views){
  const {targetId}=await browser.send("Target.createTarget",{url:"about:blank"});
  const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await sess.send("Page.enable");
  await sess.send("Emulation.setDeviceMetricsOverride",{width:v.width,height:v.height,deviceScaleFactor:v.dsf,mobile:v.mobile});
  await sess.send("Page.navigate",{url:"file://"+path.join(SITE,file)});
  for(let i=0;i<60;i++){const r=await sess.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sess.send("Runtime.evaluate",{expression:"(async()=>{document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in'));await document.fonts.ready;await new Promise(r=>setTimeout(r,300));})()",awaitPromise:true});
  const res=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,clip:{x:0,y:0,width:v.width,height:v.height,scale:1}});
  fs.writeFileSync(path.join(OUT,`${name}-${v.tag}.png`),Buffer.from(res.data,"base64"));
  console.log("ok",name,v.tag);
  await browser.send("Target.closeTarget",{targetId});
}}
browser.close();chrome.kill();

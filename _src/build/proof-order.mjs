import { spawn } from "node:child_process";
import fs from "node:fs";
const SITE="/downloads/sahab-site", OUT="/downloads/sahab-proof", PORT=9388;
fs.mkdirSync(OUT,{recursive:true});
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-proof","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<60;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw 1;}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();ws.addEventListener("open",()=>res({send(m,q={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:q}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));ws.addEventListener("error",rej);ws.addEventListener("message",ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){const x=p.get(m.id);p.delete(m.id);m.error?x.no(new Error(JSON.stringify(m.error))):x.ok(m.result);}});});}
const ver=await waitPort();const b=await connect(ver.webSocketDebuggerUrl);
const {targetId}=await b.send("Target.createTarget",{url:"about:blank"});
const s=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await s.send("Page.enable");
await s.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await s.send("Page.navigate",{url:"file://"+SITE+"/order.html"});
await sleep(1200);
const ev=async(e)=>(await s.send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true})).result.value;
const jobs=[["landing-page","01-landing-4500"],["online-store","02-store-15000"],["reel-30s","03-reel-450"]];
for(const [slug,tag] of jobs){
  const r=await ev(`(()=>{const sel=document.getElementById('svc');sel.value=${JSON.stringify(slug)};sel.dispatchEvent(new Event('change'));
    const t=document.getElementById('need');t.value='عندي محل صغير وعايز أعرض شغلي على النت وأستقبل الطلبات.';t.dispatchEvent(new Event('input'));
    return {summary:document.getElementById('sumName').textContent+' | '+document.getElementById('sumPrice').textContent+' | '+document.getElementById('sumTime').textContent,
            msg:document.getElementById('msgPreview').textContent.split('\\n').slice(0,3).join(' / ')};})()`);
  console.log(tag,"SUMMARY:",r.summary);
  console.log(tag,"MESSAGE:",r.msg);
  const shot=await s.send("Page.captureScreenshot",{format:"png",fromSurface:true,clip:{x:0,y:0,width:1440,height:900,scale:1}});
  fs.writeFileSync(`${OUT}/${tag}.png`,Buffer.from(shot.data,"base64"));
  const zoom=await s.send("Page.captureScreenshot",{format:"png",fromSurface:true,clip:{x:110,y:320,width:1220,height:470,scale:1.4}});
  fs.writeFileSync(`${OUT}/${tag}-zoom.png`,Buffer.from(zoom.data,"base64"));
}
chrome.kill();

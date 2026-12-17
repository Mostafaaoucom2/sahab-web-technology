import { spawn } from "node:child_process";
import fs from "node:fs";
const SITE="/downloads/sahab-site", PORT=9377;
const data=JSON.parse(fs.readFileSync(SITE+"/data/services.json","utf8"));
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-order","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<60;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw 1;}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();ws.addEventListener("open",()=>res({send(m,q={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:q}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));ws.addEventListener("error",rej);ws.addEventListener("message",ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){const x=p.get(m.id);p.delete(m.id);m.error?x.no(new Error(JSON.stringify(m.error))):x.ok(m.result);}});});}
const ver=await waitPort();const b=await connect(ver.webSocketDebuggerUrl);
const {targetId}=await b.send("Target.createTarget",{url:"about:blank"});
const s=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await s.send("Page.enable");
await s.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await s.send("Page.navigate",{url:"file://"+SITE+"/order.html"});
await sleep(1000);
const ev=async(expr)=>(await s.send("Runtime.evaluate",{expression:expr,returnByValue:true,awaitPromise:true})).result.value;
let bad=0;
for(const svc of data.services){
  const r=await ev(`(()=>{const sel=document.getElementById('svc');sel.value=${JSON.stringify(svc.slug)};sel.dispatchEvent(new Event('change'));
    return {name:document.getElementById('sumName').textContent,price:document.getElementById('sumPrice').textContent,time:document.getElementById('sumTime').textContent,msg:document.getElementById('msgPreview').textContent};})()`);
  const expect=(svc.priceFrom?"من ":"")+svc.price+" ج.م"+(svc.unit||"");
  const okNum=r.msg.includes(String(svc.price)) && r.price.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d))===expect.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)) && r.name===svc.name;
  if(!okNum){bad++;console.log("MISMATCH",svc.slug,JSON.stringify({got:r.name+" | "+r.price,expect:svc.name+" | "+expect,msg:r.msg.split("\n")[1]}));}
}
console.log(bad===0?"ALL 18 OK — preview, summary and data match":"FAILURES: "+bad);
console.log("sample preview:", (await ev("document.getElementById('msgPreview').textContent")).split("\n").slice(0,3).join(" / "));
b.close?b.close():0; chrome.kill();

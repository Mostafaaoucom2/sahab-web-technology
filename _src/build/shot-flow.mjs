import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof", PORT=9393;
const BASE=process.env.BASE||"https://mostafaaoucom2.github.io/sahab-web-technology";
const EMAIL=process.env.EMAIL, PASS=process.env.PASS;
const SVC=process.env.SVC||"landing-page";
const NEED=process.env.NEED||"عندي محل ملابس وعايز صفحة تعريفية بسيطة فيها صور الشغل ورقم الواتساب.";
const WHEN=process.env.WHEN||"خلال أسبوعين";
const PHONE=process.env.PHONE||"01000000000";
fs.mkdirSync(OUT,{recursive:true});
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-flow-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));},close(){ws.close();}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const ver=await waitPort();
async function tab(){
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await sess.send("Page.enable"); await sess.send("Network.enable");
  await sess.send("Network.setCacheDisabled",{cacheDisabled:true});
  return sess;
}
const ev=(s,e)=>s.send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true}).then(r=>r.result.value);
async function shot(sess,w,h,name){
  await sess.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:2,mobile:w<800});
  await sleep(1200);
  const r=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
  fs.writeFileSync(`${OUT}/${name}.png`,Buffer.from(r.data,"base64"));
  return `${name}.png`;
}
const s=await tab();
await s.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:2,mobile:false});
await s.send("Page.navigate",{url:`${BASE}/login.html?next=account`});
await sleep(2500);
await ev(s,`(()=>{const e=document.getElementById('si-email'),p=document.getElementById('si-pass');
 e.value=${JSON.stringify(EMAIL)};e.dispatchEvent(new Event('input',{bubbles:true}));
 p.value=${JSON.stringify(PASS)};p.dispatchEvent(new Event('input',{bubbles:true}));
 document.getElementById('signinForm').requestSubmit();return 1})()`);
await sleep(5000);
console.log("after login:",await ev(s,"location.pathname"));
await s.send("Page.navigate",{url:`${BASE}/order.html`});
await sleep(2500);
const fill=await ev(s,`(()=>{
 const set=(id,v)=>{const el=document.getElementById(id);if(!el)return id+'?';el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return 1};
 const svc=document.getElementById('svc'); svc.value=${JSON.stringify(SVC)}; svc.dispatchEvent(new Event('change'));
 set('need',${JSON.stringify(NEED)}); set('phone',${JSON.stringify(PHONE)}); set('when',${JSON.stringify(WHEN)});
 const t=document.getElementById('acceptTerms'); if(t){t.checked=true;t.dispatchEvent(new Event('change',{bubbles:true}));}
 const b=document.querySelector('#orderForm button[type=submit]');
 return JSON.stringify({svc:svc.value,need:document.getElementById('need').value.length,disabled:b?b.disabled:'nobtn'});
})()`);
console.log("form:",fill);
await sleep(800);
await ev(s,`(()=>{document.getElementById('orderForm').requestSubmit();return 1})()`);
await sleep(6000);
console.log("orderbar:",await ev(s,"(document.querySelector('.orderbar')||{}).textContent"));
await s.send("Page.navigate",{url:`${BASE}/account.html`});
await sleep(5000);
console.log("account:",await ev(s,`JSON.stringify({cards:document.querySelectorAll('.ordercard').length,note:(document.getElementById('ordersNote')||{}).textContent,first:(document.querySelector('.ordercard')||{}).innerText})`));
console.log("shot:",await shot(s,1440,900,"account-1440"));
console.log("shot:",await shot(s,390,844,"account-390"));
chrome.kill();

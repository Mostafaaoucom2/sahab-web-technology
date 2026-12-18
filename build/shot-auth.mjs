import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof", PORT=9391;
const BASE=process.env.BASE||"https://mostafaaoucom2.github.io/sahab-web-technology";
const EMAIL=process.env.EMAIL, PASS=process.env.PASS, NEXT=process.env.NEXT||"account";
const W=Number(process.env.W||1440), H=Number(process.env.H||900), TAG=process.env.TAG||NEXT;
fs.mkdirSync(OUT,{recursive:true});
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-auth-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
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
const ev=async(e)=>(await sess.send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true})).result.value;
await sess.send("Page.enable");
await sess.send("Network.enable");
await sess.send("Network.enable");
await sess.send("Network.setCacheDisabled",{cacheDisabled:true});
await sess.send("Emulation.setDeviceMetricsOverride",{width:W,height:H,deviceScaleFactor:2,mobile:W<800});
await sess.send("Page.navigate",{url:`${BASE}/login.html?next=${NEXT}`});
await sleep(2500);
await ev(`(()=>{document.querySelector('[data-tab="signin"]')&&document.querySelector('[data-tab="signin"]').click();
 const e=document.getElementById('si-email'),p=document.getElementById('si-pass');
 e.value=${JSON.stringify(EMAIL)};e.dispatchEvent(new Event('input',{bubbles:true}));
 p.value=${JSON.stringify(PASS)};p.dispatchEvent(new Event('input',{bubbles:true}));
 document.getElementById('signinForm').requestSubmit();return 1})()`);
await sleep(6000);
if(process.env.THROTTLE){
  await sess.send("Network.emulateNetworkConditions",{offline:false,latency:1600,downloadThroughput:45000,uploadThroughput:30000});
  await sess.send("Page.navigate",{url:`${BASE}/account.html?t=${Date.now()}`});
  await sleep(1100);
  const sk=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
  fs.writeFileSync(`${OUT}/skel-${process.env.TAG}.png`,Buffer.from(sk.data,"base64"));
  console.log("skel shot saved");
  await sess.send("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await sleep(3500);
}
const state=await ev(`JSON.stringify({url:location.pathname,guard:document.getElementById('authGuard')?document.getElementById('authGuard').hidden:null,body:document.getElementById('accountBody')?document.getElementById('accountBody').hidden:null,note:(document.getElementById('ordersNote')||{}).textContent,cards:document.querySelectorAll('.ordercard').length,msg:(document.getElementById('si-msg')||{}).textContent})`);
console.log(TAG,state);
if(process.env.SCROLL){await ev("window.scrollTo(0,"+Number(process.env.SCROLL)+")");await sleep(900);}
const shot=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
fs.writeFileSync(`${OUT}/${TAG}.png`,Buffer.from(shot.data,"base64"));
chrome.kill();

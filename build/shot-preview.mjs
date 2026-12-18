import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof";
const shots=[
 {tag:"before-1440",url:"file:///downloads/sahab-site/index.html",w:1440,h:900,d:1,m:false},
 {tag:"after-1440",url:"file:///downloads/sahab-site/preview/clean.html",w:1440,h:900,d:1,m:false},
 {tag:"before-390",url:"file:///downloads/sahab-site/index.html",w:390,h:844,d:2,m:true},
 {tag:"after-390",url:"file:///downloads/sahab-site/preview/clean.html",w:390,h:844,d:2,m:true},
];
const PORT=9399;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage",
 "--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader",
 "--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-pv-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
for(const s of shots){
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const c=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride",{width:s.w,height:s.h,deviceScaleFactor:s.d,mobile:s.m});
  await c.send("Page.navigate",{url:s.url});
  for(let i=0;i<100;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sleep(1800);
  // scroll through so every reveal fires, then back to top
  await c.send("Runtime.evaluate",{expression:`(async()=>{const H=document.documentElement.scrollHeight;for(let y=0;y<H;y+=400){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}window.scrollTo(0,0);await new Promise(r=>setTimeout(r,400));return H;})()`,awaitPromise:true,returnByValue:true});
  await c.send("Runtime.evaluate",{expression:"document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in'));'ok'",returnByValue:true});
  await sleep(700);
  const dim=await c.send("Runtime.evaluate",{expression:"JSON.stringify({h:document.documentElement.scrollHeight})",returnByValue:true});
  const h=JSON.parse(dim.result.value).h;
  const res=await c.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width:s.w,height:Math.min(h,7000),scale:1}});
  fs.writeFileSync(`${OUT}/pv-${s.tag}.png`,Buffer.from(res.data,"base64"));
  console.log(s.tag,"height",h,"bytes",Buffer.from(res.data,"base64").length);
  await c.send("Page.close").catch(()=>{});
}
chrome.kill();console.log("done");

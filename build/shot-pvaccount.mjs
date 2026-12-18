import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof", URL="file:///downloads/sahab-site/preview/account.html";
const PORT=9441;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-pa-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
for (const [w,h,m,tag] of [[1440,1000,false,"1440"],[390,844,true,"390"]]) {
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const c=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:m});
  await c.send("Page.navigate",{url:URL});
  for(let i=0;i<100;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sleep(1800);
  await c.send("Runtime.evaluate",{expression:"document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in'));'ok'",returnByValue:true});
  await sleep(400);
  for (const theme of ["dark","light"]) {
    await c.send("Runtime.evaluate",{expression:`document.documentElement.setAttribute('data-theme','${theme}');'ok'`,returnByValue:true});
    await sleep(500);
    const dim=await c.send("Runtime.evaluate",{expression:"JSON.stringify({h:document.documentElement.scrollHeight})",returnByValue:true});
    const H=JSON.parse(dim.result.value).h;
    const r=await c.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:true,clip:{x:0,y:0,width:w,height:Math.min(H,5000),scale:1}});
    const name=`pvacct-${theme}-${tag}`;
    fs.writeFileSync(`${OUT}/${name}.png`,Buffer.from(r.data,"base64"));
    console.log("shot",name,H);
  }
  await c.send("Page.close").catch(()=>{});
}
chrome.kill();

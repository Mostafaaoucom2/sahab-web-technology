import { spawn } from "node:child_process";
import fs from "node:fs";
const SITE="/downloads/sahab-site", OUT="/downloads/hero-lab", PORT=9366;
const pages=process.env.ONLY?process.env.ONLY.split(","):["index"];
const views=[{tag:"1440",width:1440,height:900,dsf:1,mobile:false},{tag:"390",width:390,height:844,dsf:2,mobile:true}];
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage",
 "--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader",
 "--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-idx-1797536354.4654403","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));},close(){ws.close();}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const ver=await waitPort();
for(const p of pages){for(const v of views){
 const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
 const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
 await sess.send("Page.enable");
 await sess.send("Network.enable");
 await sess.send("Network.setCacheDisabled",{cacheDisabled:true});
 await sess.send("Emulation.setDeviceMetricsOverride",{width:v.width,height:v.height,deviceScaleFactor:v.dsf,mobile:v.mobile});
 await sess.send("Page.navigate",{url:(process.env.BASE?process.env.BASE+"/"+p+".html":"file://"+SITE+"/"+p+".html")});
 for(let i=0;i<80;i++){const r=await sess.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
 const diag=await sess.send("Runtime.evaluate",{expression:"(async()=>{await document.fonts.ready;await new Promise(r=>setTimeout(r,1400));const c=document.querySelector('canvas');let gl='none';try{gl=c?(c.getContext('webgl')?'webgl':'2d-or-null'):'no-canvas'}catch(e){gl='err'}return JSON.stringify({gl,scrollH:document.documentElement.scrollHeight,vh:innerHeight})})()",awaitPromise:true,returnByValue:true});
 const res=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
 fs.writeFileSync(`${OUT}/idx-${p.replace(/\//g,"-")}-${v.tag}.png`,Buffer.from(res.data,"base64"));
 console.log(p,v.tag,diag.result.value,Buffer.from(res.data,"base64").length);
 await sess.send("Page.close").catch(()=>{});
}}
chrome.kill();console.log("done");

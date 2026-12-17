import { spawn } from "node:child_process";
import fs from "node:fs";
const SITE="/downloads/sahab-site", OUT="/downloads/hero-lab", PORT=9371;
const V=(process.env.VIEWS||"360x640,390x844,430x932").split(",").map(x=>{const [w,h]=x.split("x").map(Number);return {tag:String(w),width:w,height:h,dsf:2,mobile:w<800};});
const views=V;
const LANG=process.env.LANGX||"";
const SUF=process.env.THEME2||"";
const theme=process.env.THEME||"dark";
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage",
 "--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader",
 "--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-menu-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));},close(){ws.close();}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const ver=await waitPort();
const DIAG=`(()=>{
 const p=document.querySelector('.header__menu .panel');
 if(!p) return JSON.stringify({err:'no panel'});
 const items=[...p.querySelectorAll('.panel__links a, .panel-wa, .panel__tools > *')];
 const R=items.map(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);
  return {t:(e.textContent||'').trim().slice(0,22),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
   lh:Math.round(parseFloat(cs.lineHeight)||0),fs:Math.round(parseFloat(cs.fontSize)||0),
   over:e.scrollWidth-e.clientWidth, vscroll:e.scrollHeight-e.clientHeight};});
 let overlaps=[];
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];
  if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h)overlaps.push(a.t+' | '+b.t);}
 const pr=p.getBoundingClientRect();
 return JSON.stringify({panel:{x:Math.round(pr.x),y:Math.round(pr.y),w:Math.round(pr.width),h:Math.round(pr.height),
  innerScroll:p.scrollHeight-p.clientHeight},vw:innerWidth,vh:innerHeight,
  bodyScroll:document.documentElement.scrollHeight-innerHeight,items:R,overlaps});
})()`;
for(const v of views){
 const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
 const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
 await sess.send("Page.enable");
 await sess.send("Network.enable");
 await sess.send("Network.setCacheDisabled",{cacheDisabled:true});
 await sess.send("Emulation.setDeviceMetricsOverride",{width:v.width,height:v.height,deviceScaleFactor:v.dsf,mobile:v.mobile});
 await sess.send("Page.navigate",{url:(process.env.BASE?process.env.BASE+"/"+(LANG?LANG+"/":"")+"index.html":"file://"+SITE+"/"+(LANG?LANG+"/":"")+"index.html")});
 for(let i=0;i<80;i++){const r=await sess.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
 await sess.send("Runtime.evaluate",{expression:`(async()=>{await document.fonts.ready;${theme==="light"?"document.documentElement.setAttribute('data-theme','light');":""}
   document.querySelector('.header__menu').open=true;await new Promise(r=>setTimeout(r,1200));return 1})()`,awaitPromise:true,returnByValue:true});
 const diag=await sess.send("Runtime.evaluate",{expression:DIAG,returnByValue:true});
 const res=await sess.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
 const f=`${OUT}/menu-${theme}-${v.tag}${SUF}.png`;
 fs.writeFileSync(f,Buffer.from(res.data,"base64"));
 console.log("==",v.tag,theme,diag.result.value);
 await sess.send("Page.close").catch(()=>{});
}
chrome.kill();console.log("done");

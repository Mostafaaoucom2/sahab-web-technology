import { spawn } from "node:child_process";
const PORT=9405;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-dbg-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
for(const [tag,url] of [["before","file:///downloads/sahab-site/index.html"],["after","file:///downloads/sahab-site/preview/clean.html"]]){
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const c=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await c.send("Page.navigate",{url});
  for(let i=0;i<80;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sleep(900);
  const r=await c.send("Runtime.evaluate",{expression:`(()=>{const cs=[...document.querySelectorAll('#homeGrid > .card')].slice(0,4).map((e,i)=>{const s=getComputedStyle(e);return {i,h:Math.round(e.offsetHeight),minH:s.minHeight,row:s.gridRow,just:s.justifyContent,ph:Math.round((e.querySelector('p')||{offsetHeight:0}).offsetHeight)}});const g=getComputedStyle(document.getElementById('homeGrid'));return JSON.stringify({cards:cs,grid:{cols:g.gridTemplateColumns,autoRows:g.gridAutoRows,align:g.alignItems}});})()`,returnByValue:true});
  console.log(tag,r.result.value);
  await c.send("Page.close").catch(()=>{});
}
chrome.kill();

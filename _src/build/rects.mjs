import { spawn } from "node:child_process";
const PORT=9401;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-rc-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
for(const [tag,url,w,h,m] of [["before","file:///downloads/sahab-site/index.html",1440,900,false],["after","file:///downloads/sahab-site/preview/clean.html",1440,900,false],["before","file:///downloads/sahab-site/index.html",390,844,true],["after","file:///downloads/sahab-site/preview/clean.html",390,844,true]]){
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const c=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:m});
  await c.send("Page.navigate",{url});
  for(let i=0;i<100;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sleep(1200);
  await c.send("Runtime.evaluate",{expression:`(async()=>{const H=document.documentElement.scrollHeight;for(let y=0;y<H;y+=400){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,50));}window.scrollTo(0,0);await new Promise(r=>setTimeout(r,300));})()`,awaitPromise:true});
  const r=await c.send("Runtime.evaluate",{expression:`(()=>{const g=document.getElementById('homeGrid').getBoundingClientRect();return JSON.stringify({top:Math.round(g.top+window.scrollY),h:Math.round(g.height),w:Math.round(g.width)});})()`,returnByValue:true});
  console.log(tag,w,r.result.value);
  await c.send("Page.close").catch(()=>{});
}
chrome.kill();

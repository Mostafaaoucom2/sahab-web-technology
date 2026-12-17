import { spawn } from "node:child_process";
const PORT=9377;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-perf","about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const pending=new Map();
 ws.addEventListener("open",()=>res({send(m,p={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:p}));
  return new Promise((ok,no)=>pending.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",(ev)=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);
  msg.error?p.no(new Error(JSON.stringify(msg.error))):p.ok(msg.result);}});});}
const ver=await waitPort();
for (const v of [{tag:"390-4x",w:390,h:844,m:true},{tag:"1440",w:1440,h:900,m:false}]) {
  const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
  const sess=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
  await sess.send("Page.enable");
  await sess.send("Emulation.setDeviceMetricsOverride",{width:v.w,height:v.h,deviceScaleFactor:v.m?2:1,mobile:v.m});
  if (v.m) await sess.send("Emulation.setCPUThrottlingRate",{rate:4});
  await sess.send("Page.navigate",{url:"https://mostafaaoucom2.github.io/sahab-web-technology/"});
  for(let i=0;i<120;i++){const r=await sess.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
  await sleep(2500);
  const r=await sess.send("Runtime.evaluate",{expression:`(async()=>{
    const nav=performance.getEntriesByType('navigation')[0]||{};
    const lcp=performance.getEntriesByType('largest-contentful-paint').slice(-1)[0];
    const fcp=performance.getEntriesByName('first-contentful-paint')[0];
    const cv=document.getElementById('heroShader');
    let frames=0,t0=performance.now();
    await new Promise(res=>{function f(){frames++;if(performance.now()-t0<2000)requestAnimationFrame(f);else res();}requestAnimationFrame(f);});
    const fps=Math.round(frames/((performance.now()-t0)/1000));
    return JSON.stringify({dcl:Math.round(nav.domContentLoadedEventEnd||0),load:Math.round(nav.loadEventEnd||0),fcp:Math.round(fcp?fcp.startTime:0),lcp:Math.round(lcp?lcp.startTime:0),canvas:cv?cv.width+'x'+cv.height:'none',rafFps:fps});
  })()`,awaitPromise:true,returnByValue:true});
  console.log(v.tag, r.result.value);
  await sess.send("Page.close").catch(()=>{});
}
chrome.kill();

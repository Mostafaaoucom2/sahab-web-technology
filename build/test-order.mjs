import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof", BASE="http://127.0.0.1:8099";
const EMAIL=process.env.TE, PW=process.env.TP, OID=process.env.OID;
const PORT=9451;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-to-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitPort(){for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)return await r.json();}catch(e){}await sleep(250);}throw new Error("no chrome");}
function connect(url){return new Promise((res,rej)=>{const ws=new WebSocket(url);let id=0;const p=new Map();
 ws.addEventListener("open",()=>res({send(m,pr={}){const mid=++id;ws.send(JSON.stringify({id:mid,method:m,params:pr}));return new Promise((ok,no)=>p.set(mid,{ok,no}));}}));
 ws.addEventListener("error",rej);
 ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.id&&p.has(msg.id)){const q=p.get(msg.id);p.delete(msg.id);msg.error?q.no(new Error(JSON.stringify(msg.error))):q.ok(msg.result);}});});}
const ver=await waitPort();
const {targetId}=await (await connect(ver.webSocketDebuggerUrl)).send("Target.createTarget",{url:"about:blank"});
const c=await connect(ver.webSocketDebuggerUrl.replace(/\/devtools\/browser\/.*/,"/devtools/page/"+targetId));
await c.send("Page.enable");
await c.send("Page.addScriptToEvaluateOnNewDocument",{source:"window.print=function(){};"});
async function view(w,h,m){await c.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:m});}
async function go(url){await c.send("Page.navigate",{url});for(let i=0;i<120;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}await sleep(2200);}
async function js(e){const r=await c.send("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true});return r.result.value;}
async function shot(n){const r=await c.send("Page.captureScreenshot",{format:"png",fromSurface:true});fs.writeFileSync(`${OUT}/${n}.png`,Buffer.from(r.data,"base64"));console.log("shot",n);}
await view(1280,1000,false);
await go(`${BASE}/login.html?next=account`);
await js(`(async()=>{document.getElementById('si-email').value=${JSON.stringify(EMAIL)};document.getElementById('si-pass').value=${JSON.stringify(PW)};document.getElementById('signinForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(4000);
console.log("path:",await js("location.pathname"));
await shot("od-account-with-buttons");
await go(`${BASE}/order-detail.html?order=${OID}`);
console.log("detail body hidden:",await js("document.getElementById('orderBody').hidden"), "text:", (await js("document.getElementById('orderCard').innerText")||"").slice(0,120).replace(/\n/g," | "));
await shot("od-detail-1280");
await view(390,844,true); await sleep(600); await shot("od-detail-390");
await view(1280,1000,false);
await go(`${BASE}/order-print.html?order=${OID}`);
console.log("print title:",await js("document.getElementById('p-title').textContent"), "| price:", await js("document.getElementById('p-price').textContent"));
const pdf=await c.send("Page.printToPDF",{printBackground:true,preferCSSPageSize:true,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0});
fs.writeFileSync(`${OUT}/order-real.pdf`,Buffer.from(pdf.data,"base64"));
console.log("pdf bytes",fs.statSync(`${OUT}/order-real.pdf`).size);
chrome.kill();

import { spawn } from "node:child_process";
import fs from "node:fs";
const PORT=9431, SRC=process.env.SRC||"file:///downloads/sahab-site/preview/order-pdf.html", OUT=process.env.OUT||"/downloads/sahab-proof/order-sample.pdf";
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-pdf-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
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
await c.send("Page.navigate",{url:SRC});
for(let i=0;i<100;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}
await c.send("Runtime.evaluate",{expression:"(async()=>{await document.fonts.ready;return document.fonts.size})()",awaitPromise:true,returnByValue:true});
await sleep(900);
const fonts=await c.send("Runtime.evaluate",{expression:"JSON.stringify([...document.fonts].map(f=>f.family+':'+f.status))",returnByValue:true});
console.log("fonts",fonts.result.value);
const r=await c.send("Page.printToPDF",{printBackground:true,preferCSSPageSize:true,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0});
fs.writeFileSync(OUT,Buffer.from(r.data,"base64"));
console.log("pdf",OUT,fs.statSync(OUT).size,"bytes");
chrome.kill();

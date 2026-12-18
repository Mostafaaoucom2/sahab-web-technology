import { spawn } from "node:child_process";
import fs from "node:fs";
const OUT="/downloads/sahab-proof", BASE="http://127.0.0.1:8099";
const EMAIL="iso.test.b.1797569@sahab-demo.test", OLD="IsoTest!2026xQ", NEW="NewIso!2026xQ9";
const PORT=9421;
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-sandbox","--hide-scrollbars","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--remote-debugging-port="+PORT,"--user-data-dir=/tmp/chrome-ta-"+Date.now(),"about:blank"],{stdio:["ignore","ignore","ignore"]});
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
await c.send("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
async function go(url){await c.send("Page.navigate",{url});for(let i=0;i<100;i++){const r=await c.send("Runtime.evaluate",{expression:"document.readyState",returnByValue:true});if(r.result.value==="complete")break;await sleep(100);}await sleep(1600);}
async function js(expr){const r=await c.send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true});return r.result.value;}
async function shot(name){const r=await c.send("Page.captureScreenshot",{format:"png",fromSurface:true});fs.writeFileSync(`${OUT}/${name}.png`,Buffer.from(r.data,"base64"));console.log("shot",name);}
await go(`${BASE}/login.html?next=account`);
await js(`(async()=>{document.getElementById('si-email').value=${JSON.stringify(EMAIL)};document.getElementById('si-pass').value=${JSON.stringify(OLD)};document.getElementById('signinForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(3500);
console.log("after signin path:", await js("location.pathname"));
await shot("auth-1-account");
await js(`(async()=>{document.getElementById('pw-cur').value='WrongPass!123';document.getElementById('pw-new').value=${JSON.stringify(NEW)};document.getElementById('pw-rep').value=${JSON.stringify(NEW)};document.getElementById('pwForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(2600);
console.log("wrong-current msg:", await js("document.getElementById('pw-msg').textContent"));
await shot("auth-2-wrong-current");
await js(`(async()=>{document.getElementById('pw-cur').value=${JSON.stringify(OLD)};document.getElementById('pw-new').value=${JSON.stringify(NEW)};document.getElementById('pw-rep').value=${JSON.stringify(NEW)};document.getElementById('pwForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(3200);
console.log("change msg:", await js("document.getElementById('pw-msg').textContent"));
await shot("auth-3-changed");
await js(`localStorage.clear();sessionStorage.clear();`);
await go(`${BASE}/login.html?next=account`);
await js(`(async()=>{document.getElementById('si-email').value=${JSON.stringify(EMAIL)};document.getElementById('si-pass').value=${JSON.stringify(NEW)};document.getElementById('signinForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(3500);
console.log("new-password signin path:", await js("location.pathname"));
await shot("auth-4-signed-in-new");
await go(`${BASE}/login.html`);
await js(`document.getElementById('forgotOpen').click()`);
await sleep(500);
await shot("auth-5-forgot-form");
await js(`(async()=>{document.getElementById('fp-email').value=${JSON.stringify(EMAIL)};document.getElementById('forgotForm').dispatchEvent(new Event('submit',{cancelable:true}));})()`);
await sleep(3200);
console.log("forgot msg:", await js("document.getElementById('fp-msg').textContent"));
await shot("auth-6-forgot-sent");
chrome.kill();

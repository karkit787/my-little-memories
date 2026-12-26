import { mkdir,writeFile } from 'node:fs/promises';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pages=await (await fetch('http://localhost:9333/json')).json();
const page=pages.find(p=>p.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}});
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,m=>m.error?reject(m.error):resolve(m.result));ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const click=async expression=>{await evaluate(`(${expression}).click()`);await sleep(650);};
const dir='artifacts/font-verification';await mkdir(dir,{recursive:true});
const shot=async name=>{await sleep(350);const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(dir+'/'+name+'.png',Buffer.from(data,'base64'));};
const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
await send('Page.enable');
for(const [label,w,h] of [['desktop',1200,750],['mobile',390,1000]]){
  await size(w,h);await send('Page.navigate',{url:'file:///F:/personal/artifacts/font-comparison.html'});await sleep(500);await evaluate('document.fonts.ready.then(()=>true)');await shot('comparison-'+label);
}
for(const [label,w,h] of [['desktop',1280,800],['mobile',390,844]]){
  await size(w,h);await send('Page.navigate',{url:'http://localhost:3100/'});await sleep(1600);
  await evaluate("localStorage.setItem('lm-clock',JSON.stringify({mode:'frozen',timezone:'Asia/Singapore',anchor:Date.parse('2026-12-26T21:25:00+08:00'),started:0,rate:1}))");
  await send('Page.reload');await sleep(1200);await evaluate('document.fonts.ready.then(()=>true)');
  const actual=await evaluate("getComputedStyle(document.querySelector('h1')).fontFamily");
  if(!actual.includes('Galmuri11'))throw Error('Font not applied: '+actual);
  console.log('PASS',label,actual);
  const widths=await evaluate("(()=>{const ctx=document.createElement('canvas').getContext('2d');ctx.font='700 12px Galmuri11';return [...'0123456789'].map(d=>ctx.measureText(d).width);})()");
  console.log('Numeral advances at 12px',widths);
  await shot('bedroom-'+label);
  await click("[...document.querySelectorAll('header button')].find(b=>b.textContent==='21:25')");
  await shot('clock-'+label);
  await click("document.querySelector('.tos-tray button[aria-label=\"Return to Bedroom\"]')");
  await click("document.querySelector('button[aria-label=\"Open Tigerfy\"]')");
  await shot('tigerfy-'+label);
  await click("document.querySelector('.tos-start')");
  await shot('start-'+label);
  await click("[...document.querySelectorAll('.tos-start-menu button')].find(b=>b.textContent.includes('TigerTube'))");
  await sleep(800);await shot('tigertube-'+label);
  await click("document.querySelector('.tos-start')");
  await click("[...document.querySelectorAll('.tos-start-menu button')].find(b=>b.textContent.includes('Atmosphere Settings'))");
  await shot('weather-'+label);
  await click("document.querySelector('.tos-tray button[aria-label=\"Return to Bedroom\"]')");
  await click("[...document.querySelectorAll('header button')].find(b=>b.textContent==='Albums')");
  await click("document.querySelector('nav[aria-label=\"Album shelf index\"] button')");
  await shot('album-'+label);
  const overflow=await evaluate("document.documentElement.scrollWidth>innerWidth");
  if(overflow)throw Error('Page overflow '+label);
  console.log('PASS',label,'no page horizontal overflow');
}
ws.close();

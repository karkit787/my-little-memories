import {writeFile,mkdir} from 'node:fs/promises';
const pages=await (await fetch('http://127.0.0.1:9333/json')).json();
const page=pages.find(p=>p.type==='page'&&p.url.includes('3100'));
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}});
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
const evalJS=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await mkdir('artifacts/isometric-artwork',{recursive:true});
await send('Page.enable');
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://localhost:3100/'});
await sleep(1200);
await evalJS("(()=>{const s=document.querySelector('select[aria-label=\"Bedroom perspective\"]');s.value='isometric';s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()");
await sleep(900);
if(await evalJS("document.querySelector('canvas[data-perspective]')?.dataset.perspective")!=='isometric')throw Error('Perspective switch failed');
const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});await writeFile('artifacts/isometric-artwork/'+name+'.png',Buffer.from(r.data,'base64'));};
await shot('desktop');
const click=async (x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(500);};
await click(687,277);
if(!await evalJS("!!document.querySelector('[role=dialog]')"))throw Error('Isometric album did not open');
console.log('PASS album opens from projected spine');
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Return to Shelf'))?.click()");
await sleep(500);
await click(629,585);
if(!await evalJS("document.body.textContent.includes('Purring happily!')"))throw Error('Tiger pet failed');
console.log('PASS Tiger pet interaction');
await send('Page.navigate',{url:'http://localhost:3100/'});
await sleep(900);
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Night')?.click()");await sleep(500);await shot('night');
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Noon')?.click()");await sleep(500);
const monitor=await evalJS("(()=>{const c=document.querySelector('canvas[data-perspective]');const r=c.getBoundingClientRect(),m=JSON.parse(c.dataset.monitor);return {x:r.left+(m.x+m.width/2)*r.width/c.width,y:r.top+(m.y+m.height/2)*r.height/c.height}})()");
await send('Input.dispatchMouseEvent',{type:'mousePressed',...monitor,button:'left',clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseReleased',...monitor,button:'left',clickCount:1});
await sleep(700);
if(!await evalJS("!!document.querySelector('.tos')"))throw Error('Isometric monitor did not open TigerOS');
console.log('PASS monitor opens TigerOS');
await send('Page.navigate',{url:'http://localhost:3100/'});
await sleep(900);
if(await evalJS("document.querySelector('canvas[data-perspective]')?.dataset.perspective")!=='isometric')throw Error('Perspective preference did not persist');
console.log('PASS perspective preference persists');
await evalJS("localStorage.setItem('lm-atmosphere',JSON.stringify({weather:'Heavy rain',preset:'Cozy Rain',intensity:1,light:.65,animation:1,transition:5,lightning:false,reducedMotion:false}))");
await send('Page.navigate',{url:'http://localhost:3100/'});
await sleep(6500);
await shot('rain');
await evalJS("localStorage.removeItem('lm-atmosphere')");
await send('Page.navigate',{url:'http://localhost:3100/'});
await sleep(900);
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await sleep(800);await shot('mobile');
await evalJS("document.querySelector('.room-zoom')?.click()");
await sleep(700);
if(!await evalJS("document.querySelector('.room-pan-hint') && document.querySelector('.room-zoom')?.textContent==='Fit room'"))throw Error('Mobile zoom failed');
await shot('mobile-zoom');
await evalJS("document.querySelector('.room-zoom')?.click()");
await sleep(500);console.log('PASS mobile zoom and fit');
await evalJS("(()=>{const s=document.querySelector('select[aria-label=\"Bedroom perspective\"]');s.value='front';s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()");
await sleep(700);if(await evalJS("document.querySelector('canvas[data-perspective]')?.dataset.perspective")!=='front')throw Error('Front switch failed');await shot('front-mobile');console.log('PASS desktop and mobile perspective switching');
ws.close();







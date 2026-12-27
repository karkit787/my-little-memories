import {writeFile,mkdir} from 'node:fs/promises';
const pages=await (await fetch('http://127.0.0.1:9333/json')).json();
const page=pages.find(p=>p.type==='page'&&p.url.includes('3100'));
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}});
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const evalJS=async expression=>{
  for(let attempt=0;attempt<8;attempt++){
    const response=await send('Runtime.evaluate',{expression,returnByValue:true});
    if(response?.result&&!response.exceptionDetails)return response.result.value;
    await sleep(250);
  }
  throw Error('Evaluation failed: '+expression);
};
await mkdir('artifacts/isometric-pixel-art',{recursive:true});
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});
await sleep(2000);
await evalJS("localStorage.setItem('bedroom-perspective','front');localStorage.setItem('lm-atmosphere',JSON.stringify({weather:'Clear',preset:'Natural',intensity:.8,light:1,animation:1,transition:5,reducedMotion:true,lightning:false}));");
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});
await sleep(1800);
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Noon')?.click()");
await sleep(5000);
const screenshot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});await writeFile('artifacts/isometric-pixel-art/'+name+'.png',Buffer.from(r.data,'base64'));};
const perspective=async value=>{await evalJS("(()=>{const s=document.querySelector('select[aria-label=\"Bedroom perspective\"]');s.value="+JSON.stringify(value)+";s.dispatchEvent(new Event('change',{bubbles:true}));})()");await sleep(500);};
await perspective('front');await screenshot('front');
await perspective('isometric');await screenshot('isometric');
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Night')?.click()");await sleep(500);await screenshot('night');
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Noon')?.click()");await sleep(500);
await evalJS("localStorage.setItem('lm-atmosphere',JSON.stringify({weather:'Heavy rain',preset:'Cozy Rain',intensity:1,light:.7,animation:1,transition:5,reducedMotion:true,lightning:false}))");
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});await sleep(6500);await screenshot('rain');
await evalJS("localStorage.setItem('lm-atmosphere',JSON.stringify({weather:'Clear',preset:'Natural',intensity:.8,light:1,animation:1,transition:5,reducedMotion:true,lightning:false}))");
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});await sleep(6500);
console.log(await evalJS("document.querySelector('canvas[data-perspective]')?.dataset.perspective"));
for(const [name,query] of [['chair','action=floor-to-chair&progress=1&pose=sit'],['desk','action=chair-to-desktop&progress=1&pose=walk'],['jump','action=floor-to-chair&progress=.5'],['debug','progress=0&debug=1']]){
  await send('Page.navigate',{url:'http://localhost:3100/?'+query});await sleep(1600);await screenshot(name);
}
const spatial = await evalJS("(()=>{const c=document.querySelector('canvas[data-perspective]');return {hits:JSON.parse(c.dataset.spatialHitboxes),order:JSON.parse(c.dataset.spatialOrder)}})()");
if(!spatial?.hits.length||!spatial.order.length)throw Error('Spatial diagnostics missing');
await writeFile('artifacts/isometric-pixel-art/spatial-order.json',JSON.stringify(spatial.order,null,2));
const order=spatial.order.map(layer=>layer.id);
for(const [a,b] of [['chair-seat','chair-far-arm'],['chair-far-arm','chair-back'],['chair-back','chair-near-arm'],['desktop','keyboard'],['monitor-shelf','monitor']]){
  if(order.indexOf(a)<0||order.indexOf(a)>=order.indexOf(b))throw Error('Invalid component order: '+a+' / '+b);
}
console.log('PASS spatial component ordering');
const pointIn=(x,y,polygon)=>polygon.reduce((inside,a,i)=>{const b=polygon[(i+1)%polygon.length];return ((a.y>y)!==(b.y>y))&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x?!inside:inside;},false);
async function clickVisible(hit){
  let point;
  const cx=hit.x+hit.width/2,cy=hit.y+hit.height/2;
  let best=Infinity;
  for(let y=hit.y+2;y<hit.y+hit.height-1;y+=2)for(let x=hit.x+2;x<hit.x+hit.width-1;x+=2){
    const distance=(x-cx)**2+(y-cy)**2;
    if(distance>=best)continue;
    if((!hit.polygon||pointIn(x,y,hit.polygon))&&!hit.occludedBy?.some(poly=>pointIn(x,y,poly))){point={x,y};best=distance;}
  }
  if(!point)throw Error('No visible interaction area for '+hit.id);
  const rect=await evalJS("(()=>{const c=document.querySelector('canvas[data-perspective]'),r=c.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,cw:c.width,ch:c.height}})()");
  const pos={x:rect.x+point.x*rect.width/rect.cw,y:rect.y+point.y*rect.height/rect.ch};
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...pos,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...pos,button:'left',clickCount:1});
  await sleep(450);
}
const album=spatial.hits.find(h=>h.kind==='album');
if(!album)throw Error('Expected album fixture');
await clickVisible(album);
if(!await evalJS("!!document.querySelector('[role=dialog]')"))throw Error('Visible album did not open');
await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Return to Shelf'))?.click()");await sleep(500);
await clickVisible(spatial.hits.find(h=>h.kind==='cat'));
if(!await evalJS("document.body.textContent.includes('Purring happily!')"))throw Error('Tiger click failed');
await clickVisible(spatial.hits.find(h=>h.id==='computer-monitor'));
if(!await evalJS("!!document.querySelector('.tos')"))throw Error('Monitor click failed');
console.log('PASS visible album, Tiger, monitor interactions');
await send('Page.navigate',{url:'http://localhost:3100/?progress=0&debug=1&spatial=surfaces'});await sleep(1200);await screenshot('surfaces');
await send('Page.navigate',{url:'http://localhost:3100/?progress=0&debug=1&spatial=interactions'});await sleep(1200);await screenshot('interactions');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});await sleep(2200);await screenshot('mobile');
if(!await evalJS("document.documentElement.scrollWidth<=390 && document.querySelector('canvas[data-perspective]')?.dataset.perspective==='isometric'"))throw Error('Mobile layout failed');
await evalJS("document.querySelector('.room-zoom')?.click()");await sleep(900);await screenshot('mobile-zoom');
if(!await evalJS("!!document.querySelector('.room-pan-hint')"))throw Error('Mobile zoom failed');
console.log('PASS mobile fit and zoom');
ws.close();


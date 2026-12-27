const page=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(p=>p.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result?.value;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await evaluate("localStorage.setItem('bedroom-perspective','isometric')");
await send('Page.navigate',{url:'http://localhost:3100/?action=floor-to-chair&progress=.5&debug=1&spatial=interactions'});await sleep(1300);
const paw=()=>evaluate("JSON.stringify(JSON.parse(document.querySelector('canvas[data-perspective]').dataset.spatialHitboxes).find(h=>h.id==='tiger').polygon)");
const before=await paw();
for(const value of ['front','isometric']){
  await evaluate("(()=>{const s=document.querySelector('select[aria-label=\"Bedroom perspective\"]');s.value="+JSON.stringify(value)+";s.dispatchEvent(new Event('change',{bubbles:true}));})()");await sleep(500);
}
if(before!==await paw())throw Error('Jump snapshot moved during perspective switch');
console.log('PASS switching during airborne traversal preserves the Tiger anchor');
await evaluate("localStorage.removeItem('lm-atmosphere')");
await send('Page.navigate',{url:'http://localhost:3100/'});await sleep(1800);
const fps=await evaluate("new Promise(resolve=>{let start=performance.now(),frames=0;function tick(now){frames++;if(now-start>1500)resolve(Math.round(frames*1000/(now-start)));else requestAnimationFrame(tick);}requestAnimationFrame(tick);})");
console.log('Headless desktop frame sample:',fps,'fps');
ws.close();

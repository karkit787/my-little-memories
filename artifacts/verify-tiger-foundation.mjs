import {mkdir,writeFile} from 'node:fs/promises';
const page=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(p=>p.type==='page'&&p.url.includes('3100'));
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result?.value;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dir='artifacts/tiger-anatomy';await mkdir(dir,{recursive:true});
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});await sleep(1300);
await evaluate("localStorage.setItem('bedroom-perspective','isometric');localStorage.setItem('lm-atmosphere',JSON.stringify({weather:'Clear',preset:'Natural',intensity:.8,light:1,animation:1,transition:5,reducedMotion:true,lightning:false}))");
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});await sleep(1000);
await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Noon')?.click()");await sleep(5500);
const capture=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(dir+'/'+name+'.png',Buffer.from(data,'base64'));};
for(const [pose,frame] of [['standing',0],['walk',0],['walk',6],['sit',0],['loaf',0],['humanSit',0]]){
  await send('Page.navigate',{url:'http://localhost:3100/?progress=0&tigerPose='+pose+'&tigerFrame='+frame});await sleep(1250);
  if(await evaluate("document.querySelector('canvas[data-perspective]')?.dataset.perspective")!=='isometric')throw Error('Isometric scene not ready');
  await capture('foundation-room-'+pose+'-'+frame);
}
ws.close();

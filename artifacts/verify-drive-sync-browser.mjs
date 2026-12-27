import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=3114, debugPort=9344, base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'little-memories-drive-'));
const env={...process.env, DRIVE_IMAGE_FOLDER_ID:'images',DRIVE_VIDEO_FOLDER_ID:'videos',DRIVE_CLIENT_ID:'fixture',DRIVE_CLIENT_SECRET:'fixture',DRIVE_REFRESH_TOKEN:'fixture',UPSTASH_REDIS_REST_URL:'https://fixture-redis.example',UPSTASH_REDIS_REST_TOKEN:'fixture',DRIVE_WEBHOOK_URL:'',MEDIA_ACCESS_PASSWORD:'fixture-only'};
const server=spawn(process.execPath,['--require','./artifacts/drive-fetch-fixture.cjs','node_modules/next/dist/bin/next','start','-p',String(port)],{env,stdio:'ignore',windowsHide:true});
const browser=spawn(process.env.BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--no-sandbox','--no-first-run','--disable-background-networking','--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(fn){for(let i=0;i<150;i++){try{const result=await fn();if(result)return result;}catch{}await sleep(200);}throw Error('Timed out waiting for fixture');}
let ws;
try {
  await waitFor(async()=> (await fetch(base+'/api/albums',{signal:AbortSignal.timeout(1500)})).ok);
  console.log('Fixture server ready');
  assert.equal((await fetch(base+'/dev/artwork')).status,404);
  console.log('PASS development artwork showcase unavailable in production');
  const page=await waitFor(async()=> (await (await fetch('http://127.0.0.1:'+debugPort+'/json',{signal:AbortSignal.timeout(1500)})).json()).find(p=>p.type==='page'));
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP connection timed out')),5000);ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});ws.addEventListener('error',error=>{clearTimeout(timer);reject(error);},{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',event=>{const message=JSON.parse(event.data);if(pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const number=++id;const timer=setTimeout(()=>{pending.delete(number);reject(Error('CDP command timed out: '+method));},15000);pending.set(number,message=>{clearTimeout(timer);if(message.error)reject(Error(message.error.message));else resolve(message.result);});ws.send(JSON.stringify({id:number,method,params}));});
  const evalJS=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:base});
  await waitFor(()=>evalJS("!!document.querySelector('canvas') && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 3')"));
  assert(await evalJS("(async()=> (await fetch('/api/media-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'fixture-only'})})).ok)()"));
  await send('Page.reload');
  await waitFor(()=>evalJS("!!document.querySelector('canvas') && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 3')"));
  await evalJS(`(()=>{const selector=document.querySelector('select[aria-label="Bedroom perspective"]');selector.value='isometric';selector.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await waitFor(()=>evalJS("document.querySelector('canvas[data-perspective]')?.dataset.perspective==='isometric'"));
  await evalJS(`(async()=>{
    const original=window.fetch.bind(window);
    const albums=await (await original('/api/albums')).json();
    window.fixtureVersion=0;
    window.fetch=async(input,options)=>{
      const url=String(input);
      if(url==='/api/drive/status')return Response.json({version:'fixture-'+window.fixtureVersion});
      if(url==='/api/albums' && window.fixtureVersion>0){
        const result=structuredClone(albums);
        result.push(...Array.from({length:5},(_,i)=>({...albums[0],id:'new-'+i,title:'New album '+i,photos:[]})));
        return Response.json(result);
      }
      return original(input,options);
    };
    window.roomCanvas=document.querySelector('canvas[data-perspective]');
    window.fixtureVersion=1;
    window.dispatchEvent(new Event('focus'));
  })()`);
  await waitFor(()=>evalJS("document.querySelector('.shelf-pagination')?.textContent.includes('1 / 4')"));
  assert(await evalJS("window.roomCanvas===document.querySelector('canvas[data-perspective]')"));
  console.log('PASS isometric bookshelf version update without remounting bedroom canvas');
  for(let pageNumber=2;pageNumber<=4;pageNumber++){
    await evalJS("document.querySelector('button[aria-label=\"Next shelf\"]')?.click()");
    await waitFor(()=>evalJS("document.querySelector('.shelf-pagination')?.textContent.includes('"+pageNumber+" / 4')"));
  }
  await sleep(650);
  // The first projected spine on the new overflow page is centred on its support.
  const point=await evalJS(`(()=>{const c=document.querySelector('canvas[data-perspective]'),r=c.getBoundingClientRect();const x=255+(50.5-16)*1.04,y=141+(50.5+16)*.52-51*1.04;return {x:r.x+x*r.width/c.width,y:r.y+y*r.height/c.height};})()`);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
  await sleep(350);
  console.log('Projected album hover:',await evalJS("document.querySelector('.pointer-events-none.fixed.z-30')?.textContent || ''"));
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  await waitFor(()=>evalJS("document.querySelector('[role=dialog]')?.textContent.includes('New album')"));
  console.log('PASS newly synchronised album opens from the isometric overflow page');
  await evalJS("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Return to Shelf'))?.click()");
  await waitFor(()=>evalJS("!document.querySelector('[role=dialog]')"));
  for(let pageNumber=3;pageNumber>=1;pageNumber--){
    await evalJS("document.querySelector('button[aria-label=\"Previous shelf\"]')?.click()");
    await waitFor(()=>evalJS("document.querySelector('.shelf-pagination')?.textContent.includes('"+pageNumber+" / 4')"));
  }
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await waitFor(()=>evalJS("document.documentElement.scrollWidth<=390 && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 4')")));
  console.log('PASS mobile isometric bookshelf layout after update');
  await evalJS(`(()=>{const selector=document.querySelector('select[aria-label="Bedroom perspective"]');selector.value='front';selector.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await waitFor(()=>evalJS("document.documentElement.scrollWidth<=390 && document.querySelector('canvas[data-perspective]')?.dataset.perspective==='front'"));
  console.log('PASS front-facing mobile bookshelf after synchronisation');
} finally {
  ws?.close();browser.kill();server.kill();
  await sleep(500);
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}



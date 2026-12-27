import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=3114, debugPort=9344, base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'little-memories-drive-'));
const env={...process.env, DRIVE_IMAGE_FOLDER_ID:'images',DRIVE_VIDEO_FOLDER_ID:'videos',DRIVE_CLIENT_ID:'fixture',DRIVE_CLIENT_SECRET:'fixture',DRIVE_REFRESH_TOKEN:'fixture',UPSTASH_REDIS_REST_URL:'https://fixture-redis.example',UPSTASH_REDIS_REST_TOKEN:'fixture',DRIVE_WEBHOOK_URL:'',MEDIA_ACCESS_PASSWORD:'fixture-only'};
const server=spawn(process.execPath,['--require','./artifacts/drive-fetch-fixture.cjs','node_modules/next/dist/bin/next','start','-p',String(port)],{env,stdio:'ignore',windowsHide:true});
const browser=spawn(process.env.BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port='+debugPort,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(fn){for(let i=0;i<150;i++){try{const result=await fn();if(result)return result;}catch{}await sleep(200);}throw Error('Timed out waiting for fixture');}
let ws;
try {
  await waitFor(async()=> (await fetch(base+'/api/albums',{signal:AbortSignal.timeout(1500)})).ok);
  console.log('Fixture server ready');
  const page=await waitFor(async()=> (await (await fetch('http://127.0.0.1:'+debugPort+'/json',{signal:AbortSignal.timeout(1500)})).json()).find(p=>p.type==='page'));
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP connection timed out')),5000);ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});ws.addEventListener('error',error=>{clearTimeout(timer);reject(error);},{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',event=>{const message=JSON.parse(event.data);if(pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const number=++id;const timer=setTimeout(()=>{pending.delete(number);reject(Error('CDP command timed out: '+method));},5000);pending.set(number,message=>{clearTimeout(timer);if(message.error)reject(Error(message.error.message));else resolve(message.result);});ws.send(JSON.stringify({id:number,method,params}));});
  const evalJS=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:base});
  await waitFor(()=>evalJS("!!document.querySelector('canvas') && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 3')"));
  assert(await evalJS("(async()=> (await fetch('/api/media-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'fixture-only'})})).ok)()"));
  await send('Page.reload');
  await waitFor(()=>evalJS("!!document.querySelector('canvas') && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 3')"));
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
    window.roomCanvas=document.querySelector('canvas');
    window.fixtureVersion=1;
    window.dispatchEvent(new Event('focus'));
  })()`);
  await waitFor(()=>evalJS("document.querySelector('.shelf-pagination')?.textContent.includes('1 / 4')"));
  assert(await evalJS("window.roomCanvas===document.querySelector('canvas')"));
  console.log('PASS desktop bookshelf version update without remounting bedroom canvas');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await waitFor(()=>evalJS("document.documentElement.scrollWidth<=390 && document.querySelector('.shelf-pagination')?.textContent.includes('1 / 4')")));
  console.log('PASS mobile bookshelf layout after update');
} finally {
  ws?.close();browser.kill();server.kill();
  await sleep(500);
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}

/* eslint-disable @typescript-eslint/no-require-imports -- local browser regression and capture. */
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port=9341;
const profile=path.join(os.tmpdir(),`little-memories-live-avatar-check-${process.pid}`);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const directory=path.join(__dirname,'avatar-live');
fs.mkdirSync(directory,{recursive:true});
async function main(){
  const browser=spawn(edge,['--headless','--disable-gpu','--no-first-run',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'--window-size=1440,1600','http://localhost:3100/'],{windowsHide:true,stdio:'ignore'});
  let ws;
  try{
    let page;
    for(let i=0;i<80&&!page;i++){try{const pages=await(await fetch(`http://127.0.0.1:${port}/json`)).json();page=pages.find(p=>p.type==='page'&&p.url.includes('3100'));}catch{}if(!page)await sleep(250);}
    if(!page)throw Error('Browser debugging page not available');
    ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
    let id=0;const pending=new Map(),errors=[];
    ws.onmessage=event=>{const m=JSON.parse(event.data);if(pending.has(m.id)){const cb=pending.get(m.id);pending.delete(m.id);if(m.error)cb.reject(m.error);else cb.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
    const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result?.value;
    await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('little-memories-avatar',JSON.stringify({visible:true,mode:'manual',resumeAfterMs:30000}));localStorage.setItem('bedroom-perspective','front');"});
    await send('Page.navigate',{url:'http://localhost:3100/'});
    const snapshot=()=>evaluate("JSON.parse(document.querySelector('canvas[data-perspective]').dataset.avatar||'null')");
    const until=async(predicate,label)=>{for(let i=0;i<160;i++){const state=await snapshot();if(state&&predicate(state))return state;await sleep(100);}throw Error(label+' '+JSON.stringify(await snapshot()));};
    const capture=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(directory,name+'.png'),Buffer.from(data,'base64'));};
    const clickAt=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(100);};
    const clickSelector=async selector=>{const rect=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await clickAt(rect.x,rect.y);};
    const switchView=async view=>{
      await evaluate(`(()=>{const e=document.querySelector('select[aria-label="Bedroom perspective"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(view)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      for(let i=0;i<60;i++){if(await evaluate("document.querySelector('canvas[data-perspective]').dataset.perspective")===view){await sleep(300);return;}await sleep(100);}
      const details=await evaluate(`(()=>{const e=document.querySelector('select[aria-label="Bedroom perspective"]'),k=Object.keys(e).find(x=>x.startsWith('__reactProps'));return {value:e.value,reactValue:e[k]?.value,local:localStorage.getItem('bedroom-perspective'),canvas:document.querySelector('canvas[data-perspective]').dataset.perspective};})()`);
      throw Error('Perspective failed: '+view+' '+JSON.stringify(details)+' '+errors.join(' '));
    };
    const command=async label=>{await clickSelector('.avatar-settings-toggle');const rect=await evaluate(`(()=>{const b=[...document.querySelectorAll('.avatar-settings-actions button')].find(b=>b.textContent===${JSON.stringify(label)});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await clickAt(rect.x,rect.y);};
    const clickFloor=async(x,y)=>{const rect=await evaluate(`(()=>{const c=document.querySelector('canvas[data-perspective]'),r=c.getBoundingClientRect();return {x:r.left+${x}*r.width/Number(c.dataset.logicalWidth),y:r.top+${y}*r.height/Number(c.dataset.logicalHeight)};})()`);await clickAt(rect.x,rect.y);};
    await until(s=>s.action==='idle','initial avatar');await evaluate('Math.random=()=>.95');await capture('standing-front');await switchView('isometric');await capture('standing-isometric');
    await switchView('front');await clickFloor(180,205);const moving=await until(s=>s.action==='walk','front click moves avatar');await capture('walking-front');await switchView('isometric');const switched=await snapshot();assert(switched.action==='walk'||switched.action==='idle');assert(Math.hypot(switched.position.x-moving.position.x,switched.position.depth-moving.position.depth)<30,'perspective switch keeps position');await capture('walking-isometric');await until(s=>s.action==='idle','finish walk');
    await command('Sit at desk');await until(s=>s.action==='typing','typing');await capture('typing-isometric');await switchView('front');await capture('typing-front');assert.equal((await snapshot()).support,'chairSeat');await until(s=>s.action==='mouse','mouse');await switchView('isometric');await capture('mouse-isometric');
    await command('Wave');await until(s=>s.support==='floor'&&s.action==='wave','stand and wave');await until(s=>s.action==='idle','wave completes');
    await command('Pet Tiger');await until(s=>s.action==='petTiger','pet Tiger');await capture('pet-isometric');await switchView('front');await capture('pet-front');await until(s=>s.action==='idle','release Tiger');
    await command('Tiger on lap');await until(s=>s.action==='lapTiger','lap');await capture('lap-front');await switchView('isometric');await capture('lap-isometric');await until(s=>s.action==='idle','release lap');
    await evaluate("document.querySelector('.avatar-settings-toggle').click()");await evaluate("document.querySelector('.avatar-settings-panel input[type=checkbox]').click()");await until(s=>!s.visible,'hide avatar');await capture('tiger-only');await evaluate("document.querySelector('.avatar-settings-panel input[type=checkbox]').click()");await until(s=>s.visible,'show avatar');
    await evaluate("(()=>{const e=document.querySelector('.avatar-settings-panel select');e.value='autonomous';e.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.avatar-settings-toggle').click();})()");await until(s=>s.mode==='autonomous'&&s.action!=='idle','autonomous routine');await capture('autonomous-isometric');
    await clickSelector('.avatar-settings-toggle');await evaluate("(()=>{const e=document.querySelector('.avatar-settings-panel select');e.value='manual';e.dispatchEvent(new Event('change',{bubbles:true}));})()");await until(s=>s.mode==='manual','manual mode');await clickSelector('.avatar-settings-toggle');
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Night').click()");await sleep(800);await capture('night-isometric');
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Weather').click()");
    for(let i=0;i<30&&!await evaluate("!![...document.querySelectorAll('button')].find(b=>b.textContent==='Cozy Rain')");i++)await sleep(150);
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Cozy Rain').click()");await sleep(300);
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Return to Bedroom').click()");await sleep(5500);await capture('rainy-isometric');
    // Mobile touch navigation uses exactly the same physical destination conversion.
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await sleep(400);
    const point=await evaluate("(()=>{const canvas=document.querySelector('canvas[data-perspective]'),r=canvas.getBoundingClientRect();return {x:r.left+286*r.width/canvas.width,y:r.top+333*r.height/canvas.height};})()");
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await until(s=>s.action==='walk'&&s.destination!==null,'mobile floor tap');await capture('mobile-walking');
    await until(s=>s.action==='idle','mobile destination arrival');
    assert.equal(errors.length,0,errors.join('\n'));console.log('PASS live navigation, perspective switching, desk, pet and lap interactions, avatar visibility and autonomy');
  }finally{ws?.close();browser.kill();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

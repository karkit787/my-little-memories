/* eslint-disable @typescript-eslint/no-require-imports -- local browser regression and capture. */
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port=9338;
const profile=path.join(os.tmpdir(),`little-memories-animation-check-${process.pid}`);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const directory=path.join(__dirname,'avatar-animations');
async function main(){
  const browser=spawn(edge,['--headless','--disable-gpu','--no-first-run',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'--window-size=1440,1600','http://localhost:3100/dev/avatar/animations'],{windowsHide:true,stdio:'ignore'});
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
    await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1600,deviceScaleFactor:1,mobile:false});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Page.navigate',{url:'http://localhost:3100/dev/avatar/animations'});await sleep(1700);
    assert.equal(await evaluate('document.querySelectorAll(".animation-room-canvas canvas").length'),2);
    const selection=async(action,direction='front')=>{await evaluate(`(()=>{const selects=document.querySelectorAll('.animation-controls select'); selects[0].value=${JSON.stringify(action)};selects[0].dispatchEvent(new Event('change',{bubbles:true}));})()`);await sleep(150);await evaluate(`(()=>{const select=document.querySelectorAll('.animation-controls select')[1];select.value=${JSON.stringify(direction)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`);await sleep(150);assert.equal(await evaluate("document.querySelector('.animation-controls select').value"),action);};
    async function step(times){for(let i=0;i<times;i++){await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Next frame').click()");await sleep(90);}}
    const capture=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(directory,name+'.png'),Buffer.from(data,'base64'));};
    await selection('walk','right');const before=await evaluate("document.querySelector('.animation-room-canvas canvas').toDataURL()");await step(1);const after=await evaluate("document.querySelector('.animation-room-canvas canvas').toDataURL()");assert.notEqual(before,after,'walking frame should change');await capture('walking-room');
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Play').click()");const playing=await evaluate("document.querySelector('.animation-timeline input').value");await sleep(380);assert.notEqual(await evaluate("document.querySelector('.animation-timeline input').value"),playing,'playback time must advance');await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Pause').click()");
    // Capture a live walking loop from both actual room canvases.
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Restart').click()");
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Play').click()");
    const recordings=[[],[]];
    for(let i=0;i<18;i++){
      const pictures=await evaluate("[...document.querySelectorAll('.animation-room-canvas canvas')].map(c=>c.toDataURL())");
      for(let v=0;v<2;v++)recordings[v].push(Buffer.from(pictures[v].split(',')[1],'base64'));
      await sleep(80);
    }
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Pause').click()");
    for(const [v,view] of ['front','isometric'].entries()){
      const images=await Promise.all(recordings[v].map(input=>sharp(input).removeAlpha().raw().toBuffer({resolveWithObject:true})));
      const {width,height,channels}=images[0].info;
      await sharp(Buffer.concat(images.map(image=>image.data)),{raw:{width,height:height*images.length,channels,pageHeight:height}}).gif({loop:0,delay:images.map(()=>80),dither:0,effort:3}).toFile(path.join(directory,`walking-room-${view}.gif`));
    }
    await evaluate("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Diagnostics')).querySelector('input').click()");
    for(const direction of ['front','front-right','right','rear-right','rear','rear-left','left','front-left']){
      await selection('walk',direction);
      const before=await evaluate("[...document.querySelectorAll('.animation-metrics')].map(p=>p.textContent)");
      assert(before[0].includes('scale 0.85x')&&before[1].includes('scale 1.00x'),direction);
      await step(1);
      const after=await evaluate("[...document.querySelectorAll('.animation-metrics')].map(p=>p.textContent)");
      assert.notDeepEqual(before,after,direction);
    }
    await capture('walking-diagnostics');
    await evaluate("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Diagnostics')).querySelector('input').click()");
    const studies=[['wave',2,'wave-room'],['glasses',2,'glasses-room'],['stretch',2,'stretch-room'],['sitDown',3,'seated-room'],['typing',1,'typing-room'],['mouse',1,'mouse-room'],['readAlbum',2,'reading-room'],['listenMusic',1,'music-room'],['sitTiger',0,'sit-tiger-room'],['petTiger',1,'pet-tiger-room'],['playTiger',1,'play-tiger-room'],['lapTiger',0,'lap-room']];
    for(const [action,steps,name] of studies){await selection(action);await step(steps);await capture(name);}
    await send('Emulation.setDeviceMetricsOverride',{width:2300,height:1700,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://localhost:3100/dev/avatar/scale'});await sleep(1800);
    assert.equal(await evaluate('document.querySelectorAll(".avatar-room canvas").length'),16);
    const bounds=await evaluate("(()=>{const s=[...document.querySelectorAll('.avatar-study-section')];const first=s[0].getBoundingClientRect(),last=s[3].getBoundingClientRect(),walk=s[4].getBoundingClientRect();return {comparison:{x:first.x,y:first.y,width:first.width,height:last.bottom-first.y},walk:{x:walk.x,y:walk.y,width:walk.width,height:walk.height}};})()");
    for(const [name,box] of Object.entries(bounds)){
      const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{...box,scale:1}});fs.writeFileSync(path.join(directory,`scale-${name}.png`),Buffer.from(data,'base64'));
    }
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS browser playback, frame stepping, action selection, both renderers and 13 room screenshots');
  }finally{ws?.close();browser.kill();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

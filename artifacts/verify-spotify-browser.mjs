import { mkdir,writeFile } from 'node:fs/promises';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pages=await (await fetch('http://localhost:9333/json')).json();
const page=pages.find(p=>p.type==='page'&&p.url.includes('3100'));
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}});
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,m=>m.error?reject(m.error):resolve(m.result));ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const click=async expression=>{const p=await evaluate(`(()=>{const e=${expression};if(!e)throw Error('missing button');e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1});await sleep(300);};
const assert=(value,label)=>{if(!value)throw Error(label);console.log('PASS',label);};
const dir='artifacts/spotify-verification';await mkdir(dir,{recursive:true});
const shot=async name=>{await sleep(350);const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(dir+'/'+name+'.png',Buffer.from(data,'base64'));};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://localhost:3100/'});await sleep(1400);
await click("document.querySelector('button[aria-label=\"Open Tigerfy\"]')");await sleep(650);
await click("document.querySelector('.tf-source-tabs button:nth-child(2)')");
assert(await evaluate("document.querySelector('.sp-panel').textContent.includes('Spotify setup is required')"),'Real unconfigured state');
assert(await evaluate("[...document.querySelectorAll('.sp-connect button')].find(b=>b.textContent==='Connect Spotify').disabled"),'OAuth button disabled without credentials');
await shot('disconnected-desktop');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await send('Page.navigate',{url:'http://localhost:3100/'});await sleep(1300);
await click("document.querySelector('button[aria-label=\"Open Tigerfy\"]')");await sleep(600);
await click("document.querySelector('.tf-source-tabs button:nth-child(2)')");
await shot('disconnected-mobile');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
// The fixture is injected only into this test browser, and never contacts Spotify.
const fixture=()=>{
  const nativeFetch=window.fetch.bind(window);
  const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#8fa8a2"/><circle cx="50" cy="50" r="28" fill="#f2d4a5"/><path d="M0 80L35 45 80 85 100 65V100H0" fill="#61836d"/></svg>');
  const track={id:'FixtureTrack',uri:'spotify:track:FixtureTrack',name:'Fixture track (simulated)',artists:[{name:'Verification artist'}],album:{name:'Verification album',images:[{url:image}]},duration_ms:180000,explicit:false};
  const playlist={id:'FixturePlaylist',uri:'spotify:playlist:FixturePlaylist',name:'Verification playlist',images:[{url:image}]};
  const device={id:'fixture-browser',name:'Little Memories — Tigerfy',type:'Computer',is_active:true,is_restricted:false,supports_volume:true,volume_percent:70};
  let connected=true,playing=false,position=0,selected=false,shuffle=false,repeat='off',instance=null;
  const register=value=>{instance=value;};
  window.fixtureStats={instances:0,commands:[]};
  const notify=()=>instance?.events.player_state_changed?.(selected?{paused:!playing,position,duration:180000,track_window:{current_track:track},disallows:{},shuffle,repeat_mode:repeat==='track'?2:repeat==='context'?1:0}:null);
  class Player{
    constructor(options){window.fixtureStats.instances++;this.options=options;this.events={};register(this);}
    addListener(event,cb){this.events[event]=cb;return true;}
    connect(){this.options.getOAuthToken(()=>{});setTimeout(()=>this.events.ready?.({device_id:device.id}),50);return Promise.resolve(true);}
    activateElement(){return Promise.resolve();}
    disconnect(){playing=false;notify();}
    pause(){playing=false;notify();return Promise.resolve();}
    resume(){playing=true;notify();return Promise.resolve();}
    setVolume(){return Promise.resolve();}
    getCurrentState(){return Promise.resolve(null);}
  }
  window.Spotify={Player};
  window.fetch=async(input,init)=>{
    const url=new URL(typeof input==='string'?input:input.url,location.origin);
    if(!url.pathname.startsWith('/api/spotify/'))return nativeFetch(input,init);
    const action=url.pathname.split('/').at(-1);
    const body=init?.body?JSON.parse(init.body):{};
    window.fixtureStats.commands.push(action);
    switch(action){
      case 'status':return Response.json({configured:true,connected,origin:location.origin});
      case 'profile':return Response.json({id:'FixtureUser',display_name:'Verification account'});
      case 'token':return Response.json({accessToken:'fixture-only'});
      case 'devices':return Response.json({devices:[device]});
      case 'playlists':return Response.json({items:[playlist],next:null});
      case 'playlist':return Response.json({items:[{item:track}],next:null});
      case 'recent':case 'saved':return Response.json({items:[{track}],next:null});
      case 'search':return Response.json({tracks:{items:[track],next:null}});
      case 'playback':return Response.json(selected?{item:track,device,is_playing:playing,progress_ms:position,shuffle_state:shuffle,repeat_state:repeat,actions:{disallows:{}}}:null);
      case 'play':selected=true;playing=true;notify();break;
      case 'pause':playing=false;notify();break;
      case 'seek':position=body.position;notify();break;
      case 'shuffle':shuffle=body.state;notify();break;
      case 'repeat':repeat=body.state;notify();break;
      case 'disconnect':connected=false;playing=false;notify();break;
    }
    return Response.json(null);
  };
};
await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fixture.toString()+')()'});
await send('Page.navigate',{url:'http://localhost:3100/?spotify=connected'});await sleep(2000);
assert(await evaluate("document.querySelector('.sp-account').textContent.includes('Verification account')"),'OAuth-return navigation and fixture account UI');
assert(await evaluate("document.querySelector('.sp-results').textContent.includes('Verification playlist')"),'Playlist browser');
await shot('simulated-connected');
assert(await evaluate("document.querySelector('.sp-device').textContent.includes('Browser player ready')"),'Browser SDK readies automatically');
assert(await evaluate("document.querySelector('[aria-label=\"Spotify playback device\"]').value==='fixture-browser'"),'Browser selected by default');
assert(await evaluate("window.fixtureStats.instances===1&&!window.fixtureStats.commands.includes('play')&&!window.fixtureStats.commands.includes('transfer')"),'Automatic device setup waits for explicit playback');
await click("document.querySelector('.sp-results .sp-row-title')");
await sleep(300);
assert(await evaluate("document.querySelector('.sp-results').textContent.includes('Fixture track')"),'Current playlist items endpoint');
await click("document.querySelector('.sp-results button[aria-label^=Play]')");
await sleep(350);
assert(await evaluate("!!document.querySelector('button[aria-label=\"Pause Spotify\"]')"),'Simulated track playback state');
await click("[...document.querySelectorAll('.sp-panel .tf-controls button')].find(b=>b.textContent==='Shuffle')");
assert(await evaluate("[...document.querySelectorAll('.sp-panel .tf-controls button')].find(b=>b.textContent==='Shuffle').getAttribute('aria-pressed')==='true'"),'Simulated shuffle control');
await click("[...document.querySelectorAll('.sp-panel .tf-controls button')].find(b=>b.textContent.startsWith('Repeat:'))");
assert(await evaluate("document.querySelector('.sp-panel .tf-controls').textContent.includes('Repeat: context')"),'Simulated repeat control');
await shot('simulated-playing');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(450);await shot('simulated-mobile');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});await sleep(450);
await click("document.querySelector('.tos-window[aria-label=Tigerfy] button[aria-label=Close]')");
assert(await evaluate("!!document.querySelector('.tos-taskbar .sp-compact')"),'Taskbar player survives closed window');
await click("document.querySelector('.tos-tray button[aria-label=\"Return to Bedroom\"]')");await sleep(650);
assert(await evaluate("!!document.querySelector('.bedroom-music button[aria-label=\"Pause Spotify music\"]')"),'Bedroom player survives desktop exit');
await shot('simulated-bedroom');
await click("document.querySelector('.bedroom-music button[aria-label=\"Pause Spotify music\"]')");
assert(await evaluate("!!document.querySelector('.bedroom-music button[aria-label=\"Resume Spotify music\"]')"),'Bedroom pause controls provider');
await click("document.querySelector('button[aria-label=\"Open Tigerfy\"]')");await sleep(650);
assert(await evaluate("window.fixtureStats.instances===1"),'One SDK instance across reopening');
await click("document.querySelector('.sp-panel button[aria-label=\"Play Spotify\"]')");
await click("document.querySelector('.tf-source-tabs button:first-child')");
await evaluate(`(()=>{const n=8000*8,buffer=new ArrayBuffer(44+n*2),d=new DataView(buffer);const str=(p,s)=>[...s].forEach((c,i)=>d.setUint8(p+i,c.charCodeAt(0)));str(0,'RIFF');d.setUint32(4,36+n*2,true);str(8,'WAVE');str(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,n*2,true);const dt=new DataTransfer();dt.items.add(new File([buffer],'Verification silence.wav',{type:'audio/wav'}));const input=document.querySelector('.tigerfy input[type=file]');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await sleep(300);
await click("document.querySelector('.tigerfy button[aria-label=Play]')");await sleep(450);
assert(await evaluate("!document.querySelector('audio').paused&&!document.querySelector('.tos-taskbar .sp-compact')"),'Local audio pauses the simulated Spotify source');
await click("document.querySelector('.tf-source-tabs button:nth-child(2)')");
await click("document.querySelector('.sp-panel button[aria-label=\"Play Spotify\"]')");
assert(await evaluate("document.querySelector('audio').paused"),'Spotify source pauses local audio');
await click("[...document.querySelectorAll('.sp-account button')].find(b=>b.textContent==='Disconnect')");
assert(await evaluate("!!document.querySelector('.sp-connect')"),'Disconnect clears connected UI');
ws.close();

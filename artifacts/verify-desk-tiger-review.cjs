/* eslint-disable @typescript-eslint/no-require-imports -- offline render verification */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const directory = path.join(__dirname, 'desk-tiger-review');
fs.mkdirSync(directory, {recursive:true});
const modules = new Map();
function bundle(file) {
  const absolute = path.resolve(root,file);
  const id = path.relative(root,absolute).replaceAll('\\','/');
  if (modules.has(id)) return id;
  modules.set(id,'');
  const code = ts.transpileModule(fs.readFileSync(absolute,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  modules.set(id,code.replace(/require\("([^"]+)"\)/g,(_,name)=>{
    const target=name.startsWith('@/')?path.join(root,'src',name.slice(2)):path.resolve(path.dirname(absolute),name);
    return `require(${JSON.stringify(bundle(target+'.ts'))})`;
  }));
  return id;
}
const inputs = ['engine/roomScene','engine/isometric','engine/geometry','engine/atmosphere','engine/particles','engine/tigerFsm','engine/avatarAnimations','engine/avatarPlacement','engine/avatarCharacter','engine/avatarNavigation','engine/navigation','data/mockAlbums'];
inputs.forEach(name=>bundle(`src/${name}.ts`));
const script = `const process={env:{NODE_ENV:"production"}};const modules={${[...modules].map(([name,code])=>`${JSON.stringify(name)}:function(require,module,exports){\n${code}\n}`).join(',')}}; const cache={};function require(name){if(!cache[name]){const m=cache[name]={exports:{}};modules[name](require,m,m.exports);}return cache[name].exports;}\n`;
const page = `
window.addEventListener("error",e=>{const pre=document.createElement("pre");pre.textContent=e.message+" "+e.error?.stack;document.body.append(pre)});
const load=name=>require('src/'+name+'.ts');
const {renderMemoryRoom,buildAlbumVisuals,DESKTOP_SIZE}=load('engine/roomScene');
const {renderIsometric,ISO_SIZE}=load('engine/isometric');
const {computeRoomGeometry}=load('engine/geometry');
const {AtmosphereController,DEFAULT_ATMOSPHERE}=load('engine/atmosphere');
const {createInitialParticles}=load('engine/particles');
const {createInitialTigerState}=load('engine/tigerFsm');
const {getAvatarAnimation,selectAvatarAnimationFrame}=load('engine/avatarAnimations');
const {prepareAvatarFrame,chairPlacement}=load('engine/avatarPlacement');
const {createCharacterState,characterPlacement}=load('engine/avatarCharacter');
const {avatarFloorFromScreen}=load('engine/avatarNavigation');
const {buildNavGraph}=load('engine/navigation');
const {MOCK_ALBUMS}=load('data/mockAlbums');
const geo=computeRoomGeometry(),graph=buildNavGraph(geo);
const env=new AtmosphereController().update(12,{...DEFAULT_ATMOSPHERE,weather:'Clear',reducedMotion:true},0,0);
const defaultTiger=createInitialTigerState(geo);
const base={timeOfDay:'afternoon',environment:env,albums:buildAlbumVisuals(MOCK_ALBUMS),hoveredId:null,openingId:null,particles:createInitialParticles(),elapsedMs:0};
const scenes=[['Standing beside avatar','walk','floor','idle'],['Sitting beside avatar','sit','floor','sitTiger'],['Loafing on floor','loaf','floor','idle'],['Sitting on chair','sit','chairSeat','idle'],['Standing on desk','walk','desktop','idle'],['Being petted','sit','floor','petTiger']];
function floorAvatar(action,x,y,view,time){const frame=selectAvatarAnimationFrame(getAvatarAnimation(action,view,'front'),time);return {...prepareAvatarFrame(frame,action,view,time),alreadyRasterized:true,frontPosition:{x,depth:y,elevation:0},roomPosition:avatarFloorFromScreen(x,y,'front')}};
function makeCanvas(size){const c=document.createElement('canvas');c.width=size.width;c.height=size.height;return c;}
window.renderReview = (scene,scale) => {const [title,pose,surface,action]=scenes[scene];const tiger={...defaultTiger,pose,surface,behavior:'idle'};const support=graph.surfaces[surface];if(surface!=='floor')Object.assign(tiger,{worldX:surface==='chairSeat'?geo.chair.centerX:geo.desk.landingRegions.at(-1).x+geo.desk.landingRegions.at(-1).width/2,worldDepth:(support.depthRange.far+support.depthRange.near)/2,elevation:support.elevation});const x=action==='petTiger'?tiger.worldX+20:tiger.worldX-44;const avatarArtwork=floorAvatar(action,surface==='floor'?x:geo.chair.centerX-50,surface==='floor'?tiger.worldDepth-3:geo.floorY+34,'front',0);const c=makeCanvas(DESKTOP_SIZE);renderMemoryRoom(c.getContext('2d'),{...base,tiger,avatarArtwork,frontTigerScale:scale});return c;};
window.renderDesk=(action,view,time)=>{const state=createCharacterState();Object.assign(state,{action,support:'chairSeat',chairProgress:1,elapsedMs:time});const c=makeCanvas(view==='front'?DESKTOP_SIZE:ISO_SIZE);const render=view==='front'?renderMemoryRoom:renderIsometric;render(c.getContext('2d'),{...base,tiger:defaultTiger,avatarArtwork:characterPlacement(state,view),elapsedMs:time});return c;};
if(location.hash==='#frames'){const frames={};for(const action of ['seat','typing','mouse','monitor']){const clip=getAvatarAnimation(action,'isometric');let time=0;frames[action]=clip.frames.map(frame=>{const result={png:renderDesk(action,'isometric',time).toDataURL().split(',')[1],delay:frame.durationMs};time+=frame.durationMs;return result})}frames.switching=Array.from({length:8},(_,i)=>{const source=renderDesk('typing',i<4?'isometric':'front',i*170);const canvas=makeCanvas(ISO_SIZE);const ctx=canvas.getContext('2d');ctx.fillStyle='#221d1a';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,(canvas.width-source.width)/2,(canvas.height-source.height)/2);return {png:canvas.toDataURL().split(',')[1],delay:170}});const output=document.createElement('pre');output.id='frame-data';output.textContent=JSON.stringify(frames);document.body.append(output);}else{const comparisons=document.querySelector('#comparisons');scenes.forEach((scene,i)=>{const row=document.createElement('section');row.innerHTML='<h2>'+scene[0]+'</h2>';const grid=document.createElement('div');grid.className='grid';[1,1.25,1.35,1.45].forEach(scale=>{const f=document.createElement('figure');f.append(renderReview(i,scale));const cap=document.createElement('figcaption');cap.textContent=scale===1?'Original':Math.round((scale-1)*100)+'% larger';f.append(cap);grid.append(f)});row.append(grid);comparisons.append(row)});
const desk=document.querySelector('#desk');['seat','typing','mouse','monitor'].forEach(action=>{const section=document.createElement('section');section.innerHTML='<h2>'+action+'</h2>';const grid=document.createElement('div');grid.className='grid desk';['front','isometric'].forEach(view=>{const canvas=renderDesk(action,view,0);grid.append(canvas);setInterval(()=>{const next=renderDesk(action,view,performance.now());const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(next,0,0)},180)});section.append(grid);desk.append(section)});const switchSection=document.createElement('section');switchSection.innerHTML='<h2>Perspective switching while typing</h2>'; const switchCanvas=makeCanvas(ISO_SIZE);switchCanvas.style.maxWidth='780px';switchSection.append(switchCanvas);desk.append(switchSection);setInterval(()=>{const time=performance.now();const view=Math.floor(time/1500)%2?'front':'isometric';const next=renderDesk('typing',view,time);switchCanvas.width=next.width;switchCanvas.height=next.height;switchCanvas.getContext('2d').drawImage(next,0,0)},160);document.body.dataset.ready='true';if(location.hash==='#desk'){document.querySelector('#comparisons').style.display='none';document.querySelector('h1').style.display='none';}if(location.hash==='#scale'){document.querySelector('#desk').style.display='none';document.querySelectorAll('h1')[1].style.display='none';}}`;
fs.writeFileSync(path.join(directory,'review.html'),`<!doctype html><meta charset="utf-8"><title>Desk and Tiger review</title><style>body{background:#221d1a;color:#fcf0db;font:16px system-ui;margin:20px}h1,h2{text-transform:capitalize}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.grid.desk{grid-template-columns:1fr 1fr}figure{margin:0}canvas{width:100%;image-rendering:pixelated}figcaption{text-align:center;padding:5px}section{margin-bottom:18px}</style><h1>Tiger scale comparison</h1><div id="comparisons"></div><h1>Desk animations</h1><div id="desk"></div><script>${script}\n${page}</script>`);
console.log('Generated browser review at',directory);

/* eslint-disable @typescript-eslint/no-require-imports -- static review rendering only */
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const sharp=require('sharp');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const directory=__dirname;
const modules=new Map();
function bundle(file){
  const absolute=path.resolve(root,file),id=path.relative(root,absolute).replaceAll('\\','/');
  if(modules.has(id))return id;
  modules.set(id,'');
  let source=fs.readFileSync(absolute,'utf8');
  // This review uses the room's real furniture renderer with a static, layered
  // candidate. The production renderer and animation registry remain untouched.
  if(id==='src/engine/isometric.ts'){
    source=source.replace('const chairSurface=shiftedChairSurface(originalChairSurface,chairOffset);',`const shifted=shiftedChairSurface(originalChairSurface,chairOffset); const chairSurface=frame.reviewParts?{...shifted,rotation:{...shifted.rotation,radians:0}}:shifted;`);
    source=source.replace('if (artworkOnSeat && chairOffset) {',`if(frame.reviewParts && artworkOnSeat){
      layer('avatar-artwork-lower',avatarArtworkBounds(artwork),()=>drawAvatarArtwork(ctx,{...artwork,sprite:frame.reviewParts.lower},'isometric'),['chair-seat']);
      const desktop=layers.find(component=>component.id==='desktop');
      if(desktop)desktop.after=[...(desktop.after??[]),'avatar-artwork-lower'];
      layer('avatar-artwork',avatarArtworkBounds(artwork),()=>drawAvatarArtwork(ctx,{...artwork,sprite:frame.reviewParts.upper},'isometric'),['avatar-artwork-lower','desktop','keyboard','mouse','chair-far-arm']);
    }else if (artworkOnSeat && chairOffset) {`);
    source=source.replace("if(preview==='chair')return id.startsWith('chair-');","if(preview==='chair')return id.startsWith('chair-')||!!frame.reviewParts&&id.startsWith('avatar-artwork');");
  }
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  modules.set(id,code.replace(/require\("([^"]+)"\)/g,(_,name)=>{
    const target=name.startsWith('@/')?path.join(root,'src',name.slice(2)):path.resolve(path.dirname(absolute),name);
    return `require(${JSON.stringify(bundle(target+'.ts'))})`;
  }));
  return id;
}
['src/engine/roomScene.ts','src/engine/isometric.ts','src/engine/geometry.ts','src/engine/atmosphere.ts','src/engine/particles.ts','src/engine/tigerFsm.ts','src/engine/avatarAnimations.ts','src/engine/avatarPlacement.ts','src/data/mockAlbums.ts','artifacts/seated-pose-review/seatedSprite.ts','artifacts/seated-pose-review/seatedRig.ts'].forEach(bundle);
const script=`const process={env:{NODE_ENV:'production'}};const modules={${[...modules].map(([name,code])=>`${JSON.stringify(name)}:function(require,module,exports){\n${code}\n}`).join(',')}};const cache={};function require(name){if(!cache[name]){const m=cache[name]={exports:{}};modules[name](require,m,m.exports);}return cache[name].exports;}`;
const page=`
window.addEventListener('error',e=>{document.body.append(e.message+' '+e.error?.stack)});
const load=name=>require('src/'+name+'.ts');
const {renderMemoryRoom,buildAlbumVisuals,DESKTOP_SIZE}=load('engine/roomScene');
const {renderIsometric,ISO_SIZE}=load('engine/isometric');
const {computeRoomGeometry}=load('engine/geometry');
const {AtmosphereController,DEFAULT_ATMOSPHERE}=load('engine/atmosphere');
const {createInitialParticles}=load('engine/particles');
const {createInitialTigerState}=load('engine/tigerFsm');
const {getAvatarAnimation}=load('engine/avatarAnimations');
const {chairPlacement}=load('engine/avatarPlacement');
const {MOCK_ALBUMS}=load('data/mockAlbums');
const {candidate}=require('artifacts/seated-pose-review/seatedSprite.ts');
const {drawSprite}=load('engine/renderer');
const {seatedRig:r,skeletonLinks,projectAnchor:p}=require('artifacts/seated-pose-review/seatedRig.ts');
const geo=computeRoomGeometry(),environment=new AtmosphereController().update(12,{...DEFAULT_ATMOSPHERE,weather:'Clear',reducedMotion:true},0,0);
const base={timeOfDay:'afternoon',environment,albums:buildAlbumVisuals(MOCK_ALBUMS),hoveredId:null,openingId:null,particles:createInitialParticles(),elapsedMs:0,tiger:createInitialTigerState(geo),showTiger:false};
const front=chairPlacement(getAvatarAnimation('seat','front').frames[0],'seat','front');
const placement={...candidate,alreadyRasterized:true,roomPosition:r.seat,frontPosition:front.frontPosition,chairOffset:{frontX:front.chairOffset.frontX,roomX:r.seat.x-r.originalSeat.x,roomDepth:r.seat.depth-r.originalSeat.depth}};
const frame={...base,avatarArtwork:placement,reviewParts:candidate};
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').imageSmoothingEnabled=false;return c;}
const full=canvas(ISO_SIZE.width,ISO_SIZE.height);renderIsometric(full.getContext('2d'),frame);
const chair=canvas(ISO_SIZE.width,ISO_SIZE.height);renderIsometric(chair.getContext('2d'),frame,'chair');
const frontRoom=canvas(DESKTOP_SIZE.width,DESKTOP_SIZE.height);renderMemoryRoom(frontRoom.getContext('2d'),{...base,avatarArtwork:front});
function crop(source,box,zoom,background='#d7cbbc') {const c=canvas(box.w*zoom,box.h*zoom),ctx=c.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,box.x,box.y,box.w,box.h,0,0,c.width,c.height);return c;}
// Enlarged pixels, with the actual desk and all furniture occlusion from the room renderer.
const chairDetail=crop(chair,{x:140,y:119,w:123,h:126},6);
const deskDetail=crop(full,{x:69,y:76,w:267,h:176},4,'#221d1a');
const overlay=canvas(1250,760),oc=overlay.getContext('2d');oc.fillStyle='#141c24';oc.fillRect(0,0,overlay.width,overlay.height);oc.fillStyle='#f4eadc';oc.font='bold 25px Segoe UI';oc.fillText('Skeletal and furniture interaction anchors',25,38);oc.font='16px Segoe UI';oc.fillStyle='#aebbc8';oc.fillText('Same static pose, same projected points; no screen-space body adjustments',25,65);
const box={x:100,y:88,w:192,h:152},zoom=4,ox=242,oy=96;oc.imageSmoothingEnabled=false;oc.drawImage(full,box.x,box.y,box.w,box.h,ox,oy,box.w*zoom,box.h*zoom);oc.fillStyle='#141c2466';oc.fillRect(ox,oy,box.w*zoom,box.h*zoom);
const P=q=>{const a=p(q);return{x:ox+(a.x-box.x)*zoom,y:oy+(a.y-box.y)*zoom}};
function link(a,b,color,width,dash=[]){const x=P(a),y=P(b);oc.strokeStyle=color;oc.lineWidth=width;oc.setLineDash(dash);oc.beginPath();oc.moveTo(x.x,x.y);oc.lineTo(y.x,y.y);oc.stroke();oc.setLineDash([]);}
for(const [a,b] of skeletonLinks)link(r[a],r[b],'#ffd17d',3.5);
link(r.seat,r.chairFront,'#83b6ff',4,[8,6]);link(r.head,r.monitor,'#5af3c6',2.5,[6,5]);
const labels=[['monitor','Monitor centre',0,125,'#5af3c6'],['leftShoulder','Left shoulder',1,124,'#ffd17d'],['head','Head centre',1,166,'#ffd17d'],['neck','Neck / spine',1,208,'#ffd17d'],['leftElbow','Left elbow',1,250,'#ffd17d'],['rightShoulder','Right shoulder',0,205,'#ffd17d'],['rightElbow','Right elbow',0,280,'#ffd17d'],['leftHand','Left keyboard contact',0,166,'#5af3c6'],['rightHand','Right keyboard contact',0,238,'#5af3c6'],['mouse','Mouse target',0,328,'#5af3c6'],['chest','Chest',1,292,'#ffd17d'],['lumbar','Lumbar spine',1,334,'#ffd17d'],['chairBack','Backrest centre',1,376,'#83b6ff'],['pelvis','Pelvis',1,418,'#ffd17d'],['seat','Seat centre',1,460,'#83b6ff'],['chairFront','Chair forward',1,502,'#83b6ff'],['leftKnee','Left knee',1,548,'#ffd17d'],['rightKnee','Right knee',0,435,'#ffd17d'],['leftFoot','Left foot on floor',1,594,'#ffd17d'],['rightFoot','Right foot on floor',0,491,'#ffd17d']];
for(const [key,label,side,y,color] of labels){const q=P(r[key]),x=side?1023:22,end=side?x-10:235;oc.lineWidth=1.25;oc.strokeStyle=color;oc.globalAlpha=.8;oc.beginPath();oc.moveTo(q.x,q.y);oc.lineTo(end,y-5);oc.stroke();oc.globalAlpha=1;oc.fillStyle=color;oc.beginPath();oc.arc(q.x,q.y,4.3,0,2*Math.PI);oc.fill();oc.font='15px Segoe UI';oc.fillText(label,x,y);}
const compare=canvas(1400,610),cc=compare.getContext('2d');cc.fillStyle='#141c24';cc.fillRect(0,0,compare.width,compare.height);cc.font='bold 24px Segoe UI';cc.fillStyle='#f4eadc';cc.fillText('Front 2.5D / isometric seated comparison',22,34);cc.font='18px Segoe UI';cc.fillText('Current front pose',22,69);cc.fillText('Proposed isometric static pose',713,69);const a=crop(frontRoom,{x:183,y:35,w:190,h:165},3),b=crop(full,{x:111,y:77,w:190,h:165},3,'#221d1a');cc.drawImage(a,22,83);cc.drawImage(b,713,83);
const nativeSprite=canvas(candidate.sprite.width,candidate.sprite.height);drawSprite(nativeSprite.getContext('2d'),candidate.sprite,0,0);const spriteDetail=crop(nativeSprite,{x:0,y:0,w:candidate.sprite.width,h:candidate.sprite.height},6);
const outputs={'02-seated-sprite-native':nativeSprite,'02-seated-sprite':spriteDetail,'03-chair-only':chairDetail,'04-complete-desk':deskDetail,'05-anchor-overlay':overlay,'06-perspective-comparison':compare,'07-full-room':full};
for(const [name,c] of Object.entries(outputs)){const heading=document.createElement('h2');heading.textContent=name;document.body.append(heading,c)}
const output=document.createElement('pre');output.id='rendered-pngs';output.hidden=true;output.textContent=JSON.stringify(Object.fromEntries(Object.entries(outputs).map(([name,c])=>[name,c.toDataURL().split(',')[1]])));document.body.append(output);`;
const outputHtml=path.join(directory,'static-review.html');fs.writeFileSync(outputHtml,`<!doctype html><meta charset="utf-8"><title>Static seated pose review</title><style>body{background:#221d1a;color:#fcf0db;font:16px system-ui;margin:20px}canvas{max-width:100%;image-rendering:pixelated;display:block}h2{text-transform:capitalize}</style><h1>Static seated pose proposal</h1><script>${script}\n${page}</script>`);
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile=path.join(directory,'browser-profile');
const browser=spawnSync(edge,['--headless=new','--disable-gpu','--no-first-run','--no-sandbox',`--user-data-dir=${profile}`,'--dump-dom','--virtual-time-budget=1500',`file:///${outputHtml.replaceAll('\\','/')}`],{encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true});
const match=browser.stdout?.match(/<pre id="rendered-pngs" hidden="">(.*?)<\/pre>/s);
if(!match)throw Error('Renderer produced no PNGs. '+browser.stderr+' '+browser.stdout?.slice(-1000));
for(const [name,png] of Object.entries(JSON.parse(match[1])))fs.writeFileSync(path.join(directory,name+'.png'),Buffer.from(png,'base64'));
// Preserve actual native pixel geometry in the exported file and enlarge for review.
console.log('Captured static review images in '+directory);

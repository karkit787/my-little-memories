/* eslint-disable @typescript-eslint/no-require-imports -- Verify native animation data in memory. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const Module=require('node:module');
const oldResolve=Module._resolveFilename;
Module._resolveFilename=function(request,...args){return oldResolve.call(this,request.startsWith('@/')?path.join(__dirname,'../src',request.slice(2)):request,...args);};
require.extensions['.ts']=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
const {AVATAR_ACTIONS,AVATAR_DIRECTIONS,getAvatarAnimation,selectAvatarAnimationFrame}=require('../src/engine/avatarAnimations.ts');
const {AVATAR_NATIVE_FRAMES}=require('../src/engine/sprites/avatarAnimationFrames.ts');
const {APPROVED_AVATAR_STANDING}=require('../src/engine/sprites/avatarProportions.ts');
const {avatarArtworkMask,shiftedChairGeometry,shiftedChairSurface}=require('../src/engine/avatarArtwork.ts');
const {computeRoomGeometry}=require('../src/engine/geometry.ts');
const {chairSurface,surfacePoint}=require('../src/engine/world.ts');
const {animationPlacement,cameraDirection}=require('../src/app/dev/avatar/animations/previewPlacement.ts');
function silhouette(frame,label){
  const {sprite}=frame,opaque=new Set();
  assert.equal(sprite.rows.length,sprite.height,label);
  sprite.rows.forEach((row,y)=>{assert.equal(row.length,sprite.width,label);[...row].forEach((key,x)=>{assert(key in sprite.palette,label);if(sprite.palette[key])opaque.add(y*sprite.width+x);});});
  assert(opaque.size>0,label);const visited=new Set(),queue=[opaque.values().next().value];
  while(queue.length){const n=queue.pop();if(visited.has(n)||!opaque.has(n))continue;visited.add(n);queue.push(n-sprite.width,n+sprite.width);if(n%sprite.width)queue.push(n-1);if(n%sprite.width<sprite.width-1)queue.push(n+1);}
  assert.equal(visited.size,opaque.size,`${label}: disconnected anatomy or prop`);
  assert.equal(avatarArtworkMask(sprite).reduce((area,span)=>area+span.to-span.from,0),opaque.size,label);
  assert(Number.isInteger(frame.anchor.x)&&Number.isInteger(frame.anchor.y),label);
  if(frame.support==='floor'){assert.equal(frame.anchor.y,sprite.height-1,label);assert([...sprite.rows.at(-1)].some(key=>sprite.palette[key]),label);}
}
for(const [key,frame] of Object.entries(AVATAR_NATIVE_FRAMES))silhouette(frame,key);
assert.deepEqual(AVATAR_NATIVE_FRAMES['stand-front-front'].sprite.rows,APPROVED_AVATAR_STANDING.front.rows);
assert.deepEqual(AVATAR_NATIVE_FRAMES['stand-isometric-front-right'].sprite.rows,APPROVED_AVATAR_STANDING.isometric.rows);
console.log('PASS 100 native frames, intact approved standing artwork, connected anatomy and exact masks');
for(const action of AVATAR_ACTIONS){
  const directionList=['idle','turn','walk'].includes(action.id)?AVATAR_DIRECTIONS:['front'];
  for(const direction of directionList){
    const front=getAvatarAnimation(action.id,'front',direction),iso=getAvatarAnimation(action.id,'isometric',cameraDirection(direction,'isometric'));
    assert.equal(front.durationMs,iso.durationMs,`${action.id} shared duration`);
    for(const clip of [front,iso]){
      assert(clip.frames.length>=2,action.id);assert(new Set(clip.frames.map(f=>f.sprite.rows.join('\n'))).size>=2,action.id+' has no visible animation');
      assert(clip.frames.every(f=>f.durationMs>0),action.id);
      assert.equal(selectAvatarAnimationFrame(clip,0),clip.frames[0]);
      assert.equal(selectAvatarAnimationFrame(clip,100000,true),clip.frames[clip.reducedMotionFrame]);
      if(!clip.loop)assert.equal(selectAvatarAnimationFrame(clip,clip.durationMs+1),clip.frames.at(-1));
      if(action.id==='walk')assert.equal(new Set(clip.frames.map(f=>f.sprite.rows.join('\n'))).size,4);
      if(action.id==='turn')assert.equal(clip.frames.length,8);
    }
  }
}
console.log('PASS 22 activity clips, eight directions, camera synchronization, frame timing and reduced-motion fallback');
const geometry=computeRoomGeometry();
for(const action of ['seat','typing','mouse','monitor','sitDown','standUp'])for(const view of ['front','isometric']){
  const clip=getAvatarAnimation(action,view);const frame=clip.frames[Math.min(1,clip.frames.length-1)],placement=animationPlacement(frame,action,view,'front',0);
  const shifted=shiftedChairGeometry(geometry,placement.chairOffset);const surface=shiftedChairSurface(chairSurface,placement.chairOffset);
  assert.equal(shifted.chair.seatBounds.width,geometry.chair.seatBounds.width);assert.equal(shifted.chair.seatY,geometry.chair.seatY);
  assert.deepEqual(surfacePoint(surface,surface.width/2,surface.length/2),placement.roomPosition);assert.equal(shifted.chair.centerX,placement.frontPosition.x);
}
console.log('PASS chair interaction placement, preserved chair geometry and hip contact anchors');
const {avatarScale,rasterAvatar,avatarFrameMetrics,AVATAR_LOGICAL_FRAME}=require('../src/engine/avatarScale.ts');
for(const view of ['front','isometric'])for(const action of AVATAR_ACTIONS)for(const direction of AVATAR_DIRECTIONS){
  for(const frame of getAvatarAnimation(action.id,view,direction).frames){
    const scale=avatarScale(view),raster=rasterAvatar(frame,view),metrics=avatarFrameMetrics(raster);
    assert(Math.abs(raster.sprite.width-frame.sprite.width*scale)<=1.5);
    assert(Math.abs(raster.sprite.height-frame.sprite.height*scale)<=1.5);
    assert.equal(metrics.trimOffset.x+raster.anchor.x,AVATAR_LOGICAL_FRAME.anchor.x);
    assert.equal(metrics.trimOffset.y+raster.anchor.y,AVATAR_LOGICAL_FRAME.anchor.y);
    assert(metrics.trimOffset.x>=0&&metrics.trimOffset.y>=0);
    assert(metrics.trimOffset.x+raster.sprite.width<=AVATAR_LOGICAL_FRAME.width);
    assert(metrics.trimOffset.y+raster.sprite.height<=AVATAR_LOGICAL_FRAME.height);
    if(frame.support==='floor')assert.equal(raster.anchor.y,raster.sprite.height-1);
    if(view==='isometric')assert.equal(raster.sprite,frame.sprite);
  }
}
for(const view of ['front','isometric'])for(const direction of AVATAR_DIRECTIONS){
  const frames=getAvatarAnimation('walk',view,direction).frames;
  const heads=frames.map(f=>f.sprite.rows.slice(0,Math.floor(f.sprite.height*.25)).map(row=>row.replace(/^\.+|\.+$/g,'')).slice(0,25));
  assert(heads.every(head=>JSON.stringify(head)===JSON.stringify(heads[0])),`${view} ${direction}: consistent head pixels`);
  assert(Math.max(...frames.map(f=>f.sprite.height))-Math.min(...frames.map(f=>f.sprite.height))<=5,`${view} ${direction}: gait height`);
}
console.log('PASS shared logical frame, uniform projection, fixed directional heads, preserved ground anchors and bounded gait bob');

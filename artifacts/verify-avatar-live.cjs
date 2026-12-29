/* eslint-disable @typescript-eslint/no-require-imports -- deterministic engine checks */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const Module=require('node:module');
const oldResolve=Module._resolveFilename;
Module._resolveFilename=function(request,...args){return oldResolve.call(this,request.startsWith('@/')?path.join(__dirname,'../src',request.slice(2)):request,...args);};
require.extensions['.ts']=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
const {createCharacterState,commandCharacter,updateCharacter,characterPlacement,suspendCharacter,updateTigerWithCharacter,DEFAULT_AVATAR_PREFERENCES}=require('../src/engine/avatarCharacter.ts');
const {validAvatarFloor,planAvatarPath,floorPoint,floorDistance,avatarFrontPoint,avatarFloorFromScreen}=require('../src/engine/avatarNavigation.ts');
const {computeRoomGeometry}=require('../src/engine/geometry.ts');
const {createInitialTigerState}=require('../src/engine/tigerFsm.ts');
const {projectIso}=require('../src/engine/world.ts');
Math.random=()=>.95;
const geo=computeRoomGeometry(),prefs={...DEFAULT_AVATAR_PREFERENCES,mode:'manual'},env={hour:12,weather:'Clear'};
const cat=createInitialTigerState(geo),avatar=createCharacterState();
const tick=(ms=100,state=avatar,pet=cat,options=prefs)=>{updateTigerWithCharacter(pet,state,options,ms,geo,env);updateCharacter(state,ms,pet,options,env,()=>.5);};
// Route around physical chair and desk, and reject furniture interior.
const start=floorPoint(105,35),target=floorPoint(68,126);
const route=planAvatarPath(start,target);assert(route?.length>=2);
let last=start;for(const point of route){for(let i=0;i<=100;i++){const t=i/100;assert(validAvatarFloor(floorPoint(last.x+(point.x-last.x)*t,last.depth+(point.depth-last.depth)*t)));}last=point;}
assert.equal(planAvatarPath(start,floorPoint(20,80)),null);
for(const point of [start,target,avatar.position]){const front=avatarFrontPoint(point),iso=projectIso(point.x,point.depth);assert(floorDistance(avatarFloorFromScreen(front.x,front.depth,'front'),point)<.01);assert(floorDistance(avatarFloorFromScreen(iso.x,iso.y,'isometric'),point)<2);}
assert(commandCharacter(avatar,'walk',cat,prefs,floorPoint(180,160)));let old=avatar.position;while(avatar.action==='walk'){tick();assert(floorDistance(old,avatar.position)<=4.31);assert(validAvatarFloor(avatar.position));old=avatar.position;}
assert(floorDistance(avatar.position,floorPoint(180,160))<.01);
assert(commandCharacter(avatar,'desk',cat,prefs));const activities=new Set();for(let i=0;i<350;i++){tick();activities.add(avatar.action);const p=characterPlacement(avatar,'front'),q=characterPlacement(avatar,'isometric');assert(p.sprite.height>0&&q.sprite.height>0);if(avatar.support==='floor')assert(validAvatarFloor(avatar.position));}
for(const a of ['sitDown','typing','monitor','mouse','standUp'])assert(activities.has(a),a);
assert.equal(avatar.support,'floor');
// Pet interaction uses the actual Tiger anchor and releases it naturally.
const pet=createInitialTigerState(geo),person=createCharacterState();assert(commandCharacter(person,'petTiger',pet,prefs));const petActions=new Set();for(let i=0;i<150;i++){tick(100,person,pet);petActions.add(person.action);}
for(const a of ['crouchTiger','reachTiger','petTiger'])assert(petActions.has(a),a);assert.equal(person.tigerHold,false);
const autonomous=createCharacterState(),tiger=createInitialTigerState(geo);for(let i=0;i<50;i++)tick(100,autonomous,tiger,{...prefs,mode:'hybrid'});assert(autonomous.action!=='idle');
console.log('PASS floor projection round trips, collision-free route, manual movement, full desk cycle, Tiger pet sequence and hybrid autonomy');


// A manual command suppresses autonomous choices until the configured timeout.
const hybrid=createCharacterState(),hybridCat=createInitialTigerState(geo),hybridPrefs={...prefs,mode:'hybrid',resumeAfterMs:15000};
assert(commandCharacter(hybrid,'wave',hybridCat,hybridPrefs));
for(let i=0;i<120;i++)tick(100,hybrid,hybridCat,hybridPrefs);
assert.equal(hybrid.action,'idle');assert(hybrid.manualRemainingMs>0);
let resumed=false;for(let i=0;i<70;i++){tick(100,hybrid,hybridCat,hybridPrefs);if(hybrid.request||hybrid.action!=='idle')resumed=true;}
assert(resumed,'hybrid resumes automatically');
const rainy=createCharacterState(),rainCat=createInitialTigerState(geo);
for(let i=0;i<36;i++)updateCharacter(rainy,100,rainCat,{...prefs,mode:'autonomous'},{hour:12,weather:'Light rain'},()=>.65);
assert.equal(rainy.request?.command,'window');
const lap=createCharacterState(),lapCat=createInitialTigerState(geo);assert(commandCharacter(lap,'lapTiger',lapCat,prefs));
let mounted=false;for(let i=0;i<220;i++){tick(100,lap,lapCat);if(lap.action==='lapTiger')mounted=true;}
assert(mounted);assert(!lap.tigerHold);suspendCharacter(lap);assert.equal(lap.support,'floor');assert.equal(lap.action,'idle');
console.log('PASS hybrid inactivity, rain-driven window choice, coordinated lap approach and visibility reset');

// Tiger keeps its normal movement but yields to a human occupying the route.
const walker=createInitialTigerState(geo),resident=createCharacterState();
const catStart=avatarFrontPoint(floorPoint(135,184)),catTarget=avatarFrontPoint(resident.position);
Object.assign(walker,{worldX:catStart.x,worldDepth:catStart.depth,behavior:'walking',pose:'walk',walkTarget:catTarget});
for(let i=0;i<50;i++)updateTigerWithCharacter(walker,resident,prefs,100,geo,env);
assert(floorDistance(require('../src/engine/world.ts').tigerRoomPoint(walker),resident.position)>=15.9);
console.log('PASS Tiger yields before crossing the avatar footprint');

// Desk camera selection follows the actual seat-to-monitor heading, and Tiger's
// render raster always uses the full logical frame (including transparent margins).
const {deskInteraction}=require('../src/engine/deskInteraction.ts');
const {FRONT_TIGER_SCALE,rasterFrontTiger}=require('../src/engine/tigerScale.ts');
const {TIGER_SPRITES}=require('../src/engine/sprites/tiger.ts');
const {getAvatarAnimation}=require('../src/engine/avatarAnimations.ts');
const {deskChairOffset}=require('../src/engine/avatarPlacement.ts');
assert.deepEqual(deskChairOffset('typing',15),deskChairOffset('mouse',15));
const working=createCharacterState();Object.assign(working,{support:'chairSeat',chairProgress:1,action:'typing',heading:deskInteraction.heading});
const beforeSwitch=JSON.stringify(working);
const frontPlacement=characterPlacement(working,'front'),isoPlacement=characterPlacement(working,'isometric');
assert.deepEqual(frontPlacement.roomPosition,isoPlacement.roomPosition);
assert.deepEqual(isoPlacement.roomPosition,deskInteraction.seat);
assert.equal(JSON.stringify(working),beforeSwitch);
assert.equal(getAvatarAnimation('typing','isometric').frames[0].anchor.x,68,'rear desk artwork selected');
for(const animation of Object.values(TIGER_SPRITES))for(const frame of animation.frames){
  const scaled=rasterFrontTiger(frame);
  assert.equal(scaled.width,Math.round(frame.width*FRONT_TIGER_SCALE));
  assert.equal(scaled.height,Math.round(frame.height*FRONT_TIGER_SCALE));
  assert(scaled.rows.every(row=>row.length===scaled.width));
}
console.log('PASS geometry-derived desk orientation, camera continuity and uniform Tiger frames');

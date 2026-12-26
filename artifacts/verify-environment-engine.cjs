/* eslint-disable @typescript-eslint/no-require-imports -- The test uses Node's CommonJS loader to transpile the existing engine in memory. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, path) => module._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,path);
const {computeRoomGeometry}=require('../src/engine/geometry.ts');
const {createInitialTigerState,triggerDebugTraversal,updateTigerState,getTigerRenderDepth}=require('../src/engine/tigerFsm.ts');
const {AtmosphereController,DEFAULT_ATMOSPHERE}=require('../src/engine/atmosphere.ts');
const {resolveLocalMood}=require('../src/engine/localMusicMood.ts');
{
  const geo=computeRoomGeometry();
  for(const [action,target] of [['floor-to-chair','chairSeat'],['chair-to-desktop','desktop'],['desktop-to-chair','chairSeat'],['chair-to-floor','floor']]){
    const state=createInitialTigerState(geo);
    triggerDebugTraversal(state,action,geo);
    let wasJumping=false;
    for(let time=0;time<4000;time+=10){
      updateTigerState(state,10,geo,{hour:0,weather:'Thunderstorm'});
      if(state.behavior==='jumping'){
        wasJumping=true;
        if(action==='floor-to-chair')assert(getTigerRenderDepth(state)>=geo.chair.depth);
      }
      if(wasJumping&&state.behavior==='landing')break;
    }
    assert(wasJumping);assert.equal(state.surface,target);assert.equal(state.jumpElevation,0);
    console.log('PASS','shared world',action);
  }
  const walking=createInitialTigerState(geo);
  triggerDebugTraversal(walking,'walk-behind-chair',geo);
  const startX=walking.worldX;
  assert.equal(walking.behavior,'walking');
  for(let time=0;time<1000;time+=10){
    updateTigerState(walking,10,geo,{hour:12,weather:'Clear'});
    if(walking.behavior!=='walking')break;
    assert(getTigerRenderDepth(walking)<geo.chair.depth);
  }
  assert.notEqual(walking.worldX,startX);
  console.log('PASS shared world walking behind chair and depth ordering');
}
const controller=new AtmosphereController();
const clear={...DEFAULT_ATMOSPHERE,weather:'Clear',intensity:1,transition:5};
const rain={...clear,weather:'Heavy rain'};
const start=controller.update(12,clear,0,0);
const middle=controller.update(12,rain,2500,2500);
const end=controller.update(12,rain,2500,5000);
assert.equal(start.rain,0);assert(middle.rain>0&&middle.rain<1);assert.equal(end.rain,1);
assert.notEqual(controller.update(0,rain,1,5001).theme.skyTop,end.theme.skyTop);
console.log('PASS weather fades and time remains independent');
assert.equal(resolveLocalMood({album:'A',mood:'Dreamy'},{albums:{A:'Cozy Rain'},playlist:'Sunny Day'}),'Dreamy');
assert.equal(resolveLocalMood({album:'A'},{albums:{A:'Cozy Rain'},playlist:'Sunny Day'}),'Cozy Rain');
assert.equal(resolveLocalMood({album:'B'},{albums:{A:'Cozy Rain'},playlist:'Sunny Day'}),'Sunny Day');
console.log('PASS local mood precedence');

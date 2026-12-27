const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {ISO_TIGER_SPRITES,ISO_TIGER_REAR,selectIsoTigerFrame}=require('../src/engine/sprites/isometricTiger.ts');
for(const [direction,animations] of Object.entries({near:ISO_TIGER_SPRITES,rear:ISO_TIGER_REAR})){
  for(const [pose,animation] of Object.entries(animations)){
    animation.frames.forEach((frame,index)=>{
      const label=`${direction} ${pose} ${index}`;
      assert.deepEqual(frame.anchor,{x:21,y:32},label);
      const opaque=new Set();
      frame.rows.forEach((row,y)=>{assert.equal(row.length,frame.width,label);[...row].forEach((c,x)=>{if(frame.palette[c])opaque.add(y*frame.width+x);});});
      const visited=new Set(),queue=[opaque.values().next().value];
      while(queue.length){const i=queue.pop();if(visited.has(i)||!opaque.has(i))continue;visited.add(i);queue.push(i-1,i+1,i-frame.width,i+frame.width);}
      assert.equal(visited.size,opaque.size,`${label} disconnected silhouette`);
    });
  }
  assert.equal(new Set(animations.walk.frames.map(f=>f.rows.join(''))).size,8);
}
const timing={elapsedInStateMs:0,stateTimerMs:240,jumpProgress:1};
assert.equal(selectIsoTigerFrame(ISO_TIGER_SPRITES.jumpUp,'jumpUp',timing,0),ISO_TIGER_SPRITES.jumpUp.frames.at(-1));
assert.equal(selectIsoTigerFrame(ISO_TIGER_SPRITES.walk,'walk',timing,0,-1),ISO_TIGER_SPRITES.walk.frames.at(-1));
console.log('PASS connected silhouettes, consistent anchors, eight distinct gait phases and traversal frame selection');

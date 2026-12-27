/* eslint-disable @typescript-eslint/no-require-imports -- Transpile engine modules in memory. */
const ts=require('typescript');
const fs=require('node:fs');
const assert=require('node:assert/strict');
require.extensions['.ts']=(module,path)=>module._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,path);
const {polygonSpans,linePixels,spriteTexture,walnutTexture}=require('../src/engine/pixelArt.ts');
const {ISO_KEYBOARD_TOP,ISO_MOUSE_TOP,ISO_LAPTOP_TOP,isoPcFace}=require('../src/engine/sprites/isometricFurniture.ts');
const {ISO_TIGER_SPRITES,ISO_TIGER_REAR,ISO_PLANT}=require('../src/engine/sprites/isometric.ts');
const {PALETTE:P}=require('../src/engine/palette.ts');
const {ISO_SIZE,projectIso}=require('../src/engine/world.ts');

assert.deepEqual(ISO_SIZE,{width:520,height:400});
assert.deepEqual(polygonSpans([{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}]),[
  {y:0,from:0,to:4},{y:1,from:0,to:4},{y:2,from:0,to:4},
]);
const diagonal=linePixels({x:0,y:0},{x:8,y:4});
assert.equal(diagonal.length,9);
for(let i=0;i<diagonal.length;i++){
  assert.equal(diagonal[i].x,i);
  assert(Math.abs(diagonal[i].y-i/2)<=.5);
}
const diamond=polygonSpans([{x:0,y:4},{x:8,y:0},{x:16,y:4},{x:8,y:8}]);
assert.equal(diamond.reduce((area,row)=>area+row.to-row.from,0),64);
for(const {x,y} of [projectIso(0,0),projectIso(235,225),projectIso(0,0,124)]) assert(Number.isInteger(x)&&Number.isInteger(y));
console.log('PASS integer scanline coverage, 2:1 line pattern and native projection');

function checkSprite(sprite){
  const texture=spriteTexture(sprite);
  assert.equal(texture.data.length,sprite.width*sprite.height*4);
  for(let i=3;i<texture.data.length;i+=4)assert([0,255].includes(texture.data[i]));
  assert.equal(spriteTexture(sprite),texture);
}
for(const sprite of [ISO_KEYBOARD_TOP,ISO_MOUSE_TOP,ISO_LAPTOP_TOP,isoPcFace(P.rgbCyan),ISO_PLANT])checkSprite(sprite);
for(const asset of [...Object.values(ISO_TIGER_SPRITES),...Object.values(ISO_TIGER_REAR)])for(const sprite of asset.frames)checkSprite(sprite);
for(const texture of [walnutTexture(104,45),walnutTexture(158,40,true)]){
  const palette=new Set([P.walnutDeep,P.walnutDark,P.walnutMid,P.walnutLight,P.walnutHighlight].map(c=>c.toLowerCase()));
  for(let i=0;i<texture.data.length;i+=4){
    assert.equal(texture.data[i+3],255);
    const color='#'+Array.from(texture.data.subarray(i,i+3)).map(n=>n.toString(16).padStart(2,'0')).join('');
    assert(palette.has(color),color);
  }
}
console.log('PASS exact original walnut palette, binary-alpha character/accessory textures and native sprite cache');

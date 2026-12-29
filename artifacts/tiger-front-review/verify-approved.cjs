const ts=require('typescript'),fs=require('fs'),sharp=require('sharp'),assert=require('node:assert/strict');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {FRONT_TIGER_SPRITES,FRONT_STANDING,selectFrontTigerFrame}=require('../../src/engine/sprites/frontTiger.ts');
const {FRONT_IDENTITY_STUDIES}=require('../../src/engine/sprites/frontTigerIdentityStudy.ts');
const {ISO_TIGER_SPRITES}=require('../../src/engine/sprites/isometricTiger.ts');
const clips={standing:{frames:[FRONT_STANDING]},...FRONT_TIGER_SPRITES};
const rows=Object.entries(clips),width=1150,height=rows.length*120;
const layers=[];
function analyze(f,tag){
 assert.equal(f.width,42,tag);assert.equal(f.height,34,tag);
 const opaque=new Set();
 f.rows.forEach((r,y)=>{assert.equal(r.length,f.width,tag);[...r].forEach((c,x)=>{assert.ok(c in f.palette,tag);if(f.palette[c])opaque.add(y*f.width+x);});});
 const visited=new Set(),q=[opaque.values().next().value];while(q.length){const i=q.pop();if(visited.has(i)||!opaque.has(i))continue;visited.add(i);q.push(i-1,i+1,i-f.width,i+f.width);}
 const disconnected=opaque.size-visited.size;
 const bottom=f.rows.findLastIndex(row=>[...row].some(key=>f.palette[key]));
 if(!tag.startsWith('jump'))assert.equal(bottom,31,tag+' stable support contact');
 else assert(bottom<=31,tag+' artwork stays above projected contact');
 if(disconnected)console.log(tag,'disconnected',disconnected,[...opaque].filter(i=>!visited.has(i)).slice(0,15).map(i=>[i%42,Math.floor(i/42)]));
 return disconnected;
}
async function main(){
 let bad=0;
 let svg='<svg width="'+width+'" height="'+height+'"><g fill="#352c29" font-family="Arial" font-size="16">';
 for(const [i,[pose,anim]] of rows.entries()){
  svg+='<text x="12" y="'+(i*120+22)+'">'+pose+'</text>';
  for(const [j,f] of anim.frames.entries()){
   bad+=analyze(f,pose+' '+j);
   const rgba=Buffer.alloc(f.width*f.height*4);
   f.rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(f.palette[c]){Buffer.from(f.palette[c].slice(1),'hex').copy(rgba,(y*f.width+x)*4);rgba[(y*f.width+x)*4+3]=255;}}));
   const image=await sharp(rgba,{raw:{width:f.width,height:f.height,channels:4}}).resize(f.width*3,f.height*3,{kernel:'nearest'}).png().toBuffer();
   layers.push({input:image,left:85+j*132,top:i*120+8});
  }
 }
 svg+='</g></svg>';
 await sharp({create:{width,height,channels:3,background:'#e1d5c2'}}).composite([...layers,{input:Buffer.from(svg)}]).png().toFile('artifacts/tiger-front-review/approved-animation-frames.png');
 assert.deepEqual(FRONT_TIGER_SPRITES.sit.frames[0],FRONT_IDENTITY_STUDIES.B.sit);
 assert.deepEqual(FRONT_TIGER_SPRITES.humanSit.frames[0],FRONT_IDENTITY_STUDIES.B.humanSit);
 assert.equal(new Set(FRONT_TIGER_SPRITES.walk.frames.map(f=>f.rows.join(''))).size,8);
 assert.equal(bad,0,'Every silhouette is connected');
 assert.deepEqual(Object.keys(FRONT_TIGER_SPRITES).sort(),Object.keys(ISO_TIGER_SPRITES).filter(p=>p!=='standing').sort());
 const timing={elapsedInStateMs:240,stateTimerMs:240,jumpProgress:1};
 assert.equal(selectFrontTigerFrame('jumpUp',timing,0),FRONT_TIGER_SPRITES.jumpUp.frames.at(-1));
 assert.equal(selectFrontTigerFrame('land',timing,0),FRONT_TIGER_SPRITES.land.frames.at(-1));
 console.log('PASS approved foundation, connected native frames, eight gait phases and traversal timing');
}
main().catch(e=>{console.error(e);process.exitCode=1;});

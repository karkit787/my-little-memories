/* eslint-disable @typescript-eslint/no-require-imports -- Export native animation previews. */
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const sharp=require('sharp');
const root=path.join(__dirname,'..');
const oldResolve=Module._resolveFilename;
Module._resolveFilename=function(request,...args){return oldResolve.call(this,request.startsWith('@/')?path.join(root,'src',request.slice(2)):request,...args);};
require.extensions['.ts']=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
const {AVATAR_ACTIONS,AVATAR_DIRECTIONS,getAvatarAnimation,selectAvatarAnimationFrame}=require('../src/engine/avatarAnimations.ts');
const {animationPlacement,cameraDirection}=require('../src/app/dev/avatar/animations/previewPlacement.ts');
const directory=path.join(__dirname,'avatar-animations','gif');
fs.mkdirSync(directory,{recursive:true});
const paletteCache=new Map();
function color(hex){let value=paletteCache.get(hex);if(!value){value=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));paletteCache.set(hex,value);}return value;}
function stage(frames){return {left:Math.max(...frames.map(f=>f.anchor.x)),right:Math.max(...frames.map(f=>f.sprite.width-f.anchor.x)),top:Math.max(...frames.map(f=>f.anchor.y)),bottom:Math.max(...frames.map(f=>f.sprite.height-f.anchor.y))};}
async function exportClip(action,direction,name){
  const views=['front','isometric'];const clips=views.map(v=>getAvatarAnimation(action,v,cameraDirection(direction,v)));
  const times=[];let time=0;for(const f of clips[0].frames){times.push(time);time+=f.durationMs;}
  const pictures=times.map(ms=>views.map((view,i)=>animationPlacement(selectAvatarAnimationFrame(clips[i],ms),action,view,direction,ms)));
  const stages=views.map((_,i)=>stage(pictures.map(pair=>pair[i])));
  const scale=3,gap=12,margin=6,columns=stages.map(s=>s.left+s.right+margin*2);
  const top=Math.max(...stages.map(s=>s.top))+margin,bottom=Math.max(...stages.map(s=>s.bottom))+margin;
  const width=(columns[0]+columns[1]+gap)*scale,height=(top+bottom)*scale,channels=3,pageSize=width*height*channels;
  const buffer=Buffer.alloc(pageSize*pictures.length);const bg=color('#e1d5c2');
  for(let page=0;page<pictures.length;page++){
    const offset=page*pageSize;
    for(let i=offset;i<offset+pageSize;i+=3)buffer.set(bg,i);
    for(const [i,f] of pictures[page].entries()){
      const xOrigin=(i?columns[0]+gap:0)+margin+stages[i].left-f.anchor.x,yOrigin=top-f.anchor.y;
      f.sprite.rows.forEach((row,y)=>[...row].forEach((key,x)=>{const hex=f.sprite.palette[key];if(!hex)return;const rgb=color(hex);for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const px=(xOrigin+x)*scale+dx,py=(yOrigin+y)*scale+dy;buffer.set(rgb,offset+(py*width+px)*3);}}));
    }
  }
  const file=path.join(directory,`${name}.gif`);
  await sharp(buffer,{raw:{width,height:height*pictures.length,channels,pageHeight:height}}).gif({loop:0,delay:clips[0].frames.map(f=>f.durationMs),dither:0,effort:3,keepDuplicateFrames:true}).toFile(file);
  const meta=await sharp(file,{animated:true}).metadata();if(meta.pages!==pictures.length)throw Error(`${name}: ${meta.pages} frames, expected ${pictures.length}`);
  console.log(name,meta.pages,'frames',meta.delay?.join(','));
}
(async()=>{for(const action of AVATAR_ACTIONS)await exportClip(action.id,'front',action.id);for(const direction of AVATAR_DIRECTIONS.filter(d=>d!=='front'))await exportClip('walk',direction,`walk-${direction}`);})().catch(error=>{console.error(error);process.exitCode=1;});

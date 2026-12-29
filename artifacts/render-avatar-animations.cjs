/* eslint-disable @typescript-eslint/no-require-imports -- Offline native pixel artwork preparation. */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const directory = path.join(__dirname,'avatar-animations');
const approved = require('./avatar-proportions/native-grids.json').find(frame=>frame.id==='30');
const palette = approved.front.palette;
const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// Match the warm palette of the approved standing artwork.
const sourceColors = [['k','#382829'],['h','#2b2526'],['j','#493938'],['a','#5d4841'],['d','#74534a'],['s','#b67d5d'],['m','#dca180'],['l','#f1b78f'],['n','#fbc49c'],['r','#bb6c60'],['b','#d68e7a'],['g','#99948e'],['i','#c5c4bc'],['e','#f6f3e9'],['t','#b8a18b'],['c','#d4bba0'],['f','#f1d8ba'],['w','#fae6ca'],['p','#393333'],['q','#4b4142'],['v','#302b2d'],['u','#625555']];
const samples=sourceColors.map(([key,hex])=>({key,rgb:rgb(hex)}));
const sources={};
const frames={};
function nearest(r,g,b){let best='h',distance=Infinity;for(const {key,rgb:[sr,sg,sb]} of samples){const score=(r-sr)**2+(g-sg)**2+(b-sb)**2;if(score<distance){distance=score;best=key;}}return best;}
async function source(name,cols,rows){const file=name==='approved'?path.join(__dirname,'avatar-proportions/sources/30.png'):path.join(directory,'sources',name+'.png');const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});const cells=[];for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){let left=info.width,right=-1,top=info.height,bottom=-1;for(let y=Math.floor(row*info.height/rows);y<Math.floor((row+1)*info.height/rows);y++)for(let x=Math.floor(col*info.width/cols);x<Math.floor((col+1)*info.width/cols);x++){if(data[(y*info.width+x)*4+3]<160)continue;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}if(right<left)throw Error(`Empty ${name} cell ${col},${row}`);cells.push({left,top,width:right-left+1,height:bottom-top+1});}sources[name]={data,info,cells,cols};console.log(name,cells.map(c=>`${c.width}x${c.height}`).join(' '));}
function dominantSpan(row){let best=[0,-1],start=-1;for(let x=0;x<=row.length;x++){if(row[x]&&row[x]!=='.'){if(start<0)start=x;}else if(start>=0){if(x-start>best[1]-best[0]+1)best=[start,x-1];start=-1;}}return best;}
function median(values){return values.sort((a,b)=>a-b)[Math.floor(values.length/2)];}
function bodyCenter(rows,from,to){return Math.round(median(rows.slice(Math.floor(rows.length*from),Math.ceil(rows.length*to)).map(row=>{const [l,r]=dominantSpan(row);return (l+r)/2;})));}
const dark=new Set(['k','h','j','a','p','q','v','u','d']);const hair={k:'h',h:'h',j:'j',a:'a',p:'h',q:'j',v:'h',u:'a',d:'a'};const skin=new Set(['n','l','m','s','b','r']);const cloth=new Set(['w','f','c','t']);
function clean(rows,headRatio,keepProp=false){const height=rows.length,width=rows[0].length,grid=rows.map(r=>[...r]);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=grid[y][x];if(k==='.')continue;const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!palette[rows[y+dy]?.[x+dx]]);const head=y<height*headRatio;if(head&&dark.has(k))grid[y][x]=edge?'h':hair[k];else if(edge&&cloth.has(k)&&!head)grid[y][x]='d';else if(edge&&skin.has(k))grid[y][x]=head?'s':'d';else if(edge&&dark.has(k)&&!head)grid[y][x]='k';}
  const remaining=new Set();for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(grid[y][x]!=='.')remaining.add(y*width+x);const components=[];while(remaining.size){const q=[remaining.values().next().value],part=[];while(q.length){const n=q.pop();if(!remaining.delete(n))continue;part.push(n);q.push(n-width,n+width);if(n%width)q.push(n-1);if(n%width<width-1)q.push(n+1);}components.push(part);}components.sort((a,b)=>b.length-a.length);const keep=new Set(components[0]);
  // Isolated toy string and feather clusters can be one pixel apart after rasterization. Keep meaningful prop clusters only.
  if(keepProp)for(const part of components.slice(1))if(part.length>=2)for(const pixel of part)keep.add(pixel);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(!keep.has(y*width+x))grid[y][x]='.';return grid.map(row=>row.join(''));}
function rasterCell(name,index,height,options={}){const {data,info,cells}=sources[name],box=cells[index];const factor=options.factor??box.height/height;const h=Math.round(box.height/factor),w=Math.round(box.width/factor);const offsetX=(box.width-w*factor)/2,offsetY=(box.height-h*factor)/2;let rows=[];for(let y=0;y<h;y++){let row='';for(let x=0;x<w;x++){let opaque=0,rim=0;const counts=new Map();for(let sy=0;sy<5;sy++)for(let sx=0;sx<5;sx++){const px=Math.floor(box.left+offsetX+(x+(sx+.5)/5)*factor),py=Math.floor(box.top+offsetY+(y+(sy+.5)/5)*factor),i=(py*info.width+px)*4;if(data[i+3]<150)continue;opaque++;const k=nearest(data[i],data[i+1],data[i+2]);if(k==='i'||k==='e')rim++;counts.set(k,(counts.get(k)??0)+1);}if(opaque<12){row+='.';continue;}let best=[...counts].sort((a,b)=>b[1]-a[1])[0][0];if(y<h*(options.headRatio??.36)&&rim>=6)best=(counts.get('e')??0)>=(counts.get('i')??0)?'e':'i';row+=best;}rows.push(row);}rows=clean(rows,options.headRatio??.36,options.prop);
  // A trimmed transparent margin cannot change the floor or hip contact anchor.
  const occupied=[];rows.forEach((r,y)=>[...r].forEach((key,x)=>{if(key!=='.')occupied.push({x,y});}));const left=Math.min(...occupied.map(p=>p.x)),right=Math.max(...occupied.map(p=>p.x)),top=Math.min(...occupied.map(p=>p.y)),bottom=Math.max(...occupied.map(p=>p.y));rows=rows.slice(top,bottom+1).map(r=>r.slice(left,right+1));const width=right-left+1,actualHeight=rows.length;
  let anchor={x:bodyCenter(rows, .68,.82), y:actualHeight-1};
  if(options.seat){const iso=options.seat==='iso';anchor={x:iso?Math.min(width-2,bodyCenter(rows,.14,.27)+6):bodyCenter(rows,.67,.76),y:Math.round(actualHeight*.75)};}
  if(options.transition){const iso=options.transition==='iso';anchor={x:anchor.x+(iso?20:0),y:actualHeight-1-(iso?22:25)};}
  if(options.mirror){rows=rows.map(row=>[...row].reverse().join(''));anchor.x=width-1-anchor.x;}
  return {rows,width,height:actualHeight,anchor,support:options.seat||options.transition?'chairSeat':'floor'};}
function put(key,name,index,height,options){frames[key]=rasterCell(name,index,height,options);}
function paired(name,count,heights,options={}){for(const [row,view] of ['front','isometric'].entries()){const src=sources[name],target=heights[row];const cells=src.cells.slice(row*count,(row+1)*count);const factor=Math.max(...cells.map(c=>c.height))/target;for(let i=0;i<count;i++)put(`${name}-${view}-${i}`,name,row*count+i,target,{...options,factor});}}
function frameReference(sprite,anchor,support='floor'){return {width:sprite.width,height:sprite.height,rows:sprite.rows,anchor,support};}
// Calibrate each source group against the approved neck-to-floor anatomy.
// Reuse the directional head artwork so the alternate sheet cannot change identity or head size.
function collar(frame){
  const rows=frame.rows;
  const count=row=>[...row].filter(k=>cloth.has(k)).length;
  for(let y=Math.floor(frame.height*.27);y<frame.height*.49;y++)if(count(rows[y])>=3&&count(rows[y+1])>=3&&count(rows[y+2])>=5)return y;
  return Math.round(frame.height*.37);
}
function neckCenter(frame,y){const [l,r]=dominantSpan(frame.rows[y-1]);return Math.round((l+r)/2);}
function walkGroup(view,direction,height,name,indices,offset){
  const stand=frames[`stand-${view}-${direction}`],cut=collar(stand),center=neckCenter(stand,cut);
  const nominal=median(indices.map(i=>sources[name].cells[i].height))/height;
  const samples=indices.map(i=>rasterCell(name,i,height,{factor:nominal}));
  const factor=nominal*median(samples.map(f=>f.height-collar(f)))/(stand.height-cut);
  indices.forEach((i,j)=>{
    const body=rasterCell(name,i,height,{factor,mirror:indices.length===4&&j===3});
    const y=collar(body),shift=center-neckCenter(body,y),left=Math.min(0,shift),right=Math.max(stand.width,shift+body.width);
    const pad=(row,x)=>'.'.repeat(x-left)+row+'.'.repeat(right-x-row.length);
    const rows=[...stand.rows.slice(0,cut).map(row=>pad(row,0)),...body.rows.slice(y).map(row=>pad(row,shift))];
    const occupied=rows.flatMap(row=>[...row].map((k,x)=>k!=='.'?x:-1).filter(x=>x>=0));
    const l=Math.min(...occupied),r=Math.max(...occupied);
    frames[`walk-${view}-${direction}-${offset+j}`]={rows:rows.map(row=>row.slice(l,r+1)),width:r-l+1,height:rows.length,anchor:{x:stand.anchor.x-left-l,y:rows.length-1},support:'floor'};
  });
}
async function renderFrame(frame,scale=1){const buffer=Buffer.alloc(frame.width*frame.height*4);frame.rows.forEach((row,y)=>[...row].forEach((key,x)=>{if(palette[key])buffer.set([...rgb(palette[key]),255],(y*frame.width+x)*4);}));return sharp(buffer,{raw:{width:frame.width,height:frame.height,channels:4}}).resize(frame.width*scale,frame.height*scale,{kernel:'nearest'}).png().toBuffer();}
async function main(){
  await Promise.all([['approved',2,1],['turn',3,1],['walk-front-rear',4,2],['walk-profile-rear',4,2],['walk-diagonal',4,1],['walk-opposite',3,2],['wave',3,2],['glasses',3,2],['stretch',3,2],['sit-transition',2,2],['desk',4,2],['leisure',4,2],['tiger-reach',3,2],['tiger-play-lap',3,2]].map(args=>source(...args)));
  for(const [v,height] of [['front',128],['isometric',108]]){
    put(`stand-${v}-front`,'approved',0,height);put(`stand-${v}-front-right`,'approved',1,height);
    for(const [i,d] of ['right','rear-right','rear'].entries())put(`stand-${v}-${d}`,'turn',i,height);
  }
  frames['stand-front-front']=frameReference(approved.front,{x:Math.floor(approved.front.width/2),y:127});frames['stand-isometric-front-right']=frameReference(approved.isometric,{x:Math.floor(approved.isometric.width/2),y:107});
  for(const [v,height] of [['front',128],['isometric',108]]){
    for(const [i,d] of ['front','rear'].entries())walkGroup(v,d,height,'walk-front-rear',[i*4,i*4+1,i*4+2,i*4+1],0);
    for(const [d,name,first,opposite] of [['right','walk-profile-rear',0,0],['front-right','walk-diagonal',0,1],['rear-right','walk-profile-rear',4,2]]){
      walkGroup(v,d,height,name,[first,first+1],0);
      walkGroup(v,d,height,'walk-opposite',[opposite,opposite+3],2);
    }
  }
  for(const name of ['wave','glasses','stretch'])paired(name,3,[128,108]);
  for(const [r,v] of ['front','isometric'].entries()){
    const transition=sources['sit-transition'],factor=Math.max(...transition.cells.slice(r*2,r*2+2).map(c=>c.height))/(r?100:118);
    for(let i=0;i<2;i++)put(`sit-transition-${v}-${i}`,'sit-transition',r*2+i,r?100:118,{factor,transition:r?'iso':'front',headRatio:.39});
    const desk=sources.desk,factorDesk=Math.max(...desk.cells.slice(r*4,r*4+4).map(c=>c.height))/(r?90:104);
    for(let i=0;i<4;i++)put(`desk-${v}-${i}`,'desk',r*4+i,r?90:104,{factor:factorDesk,seat:r?'iso':'front',headRatio:.40});
    const play=sources['tiger-play-lap'],factorPlay=Math.max(...play.cells.slice(r*3,r*3+2).map(c=>c.height))/(r?108:128);
    for(let i=0;i<2;i++)put(`play-${v}-${i}`,'tiger-play-lap',r*3+i,r?108:128,{factor:factorPlay,prop:true,mirror:r===1&&i===0});
    put(`lap-${v}`,'tiger-play-lap',r*3+2,r?73:86,{mirror:r===1,headRatio:.48});
  }
  paired('leisure',4,[88,74],{headRatio:.48});paired('tiger-reach',3,[93,78],{headRatio:.45});
  // Restore the thin teaser string where one-pixel sampling produced gaps.
  for(const [key,points] of [['play-front-1',[[39,97],[41,100],[41,101],[46,106],[48,107],[53,108],[56,111],[57,114]]],['play-isometric-1',[[42,83],[44,85],[44,86],[46,88],[49,89],[50,92],[53,92]]]]){
    const frame=frames[key],grid=frame.rows.map(row=>[...row]);
    for(let i=1;i<points.length;i++){let [x,y]=points[i-1];const [endX,endY]=points[i];while(x!==endX||y!==endY){if(x!==endX){x+=Math.sign(endX-x);if(grid[y][x]==='.')grid[y][x]='d';}if(y!==endY){y+=Math.sign(endY-y);if(grid[y][x]==='.')grid[y][x]='d';}}}
    frame.rows=grid.map(row=>row.join(''));
  }
  const keys=Object.keys(frames);
  const orderedKeys=['front','isometric'].flatMap(view=>keys.filter(key=>key.startsWith(`stand-${view}-`)||key.startsWith(`walk-${view}-`))).concat(keys.filter(key=>!key.startsWith('stand-')&&!key.startsWith('walk-')));
  const orderedFrames=Object.fromEntries(orderedKeys.map(key=>[key,frames[key]]));
  fs.writeFileSync(path.join(directory,'native-frames.json'),JSON.stringify(orderedFrames));
  // Store each complete sprite as editable native rows, with independent contact anchors.
  const out=["import type { AvatarAnimationFrame } from '../avatarAnimationTypes';", "import { APPROVED_AVATAR_STANDING } from './avatarProportions';",'', 'const palette = APPROVED_AVATAR_STANDING.front.palette;', 'function frame(rows: string[], x: number, y: number, support: AvatarAnimationFrame[\'support\']): AvatarAnimationFrame {', '  return { sprite: { rows, width: rows[0].length, height: rows.length, palette }, anchor: { x, y }, support };', '}', '', 'export const AVATAR_NATIVE_FRAMES = {'];
  for(const [key,f] of Object.entries(orderedFrames)){out.push(`  '${key}': frame([`,...f.rows.map(r=>`    '${r}',`),`  ], ${f.anchor.x}, ${f.anchor.y}, '${f.support}'),`);}out.push('} satisfies Record<string, AvatarAnimationFrame>;','');fs.writeFileSync(path.join(__dirname,'../src/engine/sprites/avatarAnimationFrames.ts'),out.join('\n'));
  // Art proof for visual inspection; the browser gallery supplies labels and playback.
  const groups=[['stand',Object.keys(frames).filter(k=>k.startsWith('stand-front'))],['walk',Object.keys(frames).filter(k=>k.startsWith('walk-isometric'))],['gestures',Object.keys(frames).filter(k=>/^(wave|glasses|stretch)-front/.test(k))],['seated',Object.keys(frames).filter(k=>/^(sit-transition|desk)-isometric/.test(k))],['floor',Object.keys(frames).filter(k=>/^(leisure|tiger-reach|play)-isometric|^lap-isometric/.test(k))]];
  for(const [name,keys] of groups){const scale=2,cellW=100*scale,cellH=135*scale,cols=Math.min(5,keys.length),overlays=[];for(const [i,key] of keys.entries()){const f=frames[key];overlays.push({input:await renderFrame(f,scale),left:(i%cols)*cellW+Math.round((cellW-f.width*scale)/2),top:Math.floor(i/cols)*cellH+cellH-(f.height+1)*scale});}await sharp({create:{width:cols*cellW,height:Math.ceil(keys.length/cols)*cellH,channels:4,background:'#e1d5c2'}}).composite(overlays).png().toFile(path.join(directory,`proof-${name}.png`));}
  console.log('Prepared',Object.keys(frames).length,'native artwork frames');
}
main().catch(error=>{console.error(error);process.exitCode=1;});


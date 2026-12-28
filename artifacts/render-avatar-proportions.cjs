/* eslint-disable @typescript-eslint/no-require-imports -- Offline native sprite preparation. */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const directory = path.join(__dirname, 'avatar-proportions');
const {palette} = require('./avatar-concepts/native-grids.json');
const colors = [
  ['k','#382829'],['h','#2b2526'],['j','#493938'],['a','#5d4841'],['d','#74534a'],['s','#b67d5d'],['m','#dca180'],['l','#f1b78f'],['n','#fbc49c'],['r','#bb6c60'],['b','#d68e7a'],['g','#99948e'],['i','#c5c4bc'],['e','#f6f3e9'],['t','#b8a18b'],['c','#d4bba0'],['f','#f1d8ba'],['w','#fae6ca'],['p','#393333'],['q','#4b4142'],['v','#302b2d'],['u','#625555'],
];
const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const samples=colors.map(([key,hex])=>({key,rgb:rgb(hex)}));
function nearest(r,g,b){let distance=Infinity,key='h';for(const sample of samples){const [sr,sg,sb]=sample.rgb;const score=(r-sr)**2+(g-sg)**2+(b-sb)**2;if(score<distance){distance=score;key=sample.key;}}return key;}
function bounds(data,info,half){let left=info.width,top=info.height,right=-1,bottom=-1;for(let y=0;y<info.height;y++)for(let x=Math.floor(half*info.width/2);x<Math.floor((half+1)*info.width/2);x++){if(data[(y*info.width+x)*4+3]<160)continue;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return {left,top,width:right-left+1,height:bottom-top+1};}
const hair = {k:'h',h:'h',j:'j',a:'a',p:'h',q:'j',v:'h',u:'a',d:'a'};
const dark = new Set(Object.keys(hair));
const cloth = new Set(['w','f','c','t']);
const skin = new Set(['n','l','m','s','b','r']);
function sampleUniform(data,info,box,height){
  const factor=box.height/height;
  const width=Math.round(box.width/factor),offset=(box.width-width*factor)/2;
  const rows=[];
  for(let y=0;y<height;y++){
    let row='';
    for(let x=0;x<width;x++){
      const counts=new Map();let opacity=0,rim=0;
      for(let sy=0;sy<5;sy++)for(let sx=0;sx<5;sx++){
        const px=Math.floor(box.left+offset+(x+(sx+.5)/5)*factor),py=Math.floor(box.top+(y+(sy+.5)/5)*factor);const i=(py*info.width+px)*4;
        if(data[i+3]<128)continue;
        opacity++;const k=nearest(data[i],data[i+1],data[i+2]);if(k==='i'||k==='e')rim++;counts.set(k,(counts.get(k)??0)+1);
      }
      if(opacity<12){row+='.';continue;}
      let best=[...counts].sort((a,b)=>b[1]-a[1])[0][0];
      if(y<height*.35&&rim>=7)best=(counts.get('e')??0)>=(counts.get('i')??0)?'e':'i';
      row+=best;
    }
    rows.push(row);
  }
  return {width,height,rows,palette};
}
function clean(sprite,seat=false){
  const grid=sprite.rows.map(r=>[...r]);
  for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++){
    const k=grid[y][x];if(k==='.')continue;
    const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!palette[sprite.rows[y+dy]?.[x+dx]]);
    const head=y<sprite.height*(seat?.30:.35);
    if(head&&dark.has(k))grid[y][x]=edge?'h':hair[k];
    else if(edge&&cloth.has(k)&&!head)grid[y][x]='d';
    else if(edge&&skin.has(k))grid[y][x]=head?'s':'d';
    else if(edge&&dark.has(k)&&!head)grid[y][x]='k';
  }
  const remaining=new Set();for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++)if(grid[y][x]!=='.')remaining.add(y*sprite.width+x);
  let largest=[];while(remaining.size){const q=[remaining.values().next().value],part=[];while(q.length){const n=q.pop();if(!remaining.delete(n))continue;part.push(n);q.push(n-sprite.width,n+sprite.width);if(n%sprite.width)q.push(n-1);if(n%sprite.width<sprite.width-1)q.push(n+1);}if(part.length>largest.length)largest=part;}
  const keep=new Set(largest);for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++)if(!keep.has(y*sprite.width+x))grid[y][x]='.';
  return {...sprite,rows:grid.map(r=>r.join(''))};
}

// The slender source's hair and sleeve contours exceed its target footprint.
// Redraw only the exterior silhouette into the narrower native grid; the
// interior face, glasses, folds, limb length, and pixel scale retain their
// original coordinates. No interpolation or row stretching is involved.
function redrawSlenderContour(sprite, view){
  const left=view==='front'?1:3;
  const width=view==='front'?43:36;
  const rows=sprite.rows.map((row,y)=>{
    const line=[...row.slice(left,left+width)];
    const head=y<sprite.height*.35;
    if(row[left-1]!=='.'&&line[0]!=='.')line[0]=head?'h':'k';
    if(row[left+width]!=='.'&&line[width-1]!=='.')line[width-1]=head?'h':'k';
    // Round the trimmed hair edge and dropped sleeve where the contour turns.
    if(view==='isometric'&&y>=12&&y<=23&&line[0]==='h'&&(y===12||y===23))line[0]='.';
    return line.join('');
  });
  return {...sprite,width,rows};
}
function redrawFullContour(sprite){
  // One added native pixel at the broadest shoulder/head edge, following the
  // existing stepped contour rather than stretching interior pixels.
  const rows=sprite.rows.map((row,y)=>{const line=[...row,'.'];if(y>=72&&y<=74){line[0]='k';line[1]='f';line[line.length-2]='f';line[line.length-1]='k';}return line.join('');});
  return {...sprite,width:sprite.width+1,rows};
}


// Native hand-retouched one-pixel glasses rims. Preserve lens interiors and
// eye placement from the paired drawings, joining sampled wire highlights.
function refineGlasses(sprite,id,view){
  const grid=sprite.rows.map(row=>[...row]);
  const mark=(y,xs,color='i')=>xs.forEach(x=>{grid[y][x]=color;});
  if(id==='20'&&view==='front'){
    mark(32,[9,20,25,35]);mark(34,[10,19,26,34]);mark(35,[11,18,27,33]);mark(36,[28,29,30,31,32]);
  }else if(id==='20'){
    mark(22,[19,20,21,22,30,31,32],'e');mark(23,[17,24,29,33]);mark(24,[16,25,28,34]);mark(25,[16,25,26,27,28,34]);mark(26,[16,25,28,34]);mark(27,[16,25,28,34]);mark(28,[17,24,29,34]);mark(29,[18,23,30,33]);mark(30,[19,20,21,22,31,32]);
  }else if(id==='30'&&view==='front'){
    mark(25,[14,15,16,17,18,29,30,31,32,33],'e');mark(26,[12,13,19,20,27,28,34,35]);mark(27,[11,21,26,36]);mark(28,[11,21,22,23,24,25,26,36]);mark(29,[11,21,26,36]);mark(30,[11,21,26,36]);mark(31,[11,21,26,36]);mark(32,[12,20,27,35]);mark(33,[13,19,28,34]);mark(34,[14,15,16,17,18,29,30,31,32,33]);
  }else if(id==='30'){
    mark(21,[20,21,22,23,31,32,33],'e');mark(22,[18,19,24,25,29,30,34,35]);mark(23,[17,26,29,35]);mark(24,[14,15,16,17,26,27,28,29,35]);mark(25,[17,26,29,35]);mark(26,[17,26,29,35]);mark(27,[18,25,30,34]);mark(28,[19,24,31,32,33]);mark(29,[20,21,22,23]);
  }else if(id==='40'&&view==='front'){
    mark(35,[12,21,28,38]);mark(36,[13,20,29,37]);mark(37,[14,15,16,17,18,19,31,32,33,34,35,36]);
  }else if(id==='40'){
    mark(22,[22,23,24,25,26,34,35,36],'e');mark(23,[20,21,27,33,37,38]);mark(24,[19,28,32,39]);mark(25,[19,28,29,30,31,32,39]);mark(26,[19,28,32,39]);mark(27,[19,28,32,39]);mark(28,[20,28,33,38]);mark(29,[20,27,33,37]);mark(30,[21,22,23,24,25,26,34,35,36]);
  }else if(id==='seat'&&view==='isometric'){
    mark(18,[12,13,14,18,19,20,21,22],'e');mark(19,[11,15,17,23]);mark(20,[11,15,16,17,24]);mark(21,[11,15,17,24,25,26,27,28]);mark(22,[11,15,17,24]);mark(23,[12,14,18,23]);mark(24,[13,19,20,21,22]);
  }
  return {...sprite,rows:grid.map(row=>row.join(''))};
}

async function raster(sprite,scale=1){const buffer=Buffer.alloc(sprite.width*sprite.height*4);sprite.rows.forEach((row,y)=>[...row].forEach((key,x)=>{if(!palette[key])return;buffer.set([...rgb(palette[key]),255],(y*sprite.width+x)*4)}));return sharp(buffer,{raw:{width:sprite.width,height:sprite.height,channels:4}}).resize(sprite.width*scale,sprite.height*scale,{kernel:'nearest'}).png().toBuffer();}

function writeModule(frames){
  const out=["import type { PixelSprite } from '../types';", "import { SELECTED_AVATAR } from './avatar';",'', '// Native paired artwork. Baseline reproduces the previous non-uniform scaling.', 'const palette = SELECTED_AVATAR.front.palette;', '', 'function sprite(rows: string[]): PixelSprite {', '  return { width: rows[0].length, height: rows.length, rows, palette };', '}', '', 'export interface AvatarProportionVariant {', "  id: 'baseline' | '20' | '30' | '40';", '  title: string;', '  front: PixelSprite;', '  isometric: PixelSprite;', '}', '', 'export const AVATAR_PROPORTION_VARIANTS: AvatarProportionVariant[] = ['];
  const names={baseline:'Current baseline','20':'20% wider','30':'30% wider','40':'40% wider'};
  for(const frame of frames.filter(f=>f.id!=='seat')){
    out.push('  {',`    id: '${frame.id}',`,`    title: '${names[frame.id]}',`);
    for(const view of ['front','isometric'])out.push(`    ${view}: sprite([`,...frame[view].rows.map(row=>`      '${row}',`),'    ]),');
    out.push('  },');
  }
  out.push('];','','/** User-approved Concept A silhouette. */',"export const APPROVED_AVATAR_PROPORTION_ID = '30' as const;", 'export const APPROVED_AVATAR_STANDING = AVATAR_PROPORTION_VARIANTS.find(variant => variant.id === APPROVED_AVATAR_PROPORTION_ID)!;', '', '/** Dedicated desk-facing seated pose with hip contact anchors. */','export const AVATAR_SEAT_STUDY = {');
  const seat=frames.find(frame=>frame.id==='seat');
  for(const view of ['front','isometric'])out.push(`  ${view}: sprite([`,...seat[view].rows.map(row=>`    '${row}',`),'  ]),');
  out.push('  anchors: { front: {x: 20, y: 78}, isometric: {x: 32, y: 67} },','};','');
  fs.writeFileSync(path.join(__dirname,'../src/engine/sprites/avatarProportions.ts'),out.join('\n'));
}

async function render(){
  const frames=[];
  const original = require('./avatar-concepts/native-grids.json').frames.find(frame=>frame.id==='A');
  const baseline={id:'baseline'};
  for(const [i,view] of ['front','isometric'].entries()){
    const width=i?30:36,height=i?108:128,source=original[view];
    const rows=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>source[Math.floor((y+.5)*source.length/height)][Math.floor((x+.5)*source[0].length/width)]).join(''));
    baseline[view]={width,height,rows,palette};
    fs.writeFileSync(path.join(directory,`baseline-${view}.png`),await raster(baseline[view]));
  }
  frames.push(baseline);
  for(const id of ['20','30','40','seat']){
    const {data,info}=await sharp(path.join(directory,'sources',id+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const result={id};
    for(const [i,view] of ['front','isometric'].entries()){
      const box=bounds(data,info,i),height=id==='seat'?(i?90:104):(i?108:128);
      result[view]=clean(sampleUniform(data,info,box,height),id==='seat');
      if(id==='20')result[view]=clean(redrawSlenderContour(result[view],view));
      if(id==='40'&&view==='front')result[view]=clean(redrawFullContour(result[view]));
      result[view]=refineGlasses(result[view],id,view);
      console.log(id,view,`${result[view].width} x ${height}`, 'source ratio', (box.width/box.height).toFixed(3));
      fs.writeFileSync(path.join(directory,`${id}-${view}.png`),await raster(result[view]));
    }
    frames.push(result);
  }
  fs.writeFileSync(path.join(directory,'native-grids.json'),JSON.stringify(frames,null,2));
  writeModule(frames);
  const scale=3,cellW=60*scale,cellH=132*scale,overlays=[];
  for(const [i,frame] of frames.entries())for(const [j,view] of ['front','isometric'].entries()){
    const sprite=frame[view];overlays.push({input:await raster(sprite,scale),left:(i*2+j)*cellW+Math.floor((cellW-sprite.width*scale)/2),top:cellH-(sprite.height+1)*scale});
  }
  await sharp({create:{width:cellW*frames.length*2,height:cellH,channels:4,background:'#e1d5c2'}}).composite(overlays).png().toFile(path.join(directory,'native-proof.png'));
}
render();

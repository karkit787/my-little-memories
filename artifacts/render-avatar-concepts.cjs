/* eslint-disable @typescript-eslint/no-require-imports -- Offline asset conversion. */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const directory = path.join(__dirname, 'avatar-concepts');
const designs = [
  { id: 'A', height: 64, width: 25, title: 'Soft rounded chibi' },
  { id: 'B', height: 73, width: 29, title: 'Contemporary casual', headHeight: 24, headFraction: 0.215 },
  { id: 'C', height: 48, width: 23, title: 'Compact cozy life-sim', headHeight: 20, headFraction: .40 },
];
// Source ramp -> room-compatible output ramp. The silver rim stays distinct
// from the warm face and cloth; no intermediate alpha or antialiasing remains.
const colors = [
  ['k', '#382829', '#372d29'], ['h', '#2b2526', '#2c2625'], ['j', '#493938', '#453a36'], ['a', '#5d4841', '#594a41'],
  ['d', '#74534a', '#795e50'], ['s', '#b67d5d', '#af7d64'], ['m', '#dca180', '#c39376'], ['l', '#f1b78f', '#d6a589'],
  ['n', '#fbc49c', '#dfb497'], ['r', '#bb6c60', '#ac655c'], ['b', '#d68e7a', '#c18573'],
  ['g', '#99948e', '#a29f99'], ['i', '#c5c4bc', '#c3c5bf'], ['e', '#f6f3e9', '#f0eee6'],
  ['t', '#b8a18b', '#b7a797'], ['c', '#d4bba0', '#d5c5ad'], ['f', '#f1d8ba', '#e8dcc6'], ['w', '#fae6ca', '#f3ead7'],
  ['p', '#393333', '#383438'], ['q', '#4b4142', '#4c484b'], ['v', '#302b2d', '#2d2a2e'], ['u', '#625555', '#60595b'],
];
const rgb = (hex) => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const samples = colors.map(([key, source]) => ({ key, rgb: rgb(source) }));
const palette = Object.fromEntries([['.', null], ...colors.map(([key,,target]) => [key, target])]);
function nearest(r, g, b) {
  let key = 'h', distance = Infinity;
  for (const sample of samples) {
    const [sr,sg,sb] = sample.rgb;
    const score = (r-sr)**2 + (g-sg)**2 + (b-sb)**2;
    if (score < distance) { distance = score; key = sample.key; }
  }
  return key;
}
function bounds(data, info, half) {
  let left = info.width, top = info.height, right = 0, bottom = 0;
  for (let y = 0; y < info.height; y++) for (let x = Math.floor(half*info.width/2); x < Math.floor((half+1)*info.width/2); x++) {
    if (data[(y*info.width+x)*4+3] < 160) continue;
    left = Math.min(left,x); right = Math.max(right,x); top = Math.min(top,y); bottom = Math.max(bottom,y);
  }
  return { left, top, width: right-left+1, height: bottom-top+1 };
}
function sampleSprite(data, info, box, design) {
  const { width, height } = design;
  const rows = [];
  for (let y=0; y<height; y++) {
    let row = '';
    for (let x=0; x<width; x++) {
      // Several interior samples per native pixel preserve intentional color clusters.
      // For B, a deliberate head/body scale adjustment keeps glasses readable.
      const counts = new Map(); let opaque = 0, rim = 0;
      for (let sy=0; sy<5; sy++) for (let sx=0; sx<5; sx++) {
        const px = Math.min(box.left+box.width-1, Math.floor(box.left+(x+(sx+.5)/5)*box.width/width));
        const v = y+(sy+.5)/5;
        const fraction = !design.headHeight ? v/height : v<design.headHeight ? v/design.headHeight*design.headFraction : design.headFraction+(v-design.headHeight)/(height-design.headHeight)*(1-design.headFraction);
        const py = Math.min(box.top+box.height-1, Math.floor(box.top+fraction*box.height));
        const i=(py*info.width+px)*4;
        if (data[i+3] < 128) continue;
        opaque++;
        const key = nearest(data[i],data[i+1],data[i+2]);
        if (key==='i'||key==='e') rim++;
        counts.set(key,(counts.get(key)||0)+1);
      }
      if(opaque<13) { row+='.'; continue; }
      const best = [...counts].sort((a,b)=>b[1]-a[1])[0][0];
      // Preserve narrow silver wire highlights on the face rather than blurring
      // them into a skin-colored cluster during raster reduction.
      row += y<height*.40 && rim>=5 ? (counts.get('e')||0) >= (counts.get('i')||0) ? 'e':'i' : best;
    }
    rows.push(row);
  }
  return {width,height,rows,palette};
}

// A second, intentional native pixel pass removes sample artifacts and preserves
// silhouette edges and 1px wire frames. Each facial drawing is authored for the
// corresponding view, keeping the far lens narrower in three-quarter views.
function refine(sprite, id, view) {
  const grid = sprite.rows.map(row => [...row]);
  const headEnd = id === 'A' ? 24 : id === 'B' ? 22 : 20;
  const hairEnd = id === 'A' ? 15 : id === 'B' ? 13 : 12;
  const dark = new Set(['k','h','j','a','p','q','v','u','d']);
  const cloth = new Set(['w','f','c','t']);
  const skin = new Set(['n','l','m','s','b','r']);
  const hairColors = {k:'h',h:'h',p:'h',v:'h',j:'j',q:'j',u:'a',a:'a',d:'a'};
  for (let y=0;y<sprite.height;y++) for(let x=0;x<sprite.width;x++) {
    const key = grid[y][x];
    if (key==='.') continue;
    const edge = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !sprite.palette[sprite.rows[y+dy]?.[x+dx]]);
    if (y<hairEnd && dark.has(key)) grid[y][x] = edge?'h':hairColors[key];
    else if (edge && cloth.has(key) && y>headEnd) grid[y][x]='d';
    else if (edge && skin.has(key)) grid[y][x]=y<headEnd?'s':'d';
    else if (edge && y>headEnd && dark.has(key)) grid[y][x]='k';
  }
  const patch=(x,y,rows)=>rows.forEach((row,dy)=>[...row].forEach((key,dx)=>{if(key!=='.')grid[y+dy][x+dx]=key}));
  // The cheeks and lens interiors retain the warm skin ramp. The silver upper
  // highlights, muted lower rims, bridge and narrow eyes are distinct clusters.
  if(id==='A' && view==='front') {
    patch(5,13,['..iei..','.imlmi.','ilhhlli','illllli','illllli','.illli.','..ggg..']);
    patch(13,13,['..iei..','.imlmi.','illhhli','illllli','illllli','.illli.','..ggg..']);
    patch(4,15,['i.......i.......i']);
    patch(11,19,['lml']); patch(11,21,['rrr']);
  } else if(id==='A') {
    patch(9,13,['..iei..','.imlmi.','illhhli','illllli','illllli','.illli.','..ggg..']);
    patch(17,14,['.iei.','imhmi','ilhli','illli','illli','.ggg.']);
    patch(8,15,['i.......i']); patch(16,19,['m']); patch(16,21,['rrr']); patch(11,23,['mlll']);
  } else if(id==='B' && view==='front') {
    patch(7,11,['..iei..','.imlmi.','ilhhlli','illllli','illllli','.illli.','..ggg..']);
    patch(15,11,['..iei..','.imlmi.','illhhli','illllli','illllli','.illli.','..ggg..']);
    patch(6,13,['i.......i.......i']); patch(13,17,['lml']); patch(13,18,['lll']); patch(13,19,['rrr']);
  } else if(id==='B') {
    patch(12,11,['..iei..','.imlmi.','illhhli','illllli','illllli','.illli.','..ggg..']);
    patch(20,12,['.iei.','imhmi','ilhli','illli','illli','.ggg.']);
    patch(11,13,['i.......i']); patch(19,17,['ml']); patch(19,19,['rr']);
  } else if(view==='front') {
    patch(4,10,['..iei..','.imnmi.','inhhnni','innnnni','innnnni','.innni.','..ggg..']);
    patch(12,10,['..iei..','.imnmi.','innhhni','innnnni','innnnni','.innni.','..ggg..']);
    patch(3,12,['i.......i.......i']); patch(10,16,['nmn']); patch(10,17,['rrr']); patch(10,18,['nnn']);
  } else {
    patch(8,10,['..iei..','.imnmi.','innhhni','innnnni','innnnni','.innni.','..ggg..']);
    patch(16,11,['.iei.','imhmi','inhni','innni','innni','.ggg.']);
    patch(7,12,['i.......i']); patch(15,16,['m']); patch(15,18,['rr']);
  }
  // Keep the largest four-connected silhouette, including the glasses temples.
  const remaining = new Set();
  for (let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++)if(grid[y][x]!=='.')remaining.add(y*sprite.width+x);
  let largest = [];
  while(remaining.size){
    const queue=[remaining.values().next().value], connected=[];
    while(queue.length){const point=queue.pop();if(!remaining.delete(point))continue;connected.push(point);queue.push(point-sprite.width,point+sprite.width);if(point%sprite.width)queue.push(point-1);if(point%sprite.width<sprite.width-1)queue.push(point+1);}
    if(connected.length>largest.length)largest=connected;
  }
  const keep=new Set(largest);
  for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++)if(!keep.has(y*sprite.width+x))grid[y][x]='.';
  return {...sprite,rows:grid.map(row=>row.join(''))};
}

async function raster(sprite, scale=1) {
  const buffer=Buffer.alloc(sprite.width*sprite.height*4);
  sprite.rows.forEach((row,y)=>[...row].forEach((key,x)=>{if(!palette[key])return;const i=(y*sprite.width+x)*4;buffer.set([...rgb(palette[key]),255],i)}));
  return sharp(buffer,{raw:{width:sprite.width,height:sprite.height,channels:4}}).resize(sprite.width*scale,sprite.height*scale,{kernel:'nearest'}).png().toBuffer();
}
(async()=>{
  const result=[];
  for(const design of designs){
    const {data,info}=await sharp(path.join(directory,'sources',design.id+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const front=refine(sampleSprite(data,info,bounds(data,info,0),design),design.id,'front');
    const isometric=refine(sampleSprite(data,info,bounds(data,info,1),design),design.id,'isometric');
    result.push({id:design.id,title:design.title,front,isometric});
    for (const [view,sprite] of Object.entries({front,isometric})) fs.writeFileSync(path.join(directory,`${design.id}-${view}.png`),await raster(sprite));
  }
  const frames=result.map(({id,title,front,isometric})=>({id,title,front:front.rows,isometric:isometric.rows}));
  fs.writeFileSync(path.join(directory,'native-grids.json'),JSON.stringify({palette,frames},null,2));
  // A simple image-only proof, in A/B/C order with front then isometric.
  const scale=6,cellW=38*scale,cellH=78*scale;
  const overlays=[];
  for (let i=0;i<result.length;i++) for(const [j,view] of ['front','isometric'].entries()) {
    const sprite=result[i][view];
    overlays.push({input:await raster(sprite,scale),left:(i*2+j)*cellW+Math.floor((cellW-sprite.width*scale)/2),top:cellH-(sprite.height+2)*scale});
  }
  await sharp({create:{width:cellW*6,height:cellH,channels:4,background:'#e1d5c2'}}).composite(overlays).png().toFile(path.join(directory,'native-proof.png'));
})();


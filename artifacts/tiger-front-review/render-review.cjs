const ts=require('typescript'),fs=require('fs'),sharp=require('sharp'),assert=require('node:assert/strict');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {FRONT_TIGER_STUDY:study}=require('../../src/engine/sprites/frontTigerStudy.ts');
const {LEGACY_TIGER_SPRITES:old}=require('../../src/engine/sprites/tiger.ts');
const {ISO_TIGER_FOUNDATION:iso}=require('../../src/engine/sprites/isometricTiger.ts');
const {rasterFrontTiger}=require('../../src/engine/tigerScale.ts');
const poses=Object.keys(study);
const colors=(v)=>Buffer.from(v.slice(1),'hex');
const metrics=f=>{const points=[];let ink=0;f.rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(f.palette[c]){points.push([x,y]);if(c==='k')ink++;}}));const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return {left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs)+1,height:Math.max(...ys)-Math.min(...ys)+1,opaque:points.length,ink};};
for(const [pose,frames] of Object.entries(study))for(const f of frames){
  const opaque=new Set();f.rows.forEach((row,y)=>{assert.equal(row.length,64);[...row].forEach((c,x)=>{if(f.palette[c])opaque.add(y*64+x);});});
  const reached=new Set(),q=[opaque.values().next().value];while(q.length){const i=q.pop();if(reached.has(i)||!opaque.has(i))continue;reached.add(i);q.push(i-1,i+1,i-64,i+64);}
  assert.equal(reached.size,opaque.size,pose+' silhouette');
}
const W=840,H=800,buf=Buffer.alloc(W*H*3);for(let i=0;i<buf.length;i+=3)colors('#e1d5c2').copy(buf,i);
function draw(f,x,y,scale,anchor,flip=false){
 f.rows.forEach((r,j)=>[...r].forEach((c,i)=>{if(!f.palette[c])return;const color=colors(f.palette[c]);for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const px=x+((flip?f.width-1-i:i)-anchor.x)*scale+dx,py=y+(j-anchor.y)*scale+dy;color.copy(buf,(py*W+px)*3);}}));
}
const labels=['Existing front','Proposed front','Current isometric'];let svg='<svg width="'+W+'" height="'+H+'"><g fill="#352c29" font-family="Arial" font-size="18">';
labels.forEach((l,i)=>svg+='<text text-anchor="middle" x="'+(140+i*280)+'" y="28">'+l+'</text>');
for(let i=0;i<poses.length;i++){const p=poses[i],y=134+i*140;draw(rasterFrontTiger(old[p==='standing'?'walk':p].frames[p==='walk'?2:0],1.35),140,y,4,{x:16,y:23});draw(study[p][p==='walk'?6:0],420,y,2,{x:32,y:46});draw(iso[p].frames[p==='walk'?6:0],700,y,3,{x:21,y:32},true);svg+='<text text-anchor="middle" x="420" y="'+(y+26)+'">'+p+'</text>';}
svg+='</g></svg>';
(async()=>{await sharp(buf,{raw:{width:W,height:H,channels:3}}).composite([{input:Buffer.from(svg)}]).png().toFile('artifacts/tiger-front-review/poses.png');
const stats=poses.map(p=>({pose:p,old:metrics(old[p==='standing'?'walk':p].frames[0]),raster:metrics(rasterFrontTiger(old[p==='standing'?'walk':p].frames[0],1.35)),proposed:metrics(study[p][0]),iso:metrics(iso[p].frames[0])}));console.log(JSON.stringify(stats,null,2));})();

async function roomMockup() {
  const src='artifacts/avatar-live/standing-front.png';
  const input=await sharp(src).metadata();
  // Existing approved room/avatar screenshot. Place each proposed sprite in
  // an unoccupied floor patch alongside the current Tiger at the same depth.
  const tiles=[];
  for(const pose of poses){
    const f=study[pose][pose==='walk'?6:0];
    const raw=Buffer.alloc(f.width*f.height*4);
    f.rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(f.palette[c]){colors(f.palette[c]).copy(raw,(y*f.width+x)*4);raw[(y*f.width+x)*4+3]=255;}}));
    const scale=input.width/400/2;
    const sprite=await sharp(raw,{raw:{width:f.width,height:f.height,channels:4}}).resize(Math.round(f.width*scale),Math.round(f.height*scale),{kernel:'nearest'}).png().toBuffer();
    const composed=await sharp(src).composite([{input:sprite,left:Math.round(675-32*scale),top:Math.round(741-46*scale)}]).png().toBuffer(); const overlay=await sharp(composed).extract({left:260,top:320,width:720,height:460}).png().toBuffer();
    tiles.push(overlay);
  }
  tiles.push(await sharp('artifacts/avatar-live/standing-isometric.png').extract({left:360,top:240,width:720,height:460}).png().toBuffer());
  const width=1440,height=3*492;
  const layers=tiles.map((input,i)=>({input,left:(i%2)*720,top:Math.floor(i/2)*492+32}));
  const title='<svg width="'+width+'" height="'+height+'"><g fill="#352c29" font-family="Arial" font-size="19">'+poses.map((p,i)=>'<text x="'+((i%2)*720+12)+'" y="'+(Math.floor(i/2)*492+23)+'">'+p+' · existing Tiger (left), proposed (right)</text>') .join('')+'<text x="732" y="1007">Current isometric room reference</text></g></svg>';
  await sharp({create:{width,height,channels:3,background:'#e1d5c2'}}).composite([...layers,{input:Buffer.from(title)}]).png().toFile('artifacts/tiger-front-review/room-size.png');
}
roomMockup().catch(e=>{console.error(e);process.exitCode=1;});




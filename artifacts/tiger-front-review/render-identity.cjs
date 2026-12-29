const ts=require('typescript'),fs=require('fs'),sharp=require('sharp'),assert=require('node:assert/strict');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {FRONT_TIGER_STUDY:rejected}=require('../../src/engine/sprites/frontTigerStudy.ts');
const {LEGACY_TIGER_SPRITES:old}=require('../../src/engine/sprites/tiger.ts');
const {ISO_TIGER_FOUNDATION:iso}=require('../../src/engine/sprites/isometricTiger.ts');
const {FRONT_IDENTITY_STUDIES:studies,IDENTITY_POSES:poses,IDENTITY_SCALE:scale,IDENTITY_ANCHOR:anchor}=require('../../src/engine/sprites/frontTigerIdentityStudy.ts');
const dir='artifacts/tiger-front-review';
const colors=v=>Buffer.from(v.slice(1),'hex');
function bounds(f){
  const points=[];f.rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(f.palette[c])points.push([x,y]);}));
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys);
  return {left,top,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1};
}
function sprite(f){
  const raw=Buffer.alloc(f.width*f.height*4);
  f.rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(f.palette[c]){colors(f.palette[c]).copy(raw,(y*f.width+x)*4);raw[(y*f.width+x)*4+3]=255;}}));
  return sharp(raw,{raw:{width:f.width,height:f.height,channels:4}});
}
const labels=['Existing front','Rejected proposal','Option A','Option B','Approved isometric'];
const titles=['Standing','Sitting','Human sitting'];
async function main(){
  const W=1150,H=550,cell=230,layers=[];
  let title='<svg width="'+W+'" height="'+H+'"><g fill="#352c29" font-family="Arial" font-size="18">';
  labels.forEach((l,i)=>title+='<text text-anchor="middle" x="'+(115+i*cell)+'" y="25">'+l+'</text>');
  for(const [i,p] of poses.entries()){
    const entries=[old[p==='standing'?'walk':p].frames[0],rejected[p][0],studies.A[p],studies.B[p],iso[p].frames[0]];
    for(const [j,f] of entries.entries()){
      const b=bounds(f), factor=132/Math.max(b.width,b.height),w=Math.round(b.width*factor),h=Math.round(b.height*factor);
      const crop=await sprite(f).extract(b).png().toBuffer();
      const rendered=sharp(crop).resize(w,h,{kernel:'nearest'}); if(p==='standing' && j>=2)rendered.flop(); const image=await rendered.png().toBuffer();
      layers.push({input:image,left:Math.round(j*cell+(cell-w)/2),top:Math.round(185+i*172-h)});
    }
    title+='<text text-anchor="middle" x="575" y="'+(205+i*172)+'">'+titles[i]+'</text>';
  }
  title+='</g></svg>';
  await sharp({create:{width:W,height:H+20,channels:3,background:'#e1d5c2'}}).composite([...layers,{input:Buffer.from(title),top:0,left:0}]).png().toFile(dir+'/identity-comparison.png');
  for(const [option,frames] of Object.entries(studies))for(const [pose,f] of Object.entries(frames)){
    assert.equal(f.rows.length,34);
    const opaque=new Set();
    f.rows.forEach((row,y)=>{assert.equal(row.length,42);[...row].forEach((c,x)=>{assert.ok(c in f.palette);if(f.palette[c])opaque.add(y*42+x);});});
    const visited=new Set(),queue=[opaque.values().next().value];
    while(queue.length){const i=queue.pop();if(visited.has(i)||!opaque.has(i))continue;visited.add(i);queue.push(i-1,i+1,i-42,i+42);}
    assert.equal(visited.size,opaque.size,option+' '+pose+' disconnected pixels'); console.log(option,pose,bounds(f),'connected');
  }
  const src='artifacts/avatar-live/standing-front.png';
  const {width}=await sharp(src).metadata();
  const k=width/400*scale;
  const tiles=[];
  for(const p of poses){
    const overlays=[];
    for(const [j,option] of ['A','B'].entries()){
      const f=studies[option][p];
      const rendered=sprite(f).resize(Math.round(f.width*k),Math.round(f.height*k),{kernel:'nearest'});if(p==='standing')rendered.flop();const image=await rendered.png().toBuffer();
      overlays.push({input:image,left:Math.round(680+145*j-anchor.x*k),top:Math.round(741-anchor.y*k)});
    }
    const full=await sharp(src).composite(overlays).png().toBuffer();
    tiles.push(await sharp(full).extract({left:260,top:320,width:720,height:460}).png().toBuffer());
  }
  const rw=720,rh=492*3,roomTitle='<svg width="'+rw+'" height="'+rh+'"><g fill="#352c29" font-family="Arial" font-size="18">'+poses.map((p,i)=>'<text x="12" y="'+(i*492+23)+'">'+titles[i]+' — Existing Tiger · A · B</text>').join('')+'</g></svg>';
  await sharp({create:{width:rw,height:rh,channels:3,background:'#e1d5c2'}}).composite([...tiles.map((input,i)=>({input,left:0,top:32+i*492})),{input:Buffer.from(roomTitle)}]).png().toFile(dir+'/identity-room-scale.png');
}
main().catch(e=>{console.error(e);process.exitCode=1;});



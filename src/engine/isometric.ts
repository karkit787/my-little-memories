import { colorMix } from './atmosphere';
import { PALETTE as P } from './palette';
import { drawOutdoor } from './outdoor';
import { drawSprite, fillPx } from './renderer';
import { ISO_TIGER_SPRITES, ISO_TIGER_REAR, ISO_PLANT } from './sprites/isometric';
import { renderMemoryRoom } from './roomScene';
import { getTigerSubtitle } from './tigerFsm';
import { InteractiveHitbox, PixelSprite } from './types';
import {
  projectIso as p, worldObjects, worldGeometry as g, WORLD_ROOM, ISO_SIZE, ISO_SCALE,
  tigerRoomPoint, roomPoint, WorldBounds, SurfaceAttachment, attachmentBounds,
  surfacePoint, shelfSurfaces, albumAttachment, shelfDecorations, SHELF_BOARD_THICKNESS,
  SHELF_SIDE_THICKNESS, desktopSurface, riserSurface, chairSurface, floorSurface, deskAttachments,
} from './world';
import { orderSpatialLayers, SpatialLayer } from './isometricDepth';
import { buildNavGraph } from './navigation';
import { FLOOR_PLANK, WINDOW_GRID } from './geometry';

export { ISO_SIZE } from './world';
type Point = {x:number;y:number};
type Frame = Parameters<typeof renderMemoryRoom>[1];
let architectureCache: HTMLCanvasElement | undefined;
const enlargedTiger = new WeakMap<PixelSprite, PixelSprite>();
const glowCache = new Map<string,HTMLCanvasElement>();
function cachedGlow(ctx:CanvasRenderingContext2D,x:number,y:number,radius:number,color:string,intensity:number){
  if(intensity<=.02)return;
  const key=color+radius;
  let canvas=glowCache.get(key);
  if(!canvas){
    canvas=document.createElement('canvas');canvas.width=canvas.height=radius*2+1;
    const target=canvas.getContext('2d');if(!target)return;
    // Ordered dither between small alpha steps avoids a hard circular core.
    const dither=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    target.fillStyle=color;
    for(let yy=0;yy<canvas.height;yy++)for(let xx=0;xx<canvas.width;xx++){
      const distance=Math.hypot(xx-radius,yy-radius)/radius;
      if(distance>=1)continue;
      const alpha=.38*Math.pow(1-distance,1.65);
      const level=alpha*32,base=Math.floor(level);
      target.globalAlpha=(base+(level-base>dither[(yy%4)*4+xx%4]/16?1:0))/32;
      target.fillRect(xx,yy,1,1);
    }
    glowCache.set(key,canvas);
  }
  ctx.save();ctx.globalAlpha=Math.min(1,intensity);ctx.drawImage(canvas,Math.round(x)-radius,Math.round(y)-radius);ctx.restore();
}
export function renderIsometric(ctx:CanvasRenderingContext2D, frame:Frame):InteractiveHitbox[] {
  const {environment:env,albums,tiger,elapsedMs,hoveredId}=frame;
  const hits:InteractiveHitbox[]=[];
  const layers:SpatialLayer[]=[];
  const attachments:SurfaceAttachment[]=[];
  let spatialPass=false;
  function volume(x:number,depth:number,elevation:number,width:number,length:number,height:number):WorldBounds {
    return {x,depth,elevation,width,length,height};
  }
  function layer(id:string,bounds:WorldBounds,draw:()=>void,after?:string[]) {
    layers.push({id,bounds,draw,after});
  }
  function attached(a:SurfaceAttachment,draw:()=>void,after:string[],bounds=attachmentBounds(a),layerId=a.id) {
    attachments.push(a);layer(layerId,bounds,draw,after);
  }
  function occlude(points:Point[]) {
    if(!spatialPass||!hits.length)return;
    const xs=points.map(q=>q.x),ys=points.map(q=>q.y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    for(const hit of hits){
      if(left<hit.x+hit.width&&right>hit.x&&top<hit.y+hit.height&&bottom>hit.y)
        (hit.occludedBy??=[]).push(points);
    }
  }
  const shade=(c:string,t:number)=>colorMix(c,'#211b1a',t);
  function poly(points:Point[],color:string,outline?:string) {
    ctx.beginPath(); points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();
    ctx.fillStyle=color;ctx.fill();
    if(outline){ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke();}
  }
  function box(x:number,y:number,z:number,w:number,d:number,h:number,c:string,highlight=false,project=p) {
    const b=project(x+w,y,z),c0=project(x+w,y+d,z),d0=project(x,y+d,z);
    const A=project(x,y,z+h),B=project(x+w,y,z+h),C=project(x+w,y+d,z+h),D=project(x,y+d,z+h);
    const edge=highlight?P.goldBright:shade(c,.30);
    const faces=[[B,b,c0,C],[D,C,c0,d0],[A,B,C,D]];
    poly(faces[0],shade(c,.22),edge);poly(faces[1],shade(c,.075),edge);poly(faces[2],c,edge);
    faces.forEach(occlude);
    return [A,B,b,c0,d0,D];
  }
  function hit(id:string,kind:InteractiveHitbox['kind'],label:string,points:Point[],subtitle?:string) {
    const x=Math.min(...points.map(q=>q.x)),y=Math.min(...points.map(q=>q.y));
    hits.unshift({id,kind,label,subtitle,x,y,width:Math.max(...points.map(q=>q.x))-x,height:Math.max(...points.map(q=>q.y))-y,polygon:points});
  }
  function panel(x:number,y:number,z:number,w:number,h:number,c:string) {
    const points=[p(x,y,z),p(x+w,y,z),p(x+w,y,z+h),p(x,y,z+h)];
    poly(points,c,shade(c,.42));occlude(points);return points;
  }
  const {width:roomW,depth:roomD,height:wallH}=WORLD_ROOM;
  ctx.clearRect(0,0,ISO_SIZE.width,ISO_SIZE.height);
  if(!architectureCache){
    const target=ctx;
    architectureCache=document.createElement('canvas');
    architectureCache.width=ISO_SIZE.width;architectureCache.height=ISO_SIZE.height;
    const cacheContext=architectureCache.getContext('2d');
    if(cacheContext)ctx=cacheContext;
    box(0,0,-7,roomW,roomD,7,P.walnutDark);
  for(let y=0;y<roomD;y+=FLOOR_PLANK.depth) {
    for(let x=FLOOR_PLANK.firstSeam-FLOOR_PLANK.width+((y/FLOOR_PLANK.depth)%2?FLOOR_PLANK.stagger:0);x<roomW;x+=FLOOR_PLANK.width){
      const left=Math.max(0,x),right=Math.min(roomW,x+FLOOR_PLANK.width),d=Math.min(FLOOR_PLANK.depth,roomD-y);
      const c=[P.walnutMid,colorMix(P.walnutMid,P.walnutLight,.25),colorMix(P.walnutMid,P.walnutLight,.45),colorMix(P.walnutMid,P.walnutDark,.16)][Math.abs(Math.floor(x/FLOOR_PLANK.width)+y/FLOOR_PLANK.depth)%4];
      poly([p(left,y),p(right,y),p(right,y+d),p(left,y+d)],c,P.walnutDark);
            if(right-left>14){
        for(let n=0;n<3;n++){
          const start=left+3+(Math.abs(x+y+n*7)%8),end=Math.max(start+2,right-4-(Math.abs(x+y+n*3)%10));
          const yy=y+1.6+n*2.2;
          poly([p(start,yy),p(end,yy),p(end,yy+.4),p(start,yy+.4)],colorMix(c,n===1?P.walnutHighlight:P.walnutDark,n===1?.28:.16));
        }
        const knot=left+8+Math.abs(x+y)%Math.max(1,right-left-15);
        poly([p(knot-2,y+5),p(knot,y+4),p(knot+3,y+5),p(knot,y+6)],shade(c,.14));
      }
    }
  }
  box(0,-5,0,roomW,5,wallH,P.wallBase);
  box(-5,0,0,5,roomD,wallH,P.wallShadow);
  box(0,0,0,roomW,2,5,P.wallBright);
  box(0,0,0,2,roomD,5,P.wallBright);
    ctx=target;
  }
  ctx.drawImage(architectureCache,0,0);
  for(let i=0;i<4;i++){
    ctx.save();ctx.globalAlpha=.08-i*.014;
    poly([p(i*2,0,0),p(i*2+2,0,0),p(i*2+2,0,wallH),p(i*2,0,wallH)],P.inkSoft);
    poly([p(0,i*2,0),p(0,i*2+2,0),p(0,i*2+2,wallH),p(0,i*2,wallH)],P.inkSoft);
    ctx.restore();
  }
  const win=p(32,1,120);
  ctx.save();ctx.translate(win.x,win.y);ctx.transform(ISO_SCALE,ISO_SCALE/2,0,ISO_SCALE,0,0);
  const windowW=132,windowH=44;
  fillPx(ctx,-3,-3,windowW+6,windowH+6,P.ink);
  fillPx(ctx,-2,-2,windowW+4,windowH+4,P.metalDark);
  drawOutdoor(ctx,0,0,windowW,windowH,env,elapsedMs);
  for(let x=WINDOW_GRID.step;x<windowW;x+=WINDOW_GRID.step)fillPx(ctx,x,0,1,windowH,P.metalDark);
  for(let y=WINDOW_GRID.step;y<windowH;y+=WINDOW_GRID.step)fillPx(ctx,0,y,windowW,1,P.metalDark);
  for(let i=1;i<WINDOW_GRID.majorPanes;i++)fillPx(ctx,windowW*i/WINDOW_GRID.majorPanes-1,0,2,windowH,P.metalDeep);
  ctx.restore();
  box(29,1,74,windowW+6,7,3,P.wallBright);
  box(29,7,74,windowW+6,1,1,P.wallDeep);

  // Narrow wall contact shading and stepped sunlight patches, kept on room surfaces.
  for(let i=0;i<4;i++){
    ctx.save();ctx.globalAlpha=.09-i*.018;
    poly([p(0,i*2),p(roomW,i*2),p(roomW,i*2+2),p(0,i*2+2)],P.walnutDeep);
    poly([p(i*2,0),p(i*2+2,0),p(i*2+2,roomD),p(i*2,roomD)],P.walnutDeep);
    ctx.restore();
  }
  if(env.theme.sunbeamAlpha>.01){
    ctx.save();
    for(let i=0;i<4;i++){
      const a=39+i*27;
      ctx.globalAlpha=env.theme.sunbeamAlpha*.34;
      poly([p(a,24),p(a+23,24),p(a+75,147),p(a+52,147)],env.theme.sunbeamColor);
    }
    ctx.restore();
  }
  function shadow(x:number,y:number,w:number,d:number) {
    ctx.save();ctx.globalAlpha=.22;
    poly([p(x+2,y+2),p(x+w+4,y+2),p(x+w+4,y+d+4),p(x+2,y+d+4)],P.ink);
    ctx.restore();
  }
  for(const obj of [worldObjects.shelfLeft,worldObjects.shelfRight,worldObjects.desk,worldObjects.wardrobe,worldObjects.fan]) shadow(obj.x,obj.depth,obj.width,obj.length);
  ctx.save();ctx.globalAlpha=.22;
  poly([[-2,-2],[chairSurface.width+2,-2],[chairSurface.width+2,chairSurface.length+2],[-2,chairSurface.length+2]].map(([u,v])=>{
    const q=surfacePoint(chairSurface,u,v,-chairSurface.origin.elevation);return p(q.x,q.depth,q.elevation);
  }),P.ink);
  ctx.restore();
  function contact(a:SurfaceAttachment) {
    const b=attachmentBounds(a),z=b.elevation;
    ctx.save();ctx.globalAlpha=.24;
    poly([p(b.x,b.depth,z),p(b.x+b.width+.7,b.depth,z),p(b.x+b.width+.7,b.depth+b.length+.5,z),p(b.x,b.depth+b.length+.5,z)],P.ink);
    ctx.restore();
  }
  function supportedSprite(a:SurfaceAttachment,sprite:PixelSprite) {
    contact(a);
    const b=attachmentBounds(a),q=p(b.x+b.width/2,b.depth+b.length/2,b.elevation);
    const last=sprite.rows.length-1-[...sprite.rows].reverse().findIndex(row=>[...row].some(ch=>sprite.palette[ch]));
    drawSprite(ctx,sprite,q.x-Math.floor(sprite.width/2),q.y-last-1);
  }
  const duckSprite:PixelSprite={width:10,height:9,rows:['....kk....','...kggk...','...kgek...','...kggnn..','..kgggk...','.kgggggk..','kgggggggk.','kgggggggk.','.kkkkkkk..'],palette:{k:P.walnutDark,g:P.goldLight,e:P.ink,n:P.albumTerracotta}};
  for(const [unit,obj] of [worldObjects.shelfLeft,worldObjects.shelfRight].entries()){
    const {x,depth:y,width:w,length:d,height:h}=obj;
    const id='shelf-'+unit,side=SHELF_SIDE_THICKNESS,thickness=SHELF_BOARD_THICKNESS;
    layer(id+'-rear',volume(x,y,0,w,2,h),()=>{
      box(x,y,0,w,2,h,P.wallDeep);
      // The far side and recessed cream back form the compartment cavities.
      box(x,y,0,side,d,h,P.wallBright);
      box(x+side,y+2,0,w-2*side,1,h-thickness,P.wallShadow);
      box(x,y,0,w,d,5,P.wallBase);
    });
    let after=[id+'-rear'];
    for(const level of [1,0]){
      const support=shelfSurfaces[unit][level],z=support.origin.elevation;
      const board=id+'-board-'+level;
      layer(board,volume(x,y,z-thickness,w,d,thickness),()=>{
        box(x,y,z-thickness,w,d,thickness,P.wallBright);
        panel(x+side,y+d+.1,z-thickness+.2,w-2*side,1,P.wallDeep);
      },after);
      const contents:string[]=[];
      for(const a of albums.filter(a=>a.unit===unit&&a.shelf===level&&a.id!==frame.openingId)){
        const placed=albumAttachment(a),b=attachmentBounds(placed);
        const bookLayer='album:'+a.id;
        contents.push(bookLayer);
        attached(placed,()=>{
          contact(placed);
          const {x:bx,depth:by,elevation:bz,width:bw,length:bd,height:bh}=b;
          const pts=box(bx,by,bz,bw,bd,bh,a.spec.baseColor,hoveredId===a.id);
          const spine=p(bx,by+bd,bz+bh);
          ctx.save();ctx.translate(spine.x,spine.y);
          const scaleX=ISO_SCALE*bw/a.sprite.width,scaleY=ISO_SCALE*bh/a.sprite.height;
          ctx.transform(scaleX,scaleX/2,0,scaleY,0,0);
          drawSprite(ctx,a.sprite,0,0);ctx.restore();
          const pages=[p(bx+bw,by+.7,bz+.8),p(bx+bw,by+bd-1,bz+.8),p(bx+bw,by+bd-1,bz+bh-.8),p(bx+bw,by+.7,bz+bh-.8)];
          poly(pages,'#e5d9c4');
          for(let zz=bz+2;zz<bz+bh-1;zz+=3)
            poly([p(bx+bw,by+.9,zz),p(bx+bw,by+bd-1.2,zz),p(bx+bw,by+bd-1.2,zz+.35),p(bx+bw,by+.9,zz+.35)],'#c0ad96');
          if(hoveredId===a.id)poly(pts,'#ffffff00',P.goldBright);
          hit(a.id,'album',a.title,pts,a.subtitle);
        },[board],b,bookLayer);
      }
      for(const a of shelfDecorations.filter(a=>a.surface===support)){
        contents.push(a.id);
        attached(a,()=>{
          if(a.id==='shelf-plant')supportedSprite(a,ISO_PLANT);
          else if(a.id==='shelf-duck')supportedSprite(a,duckSprite);
          else {
            contact(a);const b=attachmentBounds(a);
            box(b.x,b.depth,b.elevation,b.width,b.length,b.height,P.walnutDark);
            panel(b.x+1,b.depth+b.length+.1,b.elevation+1,b.width-2,b.height-2,P.albumBlueLight);
          }
        },[board]);
      }
      // The front rail and the compartment above are drawn over recessed contents.
      const lip=board+'-lip';
      layer(lip,volume(x,y+d-.8,z-thickness,w,.8,thickness+.4),()=>{
        box(x,y+d-.8,z-thickness,w,.8,thickness+.4,P.wallBright);
        panel(x+side,y+d+.1,z-thickness+.1,w-2*side,.65,P.wallDeep);
      },[board,...contents]);
      after=[lip];
    }
    layer(id+'-top',volume(x,y,h-thickness,w,d,thickness),()=>box(x,y,h-thickness,w,d,thickness,P.wallBright),after);
    layer(id+'-near',volume(x+w-side,y,0,side,d,h),()=>{
      box(x+w-side,y,0,side,d,h,P.wallBright);
      // The dark outer casing matches the original cream shelf silhouette.
      const frame=[p(x,y+d,0),p(x+w,y+d,0),p(x+w,y+d,h),p(x,y+d,h)];
      ctx.beginPath();frame.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();
      ctx.strokeStyle=P.inkSoft;ctx.lineWidth=1.4;ctx.stroke();
    },[id+'-top']);
  }
  const wardrobe=worldObjects.wardrobe;
  layer('wardrobe',volume(wardrobe.x,wardrobe.depth,0,wardrobe.width,wardrobe.length,wardrobe.height),()=>{
    const {x,depth:y,width:w,length:d,height:h}=wardrobe;
    box(x,y,0,w,d,h,P.wallBright);
    for(const offset of [3,26]){
      panel(x+offset,y+d+1,4,21,h-9,P.wallBase);
      panel(x+offset+2,y+d+2,9,17,h-19,P.wallShadow);panel(x+offset+3,y+d+2.2,10,15,h-21,P.wallBase);
    }
    box(x+21,y+d+1,48,2,2,10,P.goldMid);box(x+27,y+d+1,48,2,2,10,P.goldMid);
  });
  // Local furniture coordinates: horizontal along the left wall, depth facing the room.
  // Swapping axes rotates the complete assembly, including accessories and hit polygons.
  function leftBox(u:number,v:number,z:number,w:number,d:number,h:number,c:string,highlight=false) {
    return box(v,u,z,d,w,h,c,highlight);
  }
  function leftPanel(u:number,v:number,z:number,w:number,h:number,c:string) {
    const pts=[p(v,u,z),p(v,u+w,z),p(v,u+w,z+h),p(v,u,z+h)];
    poly(pts,c,shade(c,.42));occlude(pts);return pts;
  }
  const door=worldObjects.door;
  leftPanel(door.depth,2,0,door.length,door.height,P.wallDeep);
  leftPanel(door.depth+3,3,0,door.length-6,door.height-3,P.wallBright);
  leftPanel(door.depth+7,4,58,door.length-14,46,P.wallShadow);leftPanel(door.depth+8,4.2,59,door.length-16,44,P.wallBase);
  leftPanel(door.depth+7,4,9,door.length-14,40,P.wallShadow);leftPanel(door.depth+8,4.2,10,door.length-16,38,P.wallBase);
  leftBox(door.depth+door.length-11,4,54,5,3,2,P.goldMid);

  const desk=worldObjects.desk;
  const tableZ=desktopSurface.origin.elevation, tableThickness=4;
  function local(a:SurfaceAttachment) {
    const q=surfacePoint(a.surface,a.u,a.v);
    return {u:q.depth,v:q.x,z:q.elevation,w:a.width,d:a.length,h:a.height};
  }
  function walnut(u:number,v:number,z:number,width:number,length:number,thickness:number){
    leftBox(u,v,z,width,length,thickness,P.walnutHighlight);
    leftBox(u+.5,v+length-.6,z+.5,width-1,.7,thickness-.6,P.walnutMid);
    const top=z+thickness+.1;
    for(let n=0;n<Math.floor(length/3);n++){
      const vv=v+1.5+n*3,from=u+3+(n*17)%13,to=u+width-3-(n*7)%11;
      if(to<=from)continue;
      poly([p(vv,from,top),p(vv,to,top),p(vv+.35,to,top),p(vv+.35,from,top)],
        n%3===0?P.walnutLight:colorMix(P.walnutHighlight,P.walnutMid,.3));
    }
  }
  const legIds=['desk-leg-far','desk-leg-near'];
  for(const [index,u] of [desk.depth+8,desk.depth+desk.length-14].entries()){
    layer(legIds[index],volume(desk.x+3,u-5,0,desk.width-6,10,tableZ-tableThickness),()=>{
      // T-shaped standing desk feet and rectangular telescoping metal columns.
      leftBox(u-5,desk.x+3,0,14,desk.width-6,2,P.metalDeep);
      leftBox(u,desk.x+11,2,4,7,tableZ-tableThickness-2,P.metalDeep);
      leftBox(u+.6,desk.x+12,3,2,3,tableZ-tableThickness-3,P.metalDark);
    });
  }
  const pc=deskAttachments.pc;
  attached(pc,()=>{
    const b=attachmentBounds(pc),u=b.depth,v=b.x,z=b.elevation,w=b.length,d=b.width,h=b.height;
    leftBox(u,v,z,w,d,h,P.metalDeep);
    leftPanel(u+2,v+d+.1,z+2,w-4,h-4,P.metalDark);
    leftPanel(u+3,v+d+.2,z+h-6,w-6,2,P.metalMid);
    const rgb=colorMix(P.rgbCyanSoft,P.rgbCyan,Math.min(1,env.theme.pcRgbGlow));
    leftPanel(u+3,v+d+.3,z+h-7,5,3,rgb);
    leftPanel(u+w-6,v+d+.3,z+h-5,2,3,rgb);
    leftPanel(u+3,v+d+.3,z+4,w-6,1,P.metalMid);
    for(let i=0;i<3;i++)leftPanel(u+3+i*3,v+d+.35,z+12,1.5,1.5,rgb);
    leftPanel(u+3,v+d+.35,z+16,7,1.2,rgb);
    for(let row=0;row<4;row++)leftPanel(u+4,v+d+.3,z+h-12-row*2,w-8,.65,P.metalMid);
    leftBox(u+w-6,v+3,z+h,2,3,.5,rgb);
    leftBox(u+w-10,v+3,z+h,2,3,.5,P.metalLight);
  },[]);
  layer('desktop',volume(desk.x,desk.depth,tableZ-tableThickness,desk.width,desk.length,tableThickness),()=>{
    walnut(desk.depth,desk.x,tableZ-tableThickness,desk.length,desk.width,tableThickness);
    leftBox(desk.depth+14,desk.x+desk.width-.3,tableZ-tableThickness,14,1.2,2,P.metalDeep);
    leftPanel(desk.depth+16,desk.x+desk.width+1,tableZ-tableThickness+.5,2,.7,P.rgbCyan);
  },[...legIds,pc.id]);

  // The riser attaches to the desktop; all its accessories inherit that plane.
  const shelfBase=riserSurface.origin, riserThickness=3;
  const riserLegIds=['riser-leg-far','riser-leg-near'];
  for(const [index,u] of [shelfBase.depth+4,shelfBase.depth+riserSurface.width-7].entries()){
    layer(riserLegIds[index],volume(shelfBase.x+1,u,tableZ,11,3,shelfBase.elevation-tableZ-riserThickness),()=>{
      leftBox(u,shelfBase.x+1,tableZ,3,11,shelfBase.elevation-tableZ-riserThickness,P.metalDeep);
    },['desktop']);
  }
  layer('monitor-shelf',volume(shelfBase.x,shelfBase.depth,shelfBase.elevation-riserThickness,riserSurface.length,riserSurface.width,riserThickness),()=>{
    walnut(shelfBase.depth,shelfBase.x,shelfBase.elevation-riserThickness,riserSurface.width,riserSurface.length,riserThickness);
  },riserLegIds);

  const monitorAttachment=deskAttachments.monitor;
  attached(monitorAttachment,()=>{
    const {u,v,z,w}=local(monitorAttachment),screenZ=z+6;
    const h=g.monitor.height;
    leftBox(u+21,v,z,18,8,2,P.metalDeep);
    leftBox(u+26,v+2,z+2,8,4,4,P.metalDark);
    leftBox(u,v,screenZ,w,4,h,P.metalDeep,hoveredId==='computer-monitor');
    const monitor=leftPanel(u+2,v+4.1,screenZ+3,w-4,h-5,'#252936');
    const screen=p(v+4.2,u+2,screenZ+h-2);
    ctx.save();ctx.translate(screen.x,screen.y);ctx.transform(-ISO_SCALE,ISO_SCALE/2,0,ISO_SCALE,0,0);
    fillPx(ctx,2,2,14,2,'#3d4459');
    fillPx(ctx,2,6,24,1,'#586380');fillPx(ctx,2,9,20,1,'#4c5670');fillPx(ctx,2,12,28,1,'#586380');
    if(Math.floor(elapsedMs/650)%2===0)fillPx(ctx,31,12,2,2,P.tealLight);
    ctx.restore();
    leftBox(u+27,v,screenZ+h,6,4,3,P.metalDark);
    leftBox(u+29,v+4,screenZ+h+1,2,1,1,P.rgbCyanSoft);
    hit('computer-monitor','object','Use computer',monitor,'Open TigerOS');
  },['monitor-shelf']);

  const keyboard=deskAttachments.keyboard;
  attached(keyboard,()=>{
    contact(keyboard);const {u,v,z,w,d}=local(keyboard);
    leftBox(u,v,z,w,d,2,P.metalDeep);
    leftBox(u+.5,v+.5,z+2,w-1,d-1,.6,P.tealDark);
    for(let row=0;row<4;row++)for(let col=0;col<12;col++){
      if(row===3&&col>2&&col<9)continue;
      const color=col===0||col===11?P.tealLight:((row+col)%4===0?P.wallBright:P.wallBase);
      leftBox(u+1+col*2.65,v+1+row*2,z+2.6,2.1,1.5,.6,color);
    }
    leftBox(u+8.8,v+7,z+2.6,16,1.5,.6,P.wallBright);
  },['desktop']);
  const mouse=deskAttachments.mouse;
  attached(mouse,()=>{
    contact(mouse);const {u,v,z,w,d}=local(mouse);
    leftBox(u+1,v,z,w-2,d,1.7,P.wallShadow);
    leftBox(u,v+1,z+.2,w,d-2,1.8,P.wallBright);
    leftBox(u+1,v+1,z+2,w-2,d-2,.7,P.wallBase);
    leftBox(u+w/2-.4,v+2,z+2.7,.8,2,.4,P.greyMid);
  },['desktop']);
  const laptop=deskAttachments.laptop;
  attached(laptop,()=>{
    contact(laptop);const {u,v,z,w,d}=local(laptop);
    leftBox(u,v,z,w,d,2,P.greyDark);
    leftBox(u+.3,v+.3,z+2,w-.6,d-.6,.8,P.greyLight);
    leftBox(u+w/2-1.2,v+d/2-1.2,z+2.8,2.4,2.4,.2,P.wallBright);
  },['desktop']);
  const photo=deskAttachments.photo;
  attached(photo,()=>{
    contact(photo);const {u,v,z,w,h,d}=local(photo);
    leftBox(u,v,z,w,d,h,P.walnutDark);
    leftPanel(u+1,v+d+.1,z+1,w-2,h-2,P.wallBright);
    leftPanel(u+2,v+d+.2,z+2,w-4,h-4,P.albumSage);
    leftPanel(u+3,v+d+.3,z+2,w-6,2,P.albumBlueLight);
    leftPanel(u+w/2,v+d+.4,z+3,2,4,P.tigerCream);
  },['desktop']);
  const figurine:PixelSprite={width:10,height:12,rows:['..kk..kk..','..kmkkmk..','.kmlttlmk.','.ktettetk.','.kccnccck.','..kcccck..','..kmmcck..','.kmmmcck..','.kmdmcck..','.kmmmcckk.','..kccckkk.','...kkkk...'],palette:ISO_TIGER_SPRITES.loaf.frames[0].palette};
  attached(deskAttachments.tiger,()=>supportedSprite(deskAttachments.tiger,figurine),['monitor-shelf']);
  attached(deskAttachments.duck,()=>supportedSprite(deskAttachments.duck,duckSprite),['monitor-shelf']);
  attached(deskAttachments.plant,()=>supportedSprite(deskAttachments.plant,ISO_PLANT),['monitor-shelf']);
  const lampAttachment=deskAttachments.lamp;
  const lampVolume=attachmentBounds(lampAttachment);
  attached(lampAttachment,()=>{
    contact(lampAttachment);const {u,v,z}=local(lampAttachment);
    leftBox(u,v,z,8,7,2,P.metalDeep);
    leftBox(u+4,v+2,z+2,2,2,30,P.metalDark);
    leftBox(u-9,v,z+32,16,5,2,P.metalDark);
    leftPanel(u-8,v+5.1,z+32,10,1,P.goldLight);
  },['monitor-shelf'],{...lampVolume,depth:lampVolume.depth-9,length:lampVolume.length+9});
  const chair=worldObjects.chair;
  function chairPoint(x:number,depth:number,z:number) {
    return surfacePoint(chairSurface,depth-chair.depth,x-chair.x,z-chair.height);
  }
  const chairProject=(x:number,y:number,z=0)=>{const q=chairPoint(x,y,z);return p(q.x,q.depth,q.elevation);};
  function chairVolume(x:number,y:number,z:number,w:number,d:number,h:number) {
    const corners=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([a,b])=>chairPoint(a,b,z));
    const minX=Math.min(...corners.map(q=>q.x)),minY=Math.min(...corners.map(q=>q.depth));
    return volume(minX,minY,z,Math.max(...corners.map(q=>q.x))-minX,Math.max(...corners.map(q=>q.depth))-minY,h);
  }
  const chairBox=(x:number,y:number,z:number,w:number,d:number,h:number,c:string)=>box(x,y,z,w,d,h,c,false,chairProject);
  const chairLeftBox=(u:number,v:number,z:number,w:number,d:number,h:number,c:string)=>chairBox(v,u,z,d,w,h,c);

  layer('chair-seat',chairVolume(chair.x-3,chair.depth-3,0,chair.width+6,chair.length+6,chair.height),()=>{
    const cx=chair.x+chair.width/2,cy=chair.depth+chair.length/2,h=chair.height;
    const spokes=Array.from({length:5},(_,i)=>{const a=i*2*Math.PI/5;return {x:cx+Math.cos(a)*17,depth:cy+Math.sin(a)*17};}).sort((a,b)=>a.x+a.depth-b.x-b.depth);
    for(const end of spokes){
      const a=chairProject(cx,cy,4),b=chairProject(end.x,end.depth,3);
      ctx.strokeStyle='#24262b';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      ctx.strokeStyle='#5a5d62';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y-2);ctx.lineTo(b.x,b.y-2);ctx.stroke();
      chairBox(end.x-2.7,end.depth-2,0,5.4,4,4,'#292b30');
      chairBox(end.x-1.5,end.depth-1,1,3,2,2,P.metalLight);
    }
    chairBox(cx-3,cy-3,3,6,6,4,P.metalDark);
    chairBox(cx-2,cy-2,7,4,4,h-10,P.greyDark);
    chairBox(cx-3,cy-3,h-8,6,6,5,P.metalDeep);
    // Rounded cushion silhouette, with a softer inset top and slim front lip.
    const seatShape=(z:number,inset:number)=>[
      chairProject(chair.x+inset,chair.depth+5,z),chairProject(chair.x+5,chair.depth+inset,z),
      chairProject(chair.x+chair.width-5,chair.depth+inset,z),chairProject(chair.x+chair.width-inset,chair.depth+5,z),
      chairProject(chair.x+chair.width-inset,chair.depth+chair.length-5,z),chairProject(chair.x+chair.width-5,chair.depth+chair.length-inset,z),
      chairProject(chair.x+5,chair.depth+chair.length-inset,z),chairProject(chair.x+inset,chair.depth+chair.length-5,z),
    ];
    poly(seatShape(h-4,0),P.metalDeep,P.ink);occlude(seatShape(h-4,0));
    poly(seatShape(h-1,0),P.metalDark,P.ink);occlude(seatShape(h-1,0));
    poly(seatShape(h,2),P.metalMid);occlude(seatShape(h,2));
    poly([chairProject(chair.x+2,chair.depth+6,h),chairProject(chair.x+8,chair.depth+3,h),chairProject(chair.x+20,chair.depth+3,h),chairProject(chair.x+17,chair.depth+4,h),chairProject(chair.x+6,chair.depth+5,h)],'#60636a');
  });
  function armrest(near:boolean) {
    const h=chair.height,cx=chair.x+chair.width/2;
    const u=near?chair.depth+chair.length-3:chair.depth+1;
    // The mount starts below the cushion, so both uprights are visibly attached.
    chairLeftBox(u, cx-2, h-3, 3, 5, 4, P.metalDeep);
    chairLeftBox(u, cx, h, 3, 3, 12, P.metalDark);
    chairLeftBox(u-1,chair.x+1,h+12,5,24,3,P.ink);
    chairLeftBox(u,chair.x+2,h+15,3,22,1,P.metalLight);
  }
  const farArm=chairVolume(chair.x+1,chair.depth,chair.height-3,24,5,19);
  const nearArm=chairVolume(chair.x+1,chair.depth+chair.length-5,chair.height-3,24,5,19);
  layer('chair-far-arm',farArm,()=>armrest(false),['chair-seat','desktop']);
  const cat=tigerRoomPoint(tiger);
  const onSeat=tiger.surface==='chairSeat'&&tiger.behavior!=='jumping';
  const backAfter=['chair-seat','chair-far-arm',...(onSeat?['tiger']:[])];
  layer('chair-back',chairVolume(chair.x+chair.width-2,chair.depth+1,chair.height,6,chair.length-2,52),()=>{
    const cy=chair.depth+chair.length/2,h=chair.height;
    // Curved, tapered mesh back with a thick frame and lumbar support.
    const vx=chair.x+chair.width-1;
    const back=(u:number,z:number)=>chairProject(vx+(z-h)*.08,u,z);
    const outer=[
      back(cy-11,h),back(cy-16,h+5),back(cy-17,h+15),back(cy-17,h+29),
      back(cy-15,h+36),back(cy-9,h+40),back(cy+9,h+40),back(cy+15,h+36),
      back(cy+17,h+29),back(cy+17,h+15),back(cy+16,h+5),back(cy+11,h),
    ];
    const inner=[
      back(cy-9,h+4),back(cy-13,h+9),back(cy-15,h+18),back(cy-14,h+29),
      back(cy-11,h+35),back(cy-7,h+37),back(cy+7,h+37),back(cy+11,h+35),
      back(cy+14,h+29),back(cy+15,h+18),back(cy+13,h+9),back(cy+9,h+4),
    ];
    // Opaque perimeter, transparent mesh opening. Each frame strip contributes
    // its own hit mask, so a partially visible Tiger can still be petted.
    for(let i=0;i<outer.length;i++){
      const next=(i+1)%outer.length;
      const strip=[outer[i],outer[next],inner[next],inner[i]];
      poly(strip,P.metalDeep,P.metalDark);occlude(strip);
    }
    ctx.save();ctx.globalAlpha=.57;poly(inner,P.metalMid);ctx.restore();
    ctx.save();ctx.beginPath();inner.forEach((pt,i)=>i?ctx.lineTo(pt.x,pt.y):ctx.moveTo(pt.x,pt.y));ctx.closePath();ctx.clip();
    for(let z=h+4;z<h+40;z+=1.5){
      const a=back(cy-18,z),b=back(cy+18,z);
      ctx.strokeStyle=z%3===0?P.metalLight:P.metalDark;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    for(let u=cy-18;u<cy+18;u+=1.8){
      const a=back(u,h+4),b=back(u,h+40);
      ctx.strokeStyle=P.metalDeep;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    ctx.restore();
    const lumbar=[back(cy-12,h+8),back(cy-9,h+15),back(cy+9,h+15),back(cy+12,h+8),back(cy+7,h+5),back(cy-7,h+5)];
    poly(lumbar,P.metalDark,P.ink);occlude(lumbar);
    chairBox(vx+1,cy-2,h+38,3,4,7,P.metalDark);
    const headrest=[back(cy-10,h+43),back(cy-9,h+50),back(cy-6,h+52),back(cy+6,h+52),back(cy+10,h+49),back(cy+10,h+43),back(cy+6,h+41),back(cy-6,h+41)];
    poly(headrest,P.metalMid,P.ink);occlude(headrest);
    poly([back(cy-7,h+49),back(cy-5,h+50),back(cy+5,h+50),back(cy+7,h+48)],'#697079');
  },backAfter);
  layer('chair-near-arm',nearArm,()=>armrest(true),['chair-back']);
  const fan=worldObjects.fan;
  layer('fan',volume(fan.x,fan.depth,0,fan.width,fan.length,fan.height+8),()=>{
    box(fan.x,fan.depth,0,fan.width,fan.length,2,P.greyDark);
    box(fan.x+fan.width/2-1.5,fan.depth+fan.length/2-1.5,2,3,3,fan.height-12,P.greyMid);
    const f=p(fan.x+fan.width/2,fan.depth+fan.length/2,fan.height-4);
    occlude(Array.from({length:16},(_,i)=>({x:f.x+Math.cos(i*Math.PI/8)*14.25,y:f.y+Math.sin(i*Math.PI/8)*19})));
    for(let r=19;r>=0;r--){ctx.fillStyle=r===19?P.metalDark:r===18?P.greyLight:P.greyMid;ctx.beginPath();ctx.ellipse(f.x,f.y,r*.75,r,0,0,Math.PI*2);ctx.fill();}
    for(let i=0;i<3;i++){const a=i*2.094+elapsedMs*env.motion*.012;ctx.strokeStyle=P.wallBright;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+Math.cos(a)*12,f.y+Math.sin(a)*16);ctx.stroke();}
        for(let r=5;r<=17;r+=4){ctx.beginPath();ctx.ellipse(f.x,f.y,r*.75,r,0,0,Math.PI*2);ctx.strokeStyle='#b6bbc0';ctx.lineWidth=1;ctx.stroke();}
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+Math.cos(a)*13,f.y+Math.sin(a)*17);ctx.strokeStyle='#a1a6af';ctx.lineWidth=1;ctx.stroke();}
    fillPx(ctx,f.x-3,f.y-3,6,6,P.metalDark);fillPx(ctx,f.x-2,f.y-2,3,3,P.greyLight);
  });
  const catBounds=volume(cat.x-7,cat.depth-7,cat.elevation,14,14,24);
  const catAfter=onSeat?['chair-seat','chair-far-arm']:tiger.surface==='desktop'&&tiger.behavior!=='jumping'?['desktop']:[];
  layer('tiger',catBounds,()=>{
    const q=p(cat.x,cat.depth,cat.elevation);
    const target=tiger.activeJump && tiger.behavior==='jumping'
      ? roomPoint(tiger.activeJump.to,tiger.activeJump.landingPoint)
      : tiger.walkTarget ? roomPoint(tiger.surface,tiger.walkTarget) : null;
    const dx=target?target.x-cat.x:0,dy=target?target.depth-cat.depth:0;
    const rear=target!==null && dx+dy<0;
    const animation=(rear?ISO_TIGER_REAR[tiger.pose]:undefined) ?? ISO_TIGER_SPRITES[tiger.pose];
    const flip=target?dx-dy<0:tiger.surface==='floor'?!tiger.facingRight:tiger.facingRight;
    const sprite=animation.frames[Math.floor(elapsedMs/animation.frameDurationMs)%animation.frames.length];
    const width=Math.round(sprite.width*1.28),height=Math.round(sprite.height*1.28);
    // Nearest-neighbour resampling keeps every pixel crisp at the larger in-room size.
    let enlarged=enlargedTiger.get(sprite);
    if(!enlarged){enlarged={...sprite,width,height,rows:Array.from({length:height},(_,row)=>
      Array.from({length:width},(_,col)=>sprite.rows[Math.floor(row*sprite.height/height)][Math.floor(col*sprite.width/width)]).join(''))};enlargedTiger.set(sprite,enlarged);}
    const lastOpaque=enlarged.rows.length-1-[...enlarged.rows].reverse().findIndex(row=>/[a-z]/.test(row));
    const pawColumns=enlarged.rows.slice(Math.max(0,lastOpaque-1),lastOpaque+1).flatMap(row=>
      [...row].map((ch,col)=>enlarged!.palette[ch]?col:-1).filter(col=>col>=0));
    const pawCenter=pawColumns.length?(Math.min(...pawColumns)+Math.max(...pawColumns))/2:width/2;
    const x=Math.round(q.x-(flip?width-1-pawCenter:pawCenter)),y=q.y-lastOpaque-1;
    if(tiger.behavior!=='jumping'){
      ctx.save();ctx.globalAlpha=.22;ctx.fillStyle=P.ink;
      ctx.beginPath();ctx.ellipse(q.x,q.y-1,width*.31,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    drawSprite(ctx,enlarged,x,y,{flipX:flip,highlightColor:hoveredId==='tiger'?P.goldBright:undefined});
    if(hits.length){
      // Sprite transparency also participates in foreground interaction occlusion.
      enlarged.rows.forEach((row,j)=>{
        let start=-1;
        const line=flip?[...row].reverse().join(''):row;
        for(let i=0;i<=line.length;i++){
          if(enlarged!.palette[line[i]]){if(start<0)start=i;}
          else if(start>=0){occlude([{x:x+start,y:y+j},{x:x+i,y:y+j},{x:x+i,y:y+j+1},{x:x+start,y:y+j+1}]);start=-1;}
        }
      });
    }
    hit('tiger','cat','Tiger',[{x,y:y+9},{x:x+width,y:y+9},{x:x+width,y:q.y},{x,y:q.y}],getTigerSubtitle(tiger));
    for(const heart of frame.particles.hearts){const yy=q.y-55-heart.life*.036;const xx=q.x+(heart.x-tiger.worldX)*1.4;fillPx(ctx,xx-3,yy,3,3,P.heartPink);fillPx(ctx,xx+1,yy,3,3,P.heartPink);fillPx(ctx,xx-2,yy+3,5,2,P.heartPink);fillPx(ctx,xx,yy+5,2,2,P.heartPink);}
  },catAfter);
  const ordered=orderSpatialLayers(layers);
  spatialPass=true;
  ordered.forEach(component=>component.draw());
  spatialPass=false;
  ctx.save();ctx.globalAlpha=env.theme.roomTintAlpha;ctx.fillStyle=env.theme.roomTint;ctx.globalCompositeOperation="source-atop";ctx.fillRect(0,0,ISO_SIZE.width,ISO_SIZE.height);ctx.restore();
  // Emissive light survives the global room tint, clipped to the room silhouette.
  ctx.save();ctx.globalCompositeOperation='source-atop';
  const lampBase=surfacePoint(lampAttachment.surface,lampAttachment.u,lampAttachment.v,32);
  const monitorBase=surfacePoint(monitorAttachment.surface,monitorAttachment.u+monitorAttachment.width/2,monitorAttachment.v+4,22);
  const pcBase=attachmentBounds(pc);
  const lamp=p(lampBase.x,lampBase.depth,lampBase.elevation);
  const screenGlow=p(monitorBase.x,monitorBase.depth,monitorBase.elevation);
  const pcGlow=p(pcBase.x+pcBase.width,pcBase.depth+pcBase.length/2,pcBase.height-6);
  cachedGlow(ctx,lamp.x,lamp.y+15,58,'#f7c777',env.theme.lampGlow*.85);
  cachedGlow(ctx,lamp.x,lamp.y+48,42,'#f4c080',env.theme.lampGlow*.5);
  cachedGlow(ctx,screenGlow.x,screenGlow.y,37,'#81b5dc',env.theme.monitorGlow*.4);
  cachedGlow(ctx,pcGlow.x,pcGlow.y,32,P.rgbCyan,env.theme.pcRgbGlow*.4);
  ctx.restore();
  if(frame.showDebug && process.env.NODE_ENV!=='production'){
    ctx.canvas.dataset.spatialOrder=JSON.stringify(ordered.map(({id,bounds,after})=>({id,bounds,after})));
    ctx.canvas.dataset.spatialHitboxes=JSON.stringify(hits);
    const mode=new URLSearchParams(window.location.search).get('spatial')??'all';
    const show=(group:string)=>mode==='all'||mode===group;
    const stroke=(points:Point[],color:string,close=true)=>{
      ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));
      if(close)ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();
    };
    const label=(text:string,q:Point,color:string)=>{
      ctx.font='9px monospace';ctx.fillStyle='#211b1a';ctx.fillRect(q.x-1,q.y-9,text.length*5.5+3,11);
      ctx.fillStyle=color;ctx.fillText(text,q.x,q.y);
    };
    const outline=(b:WorldBounds,color:string)=>{
      const corners=(z:number)=>[p(b.x,b.depth,z),p(b.x+b.width,b.depth,z),p(b.x+b.width,b.depth+b.length,z),p(b.x,b.depth+b.length,z)];
      const bottom=corners(b.elevation),top=corners(b.elevation+b.height);
      stroke(bottom,color);stroke(top,color);bottom.forEach((q,i)=>stroke([q,top[i]],color,false));
    };
    if(show('depth'))ordered.forEach((component,i)=>{
      outline(component.bounds,'#fa8072');
      const b=component.bounds;
      label((i+1)+' '+component.id.slice(0,16),p(b.x+b.width/2,b.depth+b.length/2,b.elevation+b.height),'#ffb8a8');
    });
    if(show('surfaces'))for(const surface of [...shelfSurfaces.flat(),desktopSurface,riserSurface,chairSurface,floorSurface]){
      const corners=[[0,0],[surface.width,0],[surface.width,surface.length],[0,surface.length]].map(([u,v])=>{
        const q=surfacePoint(surface,u,v);return p(q.x,q.depth,q.elevation);
      });
      stroke(corners,'#6be9d7');label(surface.id+' z='+surface.origin.elevation,corners[0],'#6be9d7');
    }
    if(show('surfaces'))for(const a of attachments){
      const b=attachmentBounds(a);const q=p(b.x+b.width/2,b.depth+b.length/2,b.elevation);
      fillPx(ctx,q.x-2,q.y-2,5,5,'#fff2a0');
    }
    if(show('navigation'))for(const surface of Object.values(buildNavGraph(g).surfaces)){
      const {walkBounds,depthRange,elevation}=surface;
      const corners=[[walkBounds.x,depthRange.far],[walkBounds.x+walkBounds.width,depthRange.far],[walkBounds.x+walkBounds.width,depthRange.near],[walkBounds.x,depthRange.near]].map(([x,depth])=>{
        const q=roomPoint(surface.id,{x,depth,elevation});return p(q.x,q.depth,q.elevation);
      });stroke(corners,'#9ce778');label('nav '+surface.id,corners[0],'#9ce778');
    }
    const paw=p(cat.x,cat.depth,cat.elevation);
    stroke([{x:paw.x-5,y:paw.y},{x:paw.x+5,y:paw.y}],'#ff4064',false);
    stroke([{x:paw.x,y:paw.y-5},{x:paw.x,y:paw.y+5}],'#ff4064',false);
    if(show('interactions'))for(const hit of hits){if(hit.polygon)stroke(hit.polygon,'#ffe281');}
  } else if(process.env.NODE_ENV!=='production'){
    delete ctx.canvas.dataset.spatialOrder;
    delete ctx.canvas.dataset.spatialHitboxes;
  }
  return hits;
}












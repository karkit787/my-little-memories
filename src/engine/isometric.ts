import { colorMix } from './atmosphere';
import { PALETTE as P } from './palette';
import { drawOutdoor } from './outdoor';
import { drawPixelGlow, fillPx } from './renderer';
import { renderMemoryRoom } from './roomScene';
import { getTigerSubtitle } from './tigerFsm';
import { InteractiveHitbox } from './types';
import { projectIso as p, worldObjects, worldGeometry as g } from './world';

export const ISO_SIZE = {width:420,height:310};
type Point = {x:number;y:number};
type Frame = Parameters<typeof renderMemoryRoom>[1];
export function renderIsometric(ctx:CanvasRenderingContext2D, frame:Frame):InteractiveHitbox[] {
  const {environment:env,albums,tiger,elapsedMs,hoveredId}=frame;
  const hits:InteractiveHitbox[]=[];
  const layers:{depth:number;draw:()=>void}[]=[];
  const shade=(c:string,t:number)=>colorMix(c,'#211b1a',t);
  function poly(points:Point[],color:string,outline?:string) {
    ctx.beginPath(); points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();
    ctx.fillStyle=color;ctx.fill();
    if(outline){ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke();}
  }
  function box(x:number,y:number,z:number,w:number,d:number,h:number,c:string,highlight=false) {
    const a=p(x,y,z),b=p(x+w,y,z),c0=p(x+w,y+d,z),d0=p(x,y+d,z);
    const A=p(x,y,z+h),B=p(x+w,y,z+h),C=p(x+w,y+d,z+h),D=p(x,y+d,z+h);
    const edge=highlight?P.goldBright:shade(c,.55);
    poly([B,b,c0,C],shade(c,.32),edge);
    poly([D,C,c0,d0],shade(c,.13),edge);
    poly([A,B,C,D],c,edge);
    return [A,B,C,c0,d0,D];
  }
  function hit(id:string,kind:InteractiveHitbox['kind'],label:string,points:Point[],subtitle?:string) {
    const x=Math.min(...points.map(q=>q.x)),y=Math.min(...points.map(q=>q.y));
    hits.unshift({id,kind,label,subtitle,x,y,width:Math.max(...points.map(q=>q.x))-x,height:Math.max(...points.map(q=>q.y))-y,polygon:points});
  }
  function panel(x:number,y:number,z:number,w:number,h:number,c:string) {
    const points=[p(x,y,z),p(x+w,y,z),p(x+w,y,z+h),p(x,y,z+h)];
    poly(points,c,shade(c,.42));return points;
  }
  ctx.fillStyle=shade(env.theme.skyBottom,.68);ctx.fillRect(0,0,ISO_SIZE.width,ISO_SIZE.height);
  box(0,136,-7,400,89,7,P.walnutDark);
  for(let y=136;y<225;y+=9)for(let x=0;x<400;x+=40){
    const w=Math.min(40,400-x),d=Math.min(9,225-y);
    poly([p(x,y),p(x+w,y),p(x+w,y+d),p(x,y+d)], [P.walnutMid,P.walnutLight,'#75492b'][(x/40+y)%3], P.walnutDark);
  }
  box(0,132,0,400,4,124,P.wallBase);
  box(-4,136,0,4,89,124,P.wallShadow);
  box(0,136,0,400,2,5,P.wallBright);
  // Window scenery is rendered in the plane of the rear wall.
  const win=p(18,137,112);
  ctx.save();ctx.translate(win.x,win.y);ctx.transform(.78,.39,0,.78,0,0);
  fillPx(ctx,-3,-3,158,68,P.metalDark);
  drawOutdoor(ctx,0,0,152,62,env,elapsedMs);
  for(let x=0;x<=152;x+=38)fillPx(ctx,x,0,2,62,P.metalDark);
  for(let y=0;y<=62;y+=31)fillPx(ctx,0,y,152,2,P.metalDark);
  ctx.restore();
  box(15,136,49,158,5,3,P.wallBright);
  for(const obj of worldObjects) {
    const {x,depth:y,width:w,length:d,height:h}=obj;
    layers.push({depth:x+y+w/2+d,draw:()=>{
      if(obj.id.startsWith('shelf')){
        box(x,y,0,3,d,h,P.wallBright);box(x+w-3,y,0,3,d,h,P.wallBright);
        box(x,y,0,w,2,h,P.wallDeep);
        for(const z of [0,24,48,70])box(x,y,z,w,d,2,P.wallBright);
        const unit=obj.id==='shelf-left'?0:1;
        for(const a of albums.filter(a=>a.unit===unit)){
          const z=a.shelf===0?50:26;
          const pts=box(x+a.offsetX,y+4,z,a.spec.width,10,Math.min(20,a.spec.height),a.spec.baseColor,hoveredId===a.id);
          panel(x+a.offsetX+2,y+14,z+4,a.spec.width-4,2,a.spec.accentColor);
          hit(a.id,'album',a.title,pts,a.subtitle);
        }
      } else if(obj.id==='door'){
        panel(x,y+2,0,w,h,P.wallDeep);panel(x+3,y+3,0,w-6,h-3,P.wallBright);
        panel(x+8,y+4,58,w-16,46,P.wallBase);panel(x+8,y+4,9,w-16,40,P.wallBase);
        box(x+w-12,y+4,54,5,3,2,P.goldMid);
      } else if(obj.id==='wardrobe'){
        box(x,y,0,w,d,h,P.wallBright);box(x+w,y+3,5,1,d/2-4,h-10,P.wallBase);box(x+w,y+d/2+1,5,1,d/2-4,h-10,P.wallBase);
        box(x+w+1,y+d/2-4,45,2,2,10,P.goldMid);box(x+w+1,y+d/2+2,45,2,2,10,P.goldMid);
      } else if(obj.id==='desk'){
        for(const xx of [x+8,x+w-12]){box(xx,y+7,0,4,12,h,P.metalDark);box(xx-3,y+2,0,10,d-3,2,P.metalDeep);}
        box(x+w-40,y+3,0,23,17,30,P.metalDeep);
        for(let z=6;z<28;z+=8)box(x+w-37,y+20,z,12,1,3,colorMix(P.rgbCyanSoft,P.rgbCyan,Math.min(1,env.theme.pcRgbGlow)));
        box(x,y,h,w,d,2,P.walnutHighlight);
        const sx=g.desk.shelfX,sw=g.desk.shelfW,sz=h+11;
        for(const xx of [sx+3,sx+sw-6])box(xx,y+1,h+2,3,9,9,P.metalDark);
        box(sx,y,sz,sw,10,3,P.walnutLight);
        const mx=g.monitor.x,mw=g.monitor.width,mz=sz+7;
        box(mx+25,y+4,sz+3,10,5,5,P.metalDark);
        const monitor=box(mx,y+2,mz,mw,3,32,P.metalDeep,hoveredId==='computer-monitor');
        panel(mx+2,y+5,mz+3,mw-4,27,'#35465c');
        for(let i=0;i<4;i++)panel(mx+5,y+6,mz+8+i*4,16+i*3,1,'#738ca3');
        box(mx+27,y+2,mz+32,6,4,3,P.metalDark);box(mx+29,y+6,mz+33,2,1,1,P.rgbCyan);
        hit('computer-monitor','object','Use computer',monitor,'Open TigerOS');
        box(g.desk.keyboard.x,y+15,h+2,35,9,2,P.metalDeep);
        for(let row=0;row<3;row++)for(let col=0;col<10;col++)box(g.desk.keyboard.x+2+col*3,y+16+row*2,h+4,2,1,1,P.tealLight);
        box(g.desk.mouse.x,y+17,h+2,7,6,3,P.wallBright);
        box(x+115,y+12,h+2,27,13,2,P.greyMid);
        box(x+5,y+3,h+2,12,3,10,P.walnutDark);panel(x+7,y+7,h+4,8,6,P.albumBlue);
        for(let i=0;i<3;i++){box(sx+4+i*8,y+3,sz+3,5,5,4,[P.tigerFurMid,P.goldMid,P.albumSage][i]);box(sx+5+i*8,y+3,sz+7,3,3,3,[P.tigerCream,P.goldLight,P.tealDark][i]);}
        const lx=mx+mw+10;
        box(lx,y+3,sz+3,8,7,2,P.metalDark);box(lx+4,y+5,sz+5,2,2,32,P.metalDark);box(lx-9,y+3,sz+36,16,5,3,P.metalDark);
        const lamp=p(lx-4,y+7,sz+34);drawPixelGlow(ctx,lamp.x,lamp.y,13,P.goldLight,env.theme.lampGlow*.6);
      } else {
        box(x+w/2-2,y+d/2-2,0,4,4,h-2,P.metalDark);
        for(const xx of [x+4,x+w-7])box(xx,y+3,0,4,d-6,3,P.metalMid);
        box(x,y,h-2,w,d,3,P.metalDark);
        box(x,y,h+1,w,3,39,P.metalDeep);
        for(let z=h+5;z<h+38;z+=4)panel(x+3,y+4,z,w-6,2,P.metalMid);
        for(const xx of [x,x+w-3]){box(xx,y+8,h+1,3,3,9,P.metalMid);box(xx,y+5,h+10,3,13,2,P.metalDark);}
      }
    }});
  }
  layers.push({depth:144+151,draw:()=>{
    box(146,143,0,16,12,2,P.greyDark);box(153,148,2,3,3,32,P.greyMid);
    const f=p(154,149,43);
    for(let r=10;r>=0;r--){ctx.fillStyle=r===10?P.metalDark:r===9?P.greyLight:P.greyMid;ctx.beginPath();ctx.ellipse(f.x,f.y,r*.75,r,0,0,Math.PI*2);ctx.fill();}
    for(let i=0;i<3;i++){const a=i*2.094+elapsedMs*env.motion*.012;ctx.strokeStyle=P.wallBright;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+Math.cos(a)*6,f.y+Math.sin(a)*8);ctx.stroke();}
    fillPx(ctx,f.x-2,f.y-2,4,4,P.metalDark);
  }});
  layers.push({depth:tiger.worldX+tiger.worldDepth,draw:()=>{
    const q=p(tiger.worldX,tiger.worldDepth,tiger.elevation+tiger.jumpElevation);
    const low=['sleep','loaf','crouch','land','stretch','bellyUp'].includes(tiger.pose);
    const facing=tiger.facingRight?1:-1;
    const step=tiger.pose==='walk'?Math.floor(elapsedMs/110)%2:0;
    const x=q.x-8,y=q.y-(low?9:15);
    const rect=(dx:number,dy:number,w:number,h:number,c:string)=>fillPx(ctx,x+(facing>0?dx:16-dx-w),y+dy,w,h,c);
    const body=low?5:9;
    rect(2,3,12,body,P.tigerFurDark);rect(3,2,10,body,P.tigerFurMid);rect(4,2,7,2,P.tigerFurLight);
    rect(1,5,3,5,P.tigerFurDark);rect(0,4,2,3,P.tigerTaupe);
    rect(10,0,6,7,P.tigerFurDark);rect(10,-2,2,4,P.tigerFurMid);rect(14,-1,2,3,P.tigerFurMid);
    rect(11,1,4,5,P.tigerTaupe);rect(12,4,4,3,P.tigerCream);rect(14,3,1,1,tiger.pose==='sleep'?P.tigerFurDark:P.tigerEye);rect(15,5,1,1,P.tigerNose);
    rect(5,4,1,3,P.tigerFurDark);rect(8,3,1,3,P.tigerFurDark);
    rect(3,body+3,3,low?1:3-step,P.tigerCream);rect(10,body+3,3,low?1:2+step,P.tigerCream);
    hit('tiger','cat','Tiger',[{x,y:y-2},{x:x+17,y:y-2},{x:x+17,y:q.y},{x,y:q.y}],getTigerSubtitle(tiger));
    if(hoveredId==='tiger'){ctx.strokeStyle=P.goldBright;ctx.strokeRect(x-1,y-3,19,q.y-y+4);}
    for(const heart of frame.particles.hearts){const yy=q.y-20-heart.life*.022;fillPx(ctx,q.x+(heart.x-tiger.worldX)*.5,yy,3,2,P.heartPink);}
  }});
  layers.sort((a,b)=>a.depth-b.depth).forEach(l=>l.draw());
  ctx.save();ctx.globalAlpha=env.theme.roomTintAlpha;ctx.fillStyle=env.theme.roomTint;ctx.fillRect(0,0,ISO_SIZE.width,ISO_SIZE.height);ctx.restore();
  return hits;
}

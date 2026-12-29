import type { WorldPoint } from '../../src/engine/navigation';
import type { PixelPoint } from '../../src/engine/pixelArt';
import { linePixels, polygonSpans } from '../../src/engine/pixelArt';
import type { PixelSprite } from '../../src/engine/types';
import { AVATAR_NATIVE_FRAMES } from '../../src/engine/sprites/avatarAnimationFrames';
import { seatedRig as r, seatedPoint, projectAnchor } from './seatedRig';

// The proposed static artwork is kept outside the runtime animation registry.
const approvedHead = AVATAR_NATIVE_FRAMES['stand-isometric-rear-right'].sprite;
const width = 100, height = 108, anchor = { x: 64, y: 84 };
const seatScreen = projectAnchor(r.seat);
const screen = (p: WorldPoint): PixelPoint => {
  const q = projectAnchor(p);
  return { x: q.x - seatScreen.x + anchor.x, y: q.y - seatScreen.y + anchor.y };
};
const grid = () => Array.from({ length: height }, () => Array<string>(width).fill('.'));
type Grid = ReturnType<typeof grid>;
const lower = grid(), torso = grid(), arms = grid();
const palette = approvedHead.palette;
function pixel(target: Grid, p: PixelPoint, color: string) {
  if (p.x >= 0 && p.x < width && p.y >= 0 && p.y < height) target[p.y][p.x] = color;
}
function polygon(target: Grid, points: PixelPoint[], color: string, outline?: string) {
  for (const span of polygonSpans(points)) for (let x = span.from; x < span.to; x++) pixel(target,{ x,y:span.y },color);
  if (outline) points.forEach((p,i)=>linePixels(p,points[(i+1)%points.length]).forEach(q=>pixel(target,q,outline)));
}
function hull(points:PixelPoint[]) {
  const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y);
  const cross=(a:PixelPoint,b:PixelPoint,c:PixelPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const half=(arr:PixelPoint[])=>{const out:PixelPoint[]=[];for(const p of arr){while(out.length>=2&&cross(out[out.length-2],out[out.length-1],p)<=0)out.pop();out.push(p)}return out;};
  return [...half(sorted).slice(0,-1),...half(sorted.reverse()).slice(0,-1)];
}
function shape(target:Grid, points:WorldPoint[], fill:string, outline?:string) {
  polygon(target,hull(points.map(screen)),fill,outline);
}
function face(target:Grid, points:WorldPoint[], color:string) { polygon(target,points.map(screen),color); }
function seam(target:Grid, points:WorldPoint[], color:string) {
  for(let i=1;i<points.length;i++)linePixels(screen(points[i-1]),screen(points[i])).forEach(q=>pixel(target,q,color));
}
const mix=(a:WorldPoint,b:WorldPoint,t:number):WorldPoint=>({x:a.x+(b.x-a.x)*t,depth:a.depth+(b.depth-a.depth)*t,elevation:a.elevation+(b.elevation-a.elevation)*t});
function offset(p:WorldPoint,x:number,d:number,z:number):WorldPoint {return {x:p.x+x,depth:p.depth+d,elevation:p.elevation+z};}

/** A tapered rounded limb. Cross-sections are normal to the world-space bone,
 * so the upper and lower arm have an actual elbow and the shoes point forward. */
function tube(target:Grid,a:WorldPoint,b:WorldPoint,radiusA:number,radiusB:number,main:string,shade:string,light:string,outline='k') {
  const dx=b.x-a.x,dy=b.depth-a.depth,dz=b.elevation-a.elevation;
  const planar=Math.hypot(dx,dy);
  const length=Math.hypot(dx,dy,dz)||1;
  // The lateral vector is perpendicular to the limb. A second perpendicular spans its thickness.
  const u=planar>.001?{x:-dy/planar,depth:dx/planar,elevation:0}:{x:0,depth:1,elevation:0};
  const v={x:(dy*u.elevation-dz*u.depth)/length,depth:(dz*u.x-dx*u.elevation)/length,elevation:(dx*u.depth-dy*u.x)/length};
  const ring=(p:WorldPoint,rad:number)=>Array.from({length:8},(_,i)=>{const t=Math.PI*i/4;return offset(p,rad*(u.x*Math.cos(t)+v.x*Math.sin(t)),rad*(u.depth*Math.cos(t)+v.depth*Math.sin(t)),rad*(u.elevation*Math.cos(t)+v.elevation*Math.sin(t)));});
  const start=ring(a,radiusA),end=ring(b,radiusB);
  const vertices=[...start,...end];
  shape(target,vertices,main,outline);
  const faces=Array.from({length:8},(_,i)=>({points:[start[i],start[(i+1)%8],end[(i+1)%8],end[i]],i}));
  const depth=(points:WorldPoint[])=>points.reduce((sum,p)=>sum+p.x+p.depth+p.elevation,0)/points.length;
  const ordered=faces.sort((a,b)=>depth(a.points)-depth(b.points));
  // Three visible planes provide subtle textile/skin shading; the outline remains one pixel.
  for(const [index,f] of ordered.slice(-4).entries())face(target,f.points,index===0?shade:index===3?light:main);
  const edge=hull(vertices.map(screen));edge.forEach((p,i)=>linePixels(p,edge[(i+1)%edge.length]).forEach(q=>pixel(target,q,outline)));
}
function foot(side:'left'|'right',near:boolean) {
  const ankle=r[`${side}Ankle`],toe=r[`${side}Foot`];
  const z=0;
  const footprint=[offset(ankle,3,-3.6,z-ankle.elevation),offset(ankle,3,3.6,z-ankle.elevation),offset(toe,-3,4,0),offset(toe,-5,2.8,0),offset(toe,-5,-2.8,0),offset(toe,-3,-4,0)];
  const top=footprint.map((p,i)=>offset(p,0,0,i<2?4:2.7));
  shape(lower,[...footprint,...top],near?'f':'c');
  face(lower,[...top],near?'w':'f');
  face(lower,[footprint[1],footprint[2],footprint[3],top[3],top[2],top[1]],'t');
  const edge=hull([...footprint,...top].map(screen));edge.forEach((p,i)=>linePixels(p,edge[(i+1)%edge.length]).forEach(q=>pixel(lower,q,'k')));
  seam(lower,[offset(toe,0,-2,3),offset(toe,1,2,3)],'c');
}
function leg(side:'left'|'right',near:boolean) {
  const hip=r[`${side}Hip`],knee=r[`${side}Knee`],ankle=r[`${side}Ankle`];
  foot(side,near);
  tube(lower,offset(knee,0,0,-1),offset(ankle,0,0,1.7),5.2,4.2,near?'q':'p','v',near?'u':'q');
  tube(lower,hip,knee,6.5,5.4,near?'q':'p','v',near?'u':'q');
  seam(lower,[offset(knee,3,near?2.8:-2.8,2),offset(knee,7,near?3.4:-3.4,1)],'p');
  seam(lower,[offset(ankle,0,near?3.4:-3.4,3),offset(ankle,1,near?3.4:-3.4,7)],near?'u':'q');
}
leg('left',false);leg('right',true);
// Pelvis occupies the rear half of the cushion and connects the thighs under the shirt.
const ring=(f:number,z:number,w:number,t:number)=>[
  seatedPoint(f-t,-w+2,z),seatedPoint(f-t+2,-w,z),seatedPoint(f+t-2,-w,z),seatedPoint(f+t,-w+2,z),
  seatedPoint(f+t,w-2,z),seatedPoint(f+t-2,w,z),seatedPoint(f-t+2,w,z),seatedPoint(f-t,w-2,z),
];
const hips=ring(-6,21,10,6),waist=ring(-6,29,10,5.7);
shape(lower,[...hips,...waist],'q','k');
face(lower,[hips[6],hips[7],waist[7],waist[6]],'p');

// Far arm: its elbow and wrist are aligned to the far half of the keyboard.
function arm(target:Grid,side:'left'|'right') {
  const shoulder=r[`${side}Shoulder`],elbow=r[`${side}Elbow`],wrist=r[`${side}Wrist`],hand=r[`${side}Hand`];
  const near=side==='right';
  const cuff=mix(shoulder,elbow,.52);
  const sleeveEnd=mix(shoulder,elbow,.58);
  tube(target,elbow,wrist,3.4,2.35,'l','s','n','s');
  tube(target,cuff,elbow,3.8,3.4,'l','s','n','s');
  tube(target,shoulder,sleeveEnd,4.8,4.15,near?'f':'c','t',near?'w':'f');
  // Flattened palms with a tapered wrist and individual fingertips on the keys.
  // Each vertex uses the wrist/contact world coordinates and the keyboard height.
  const tip=offset(hand,-2.1,0,.3),thumbSide=near?-1:1;
  const palm=[offset(wrist,.6,-2.1,-.15),offset(wrist,.6,2.1,-.15),offset(hand,.8,3.2,.2),offset(tip,0,2.5,0),offset(tip,-.65,0,0),offset(tip,0,-2.5,0),offset(hand,.8,-3.2,.2)];
  const upperPalm=palm.map((point,i)=>offset(point,0,0,i<2?1.8:i===4?.9:1.25));
  shape(target,[...palm,...upperPalm],'l','s');
  face(target,upperPalm,'n');
  const thumb=offset(hand,1.5,thumbSide*3.4,1);
  shape(target,[offset(wrist,-.6,thumbSide*1.8,0),offset(thumb,0,0,0),offset(thumb,-1.3,thumbSide*.5,-.2),offset(hand,-.4,thumbSide*2.1,.7)],'l','s');
  for(const lateral of [-1.25,1.25])seam(target,[offset(tip,.1,lateral,.7),offset(tip,1.6,lateral,1.1)],'m');
}
arm(arms,'left');
// A continuous shirt constructed around the same pelvis, spine and shoulder axis.
const rings=[ring(-6,27,10,6),ring(-7,35,10.5,6.2),ring(-6,44,11.7,6.4),ring(-5,49,12.0,5.5),ring(-5,53,5,4.1)];
shape(torso,rings.flat(),'f','k');
// Rear cream panel, near side seam and shaded lower folds. These are on the actual body surface.
for(let i=0;i<rings.length-1;i++){
  const a=rings[i],b=rings[i+1];
  face(torso,[a[5],a[6],b[6],b[5]],i===0?'c':'f');
  face(torso,[a[6],a[7],b[7],b[6]],i===0?'t':'c');
  face(torso,[a[7],a[0],b[0],b[7]],'f');
  face(torso,[a[0],a[1],b[1],b[0]],i>1?'c':'f');
}
const shirtOutline=hull(rings.flat().map(screen));shirtOutline.forEach((p,i)=>linePixels(p,shirtOutline[(i+1)%shirtOutline.length]).forEach(q=>pixel(torso,q,'k')));
face(torso,[seatedPoint(-12,-7,44),seatedPoint(-12,-1,46),seatedPoint(-12,6,43),seatedPoint(-13,4,41),seatedPoint(-13,-4,42)],'w');
seam(torso,[seatedPoint(-13,-7,36),seatedPoint(-13,-1,34),seatedPoint(-13,6,35)],'c');
seam(torso,[seatedPoint(-12,8,40),seatedPoint(-13,9,35),seatedPoint(-12,6,31)],'t');
seam(torso,[seatedPoint(-12,-7,29),seatedPoint(-12,0,28),seatedPoint(-11,7,30)],'t');
// The approved rear-view head is registered by its actual neck pixels, at the projected neck anchor.
const neck=screen(r.neck), registration={x:19,y:38};
for(let y=0;y<=registration.y;y++)for(let x=0;x<approvedHead.width;x++){
  const c=approvedHead.rows[y][approvedHead.width-1-x];
  if(palette[c])pixel(torso,{x:neck.x-registration.x+x,y:neck.y-registration.y+y},c);
}
// Near arm overlays the near sleeve/chest, while the far shoulder remains behind the torso.
const nearArm=grid();arm(nearArm,'right');
const merge=(...layers:Grid[])=>layers.reduce((result,next)=>result.map((row,y)=>row.map((color,x)=>palette[next[y][x]]?next[y][x]:color)),grid());
const sprite=(pixels:Grid):PixelSprite=>({width,height,palette,rows:pixels.map(row=>row.join(''))});
const upper=merge(arms,torso,nearArm);
export const candidate={anchor,sprite:sprite(merge(lower,upper)),lower:sprite(lower),upper:sprite(upper),support:'chairSeat' as const};

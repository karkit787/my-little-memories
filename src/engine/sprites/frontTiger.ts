import type { AnimatedSprite, PixelSprite } from '../types';
import type { TigerPose } from './tiger';
import { APPROVED_FRONT_TIGER, FRONT_TIGER_FACE } from './frontTigerDesign';

const approved = APPROVED_FRONT_TIGER;
const palette = approved.standing.palette;
const WIDTH = 42, HEIGHT = 34;
type Joint = [number, number, number, number];

// Original Option B cells are kept intact in the approved stills. For the
// moving poses, overlapping fur patches share a single exterior ink contour.
class Figure {
  private cells = Array.from({length:HEIGHT},()=>Array<string>(WIDTH).fill('.'));

  dot(x:number,y:number,key:string) {
    x=Math.round(x);y=Math.round(y);
    if(x>0&&x<WIDTH-1&&y>0&&y<HEIGHT-1)this.cells[y][x]=key;
  }
  paint(rows:readonly string[],x:number,y:number,slope=0) {
    rows.forEach((row,j)=>[...row].forEach((key,i)=>{
      if(key!=='.')this.dot(x+i,y+j+Math.round((i-row.length/2)*slope),key);
    }));
  }
  oval(x:number,y:number,rx:number,ry:number,key:string) {
    for(let j=Math.ceil(y-ry);j<=Math.floor(y+ry);j++)
      for(let i=Math.ceil(x-rx);i<=Math.floor(x+rx);i++)
        if(((i-x)/rx)**2+((j-y)/ry)**2<=1)this.dot(i,j,key);
  }
  path(nodes:readonly Joint[],key:string) {
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i];
      const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2));
      for(let j=0;j<=steps;j++){
        const mix=(n:number)=>a[n]+(b[n]-a[n])*j/steps;
        this.oval(mix(0),mix(1),mix(2),mix(3),key);
      }
    }
  }
  finish():PixelSprite {
    const rows=this.cells.map(row=>row.slice());
    for(let y=1;y<HEIGHT-1;y++)for(let x=1;x<WIDTH-1;x++){
      if(this.cells[y][x]!=='.')continue;
      if([this.cells[y-1][x],this.cells[y+1][x],this.cells[y][x-1],this.cells[y][x+1]].some(key=>key!=='.'&&key!=='k'))rows[y][x]='k';
    }
    return {width:WIDTH,height:HEIGHT,palette,rows:rows.map(row=>row.join(''))};
  }
}

// Extract the literal Option B head clusters and remove exterior ink only;
// the union of the head, neck and shoulders receives the final outline.
// Interior eye pupils and mouth ink are preserved.
const FACE = FRONT_TIGER_FACE.map(row=>{
  const first=row.indexOf('k'),last=row.lastIndexOf('k');
  return [...row].map((key,i)=>key==='k'&&(i===first||i===last)?'.':key).join('');
});
function blink(rows:readonly string[]) {
  return rows.map(row=>row.replace(/kegk/g,'dddd').replace(/[eg]/g,'d'));
}
function face(figure:Figure,x:number,y:number,closed=false,rolled=false) {
  const rows=closed?blink(FACE):FACE;
  figure.paint(rolled?rows.slice().reverse().map(row=>[...row].reverse().join('')):rows,x,y);
}
function blinkStill(sprite:PixelSprite):PixelSprite {
  return {...sprite,rows:sprite.rows.map(row=>row.replace(/kegk/g,'dddd').replace(/[eg]/g,'d'))};
}
function flip(sprite:PixelSprite):PixelSprite {
  return {...sprite,rows:sprite.rows.map(row=>[...row].reverse().join(''))};
}
function tail(figure:Figure,nodes:Joint[]) {
  figure.path(nodes,'m');
  const a=nodes[1],b=nodes[2],end=nodes[nodes.length-1];
  figure.oval(a[0],a[1]-1,a[2]*.75,.65,'l');
  figure.oval(b[0],b[1],b[2]*.85,.75,'d');
  figure.oval(end[0],end[1],end[2]*.75,end[3]*.75,'d');
}
function raisedTail(figure:Figure,y:number,sway=0) {
  tail(figure,[[10,y,2.4,2.2],[7,y-1,2.1,2],[5,y-4,1.9,2],[5+sway,y-8,1.8,1.8],[6+sway,y-10,1.5,1.4]]);
}
function curledTail(figure:Figure,y=26,sway=0) {
  tail(figure,[[12,y,2.7,2],[7,y,2.5,2],[4,y-2,1.8,1.8],[5,y-4-sway,1.6,1.6],[7,y-3-sway,1.4,1.3]]);
}
function leg(figure:Figure,nodes:Joint[],far=false) {
  figure.path(nodes,far?'d':'m');
  const foot=nodes[nodes.length-1],previous=nodes[nodes.length-2];
  figure.path([[previous[0],previous[1],Math.max(1,previous[2]*.7),Math.max(.8,previous[3]*.6)],foot],far?'t':'c');
  if(!far){
    const root=nodes[0];
    figure.oval(root[0]-.4,root[1]-.7,root[2]*.65,root[3]*.65,'l');
    figure.oval(foot[0],foot[1]-.4,Math.max(.8,foot[2]*.55),.65,'w');
  }
}

// Broad native fur clusters from the approved isometric torso, shortened
// and flattened for the Option B side-on silhouette.
const BODY=[
  '.....llllllll.......',
  '...llllllllllll.....',
  '..mlltdlltdlllmmm...',
  '.mmmtdlltdlltdmmmm..',
  'mmmmlldmmmmmmmmmmmm.',
  'mmmmmmmmmmmmmmmmltmm',
  'mmmmmmmmmmmmmmlttccm',
  'mmmmmmmmmmmmmlttcccc',
  '.dmmmmmmmmmttccwwccc',
  '.ddmmmmmmttccccccccc',
  '..dmmmmttccccccccc..',
  '....mmmmttcccc......',
];
const LOW_BODY=[
  '.....llllllllll.....',
  '...llllllllllllll...',
  '..mlltdlltdlltdlmm..',
  '.mmmmlmmmmmmmmmltmm.',
  'mmmmmmmmmmmmmlttcccc',
  'mmmmmmmmmmmmlttccwcc',
  '.dmmmmmmmmmttccccccc',
  '..ddmmmmmttcccccccc.',
  '....dmmmtttccccc....',
];
const ROLLED_BODY=[
  '......ttccccccctt.....',
  '....ttccwwwwwcccctt...',
  '..mttccwwwwwwwccccttl.',
  '.mmttccwwwwwwwccccttll',
  'mmlttccwwwwwwccccttlll',
  'mmlttcccwwwwccccttllmm',
  'mmlttcccccccccttllmmmm',
  'dmmlttcccccccttllmmmmm',
  '.dmmmllttttttllmmmmmd.',
  '..dmmmdllmllmmmmmmdd..',
  '....ddmmmmmmmmmmdd....',
  '......dddddddddd......',
];
const STRIDE=[0,2,3,1,-1,-2,-2,0], LIFT=[0,0,0,0,0,1,3,2];

function walk(phase:number) {
  const f=new Figure();
  const bob=phase%4===1?1:0;
  raisedTail(f,20+bob,Math.round(Math.sin(phase*Math.PI/4)));
  const foot=(root:number,offset:number,far:boolean,hind:boolean)=>{
    const index=(phase+offset)%8,advance=STRIDE[index],lift=LIFT[index];
    const y=(far?28:29)-lift;
    leg(f,[[root,23+bob,hind?3:2.6,3],[root+advance*.4,26+bob,1.9,2],[root+advance,y,2,1]],far);
  };
  foot(15,2,true,true);foot(28,6,true,false);
  f.paint(BODY,9,16+bob);
  foot(12,4,false,true);foot(29,0,false,false);
  face(f,19,9+bob);
  return flip(f.finish());
}

function resting(phase:number,sleep:boolean) {
  const f=new Figure();
  curledTail(f,28);
  f.paint(LOW_BODY,sleep?10:8,(sleep?21:20)-(phase%2));
  // Low chest and tucked forepaws are a continuous cream cluster.
  f.oval(27,28,5,2,'c');f.oval(29,29,2.3,.9,'w');
  face(f,sleep?18:19,sleep?16:14,sleep||phase===2);
  return f.finish();
}

function lowPose(phase:number,stretch:boolean,land=false) {
  const f=new Figure();
  const headY=stretch?16:15+Math.min(1,phase);
  if(stretch)raisedTail(f,18,phase===1?1:0);else curledTail(f,27);
  const reach=stretch?[31,35,34][phase]:30+phase;
  leg(f,[[13,23,2.9,3],[11,26,2,2],[13,28,2,1]],true);
  leg(f,[[27,24,2.7,2.5],[reach-3,26,1.8,1.8],[reach-2,28,2,1]],true);
  f.paint(stretch?BODY:LOW_BODY,8,stretch?15:20);
  leg(f,[[12,23,3,3],[11,27,2.2,2],[12,29,2.1,1]],false);
  leg(f,[[26,24,2.8,2.8],[reach-3,27,1.8,1.6],[reach,29,2.2,1]],false);
  face(f,18,headY);
  return flip(land&&phase===2?approved.standing:f.finish());
}

function jumping(phase:number,down:boolean) {
  const f=new Figure();
  const slope=down?.24:phase===3?.06:-.25;
  const hipY=down?17:21,shoulderY=down?23:phase===3?22:18;
  const frontX=down?[34,36,37,35][phase]:[37,38,35,35][phase];
  const frontY=down?[25,27,29,29][phase]:[19,18,22,28][phase];
  const rearX=down?[7,8,11,13][phase]:[7,9,11,13][phase];
  const rearY=down?[15,18,23,27][phase]:[29,27,25,27][phase];
  raisedTail(f,hipY-1,phase%2);
  leg(f,[[14,hipY,2.7,2.6],[rearX+3,rearY-2,1.9,2],[rearX+3,rearY-2,2,1]],true);
  leg(f,[[27,shoulderY,2.5,2.5],[frontX-4,frontY-2,1.7,1.8],[frontX-3,frontY-2,2,1]],true);
  f.paint(BODY,8,down?13:15,slope);
  leg(f,[[12,hipY,3.1,3],[rearX+2,rearY-2,2,2],[rearX,rearY,2.1,1]],false);
  leg(f,[[27,shoulderY,2.6,2.5],[frontX-4,Math.min(28,frontY+1),1.9,1.7],[frontX,frontY,2.1,1]],false);
  face(f,17,down?12:phase===3?12:6);
  return flip(f.finish());
}

function grooming(phase:number) {
  // Same approved seated body, with the right forepaw lifted into the
  // muzzle. Remove its original contact pixels before posing the arm.
  const f=new Figure();
  const body=approved.sit.rows.map((row,y)=>y>=24?row.slice(0,25)+'.'.repeat(WIDTH-25):row);
  f.paint(body,0,0);
  const y=[20,17,18,20][phase];
  leg(f,[[27,21,2.8,2.5],[27,24,1.8,2],[30,y+2,1.8,1.8],[30,y,2,1.2]]);
  if(phase===2){
    face(f,12,5,true);
  }
  return f.finish();
}
function bellyUp(phase:number) {
  const f=new Figure(),flex=phase===1?1:0;
  curledTail(f,28);
  leg(f,[[12,23,2.7,2.5],[11,20,2,2],[13,17-flex,2,1]],true);
  leg(f,[[26,23,2.7,2.5],[26,19,2,2],[24,17,2,1]],true);
  f.paint(ROLLED_BODY,7,19);
  f.oval(27,24,4,4,'t');
  // Rotate the entire approved face, including eyes, nose, ears and
  // cream muzzle, so the crown rests on the supporting surface.
  face(f,19,17,phase===2,true);
  leg(f,[[12,26,3,3],[9,24,2.1,2],[8,22+flex,2.1,1.2]]);
  leg(f,[[24,26,2.7,2.5],[23,23,2,2],[21,21-flex,2,1.2]]);
  return f.finish();
}
function tailFlick(phase:number) {
  const f=new Figure();
  const sway=[0,1,2,1,0,-1][phase];
  curledTail(f,26,sway);
  const body=approved.sit.rows.map(row=>'.'.repeat(11)+row.slice(11));
  f.paint(body,0,0);
  return f.finish();
}
const animation=(frames:PixelSprite[],frameDurationMs:number):AnimatedSprite=>({frames,frameDurationMs});
const still=(sprite:PixelSprite,duration:number)=>animation([sprite,sprite,blinkStill(sprite),sprite],duration);
export const FRONT_STANDING = flip(approved.standing);
export const FRONT_TIGER_SPRITES:Record<TigerPose,AnimatedSprite> = {
  sleep:animation([0,1,1,0].map(i=>resting(i,true)),1100),
  sit:still(approved.sit,1000),
  humanSit:still(approved.humanSit,1000),
  loaf:animation([0,0,2,0].map(i=>resting(i,false)),1000),
  bellyUp:animation([0,1,0,2].map(bellyUp),550),
  walk:animation(Array.from({length:8},(_,i)=>walk(i)),90),
  stretch:animation([0,1,1,2].map(i=>lowPose(i,true)),210),
  groom:animation([0,1,2,3].map(grooming),170),
  tailFlick:animation(Array.from({length:6},(_,i)=>tailFlick(i)),180),
  crouch:animation([0,1,2].map(i=>lowPose(i,false)),140),
  jumpUp:animation([0,1,2,3].map(i=>jumping(i,false)),150),
  jumpDown:animation([0,1,2,3].map(i=>jumping(i,true)),150),
  land:animation([0,1,2].map(i=>lowPose(i,false,true)),80),
};

/** Traversal artwork follows the existing simulation phase; it never advances
 * or changes the underlying Tiger state. */
export function selectFrontTigerFrame(pose:TigerPose,timing:{elapsedInStateMs:number;stateTimerMs:number;jumpProgress:number},elapsedMs:number):PixelSprite {
  const clip=FRONT_TIGER_SPRITES[pose],count=clip.frames.length;
  let index:number;
  if(pose==='jumpUp'||pose==='jumpDown')index=Math.min(count-1,Math.floor(timing.jumpProgress*count));
  else if(pose==='crouch'||pose==='land')index=Math.min(count-1,Math.floor(timing.elapsedInStateMs/Math.max(1,timing.stateTimerMs)*count));
  else if(pose==='stretch')index=Math.min(count-1,Math.floor(timing.elapsedInStateMs/clip.frameDurationMs));
  else index=Math.floor((pose==='walk'?elapsedMs:timing.elapsedInStateMs)/clip.frameDurationMs)%count;
  return clip.frames[Math.max(0,index)];
}

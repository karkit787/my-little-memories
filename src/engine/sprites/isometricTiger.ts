import { PALETTE as P } from '../palette';
import type { PixelSprite } from '../types';
import type { TigerPose } from './tiger';

export type IsoTigerPose=TigerPose|'standing';
export interface IsoTigerFrame extends PixelSprite {
  /** The logical ground/airborne contact point, independent of animated paws. */
  anchor:{x:number;y:number};
}
export interface IsoTigerAnimation {
  frames:IsoTigerFrame[];
  frameDurationMs:number;
}

const palette={'.':null,k:P.ink,d:P.tigerFurDark,m:P.tigerFurMid,l:P.tigerFurLight,t:P.tigerTaupe,c:P.tigerCream,w:P.tigerCreamBright,e:P.tigerEye,g:P.tigerEyeLight,n:P.tigerNose};
const WIDTH=42,HEIGHT=34;
const ANCHOR={x:21,y:32};

/** All skin and fur clusters are painted onto one silhouette. Limbs overlap
 * their anatomical roots before the exterior outline is generated.
 */
class Figure {
  private grid=Array.from({length:HEIGHT},()=>Array<string>(WIDTH).fill('.'));

  dot(x:number,y:number,color:string){
    x=Math.round(x);y=Math.round(y);
    if(x>0&&y>0&&x<WIDTH-1&&y<HEIGHT-1)this.grid[y][x]=color;
  }
  paint(rows:readonly string[],x:number,y:number,slope=0){
    rows.forEach((row,j)=>[...row].forEach((color,i)=>{
      if(color!=='.')this.dot(x+i,y+j+Math.round((i-11)*slope),color);
    }));
  }
  ellipse(x:number,y:number,rx:number,ry:number,color:string){
    for(let py=Math.ceil(y-ry);py<=Math.floor(y+ry);py++)for(let px=Math.ceil(x-rx);px<=Math.floor(x+rx);px++){
      if(((px-x)/rx)**2+((py-y)/ry)**2<=1)this.dot(px,py,color);
    }
  }
  /** A tapered series of connected fur clusters follows the articulated limb. */
  path(nodes:readonly Joint[],color:string){
    for(let i=0;i<nodes.length-1;i++){
      const a=nodes[i],b=nodes[i+1];
      const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*2));
      for(let j=0;j<=steps;j++){
        const t=j/steps;
        this.ellipse(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.rx+(b.rx-a.rx)*t,a.ry+(b.ry-a.ry)*t,color);
      }
    }
  }
  finish():IsoTigerFrame {
    // Outline the union of all anatomy. No independent paw or neck borders.
    const result=this.grid.map(row=>row.slice());
    for(let y=1;y<HEIGHT-1;y++)for(let x=1;x<WIDTH-1;x++){
      if(this.grid[y][x]!=='.')continue;
      if(this.grid[y][x-1]!=='.'||this.grid[y][x+1]!=='.'||this.grid[y-1][x]!=='.'||this.grid[y+1][x]!=='.')result[y][x]='k';
    }
    // Close isolated single-pixel gaps where adjoining fur clusters meet.
    for(let y=1;y<HEIGHT-1;y++)for(let x=1;x<WIDTH-1;x++){
      if(result[y][x]==='.'&&result[y][x-1]!=='.'&&result[y][x+1]!=='.'&&result[y-1][x]!=='.'&&result[y+1][x]!=='.')result[y][x]='d';
    }
    return {width:WIDTH,height:HEIGHT,rows:result.map(row=>row.join('')),palette,anchor:{...ANCHOR}};
  }
}
interface Joint {x:number;y:number;rx:number;ry:number}
const joint=(x:number,y:number,rx:number,ry=rx):Joint=>({x,y,rx,ry});

/** Three-quarter near profile. The nose and far eye move toward the
 * destination; the broad cheek on the near side stays creamy and round.
 */
const PROFILE=[
  '...ll........l....',
  '..lddl......ldl...',
  '..ldml.....lmdl...',
  '...lmmllllllmmll..',
  '..mlllltdlltdllll.',
  '.mmlltdlllldllltl.',
  '.mltdkegktttdkel..',
  '.mlttkegkttttdel..',
  '.mltttttttcccttll.',
  '.mlttcccccccncctll',
  '..lcccwwwcccnwwcwl',
  '..lccwwwwccccccwl.',
  '...tccccccccctt...',
  '....ttccccctt.....',
];

const QUARTER=[
  '...ll........ll...',
  '..lddl......lddl..',
  '..ldml.....ldmll..',
  '...lmmllllllmmll..',
  '..mlllltdlltdllll.',
  '.mmllldllllldllll.',
  '.mlldkegkttkegkll.',
  '.mlllkegkttkegkll.',
  '.mlttttttttttttll.',
  '.mltccccccncccccl.',
  '..lccwwwcckwwccwl.',
  '..ttcwwwwcwwccctl.',
  '...ttccccccccctt..',
  '....ttccccctt.....',
];

const REAR_HEAD=[
  '...ll........l....',
  '..lddl......ldl...',
  '..ldml.....lmdl...',
  '...lmmllllllmmll..',
  '..mlllltdlltdllll.',
  '.mmlltdlltdlltdll.',
  '.mlltdlltdlltdlll.',
  '.mllllmllmllmllml.',
  '.mdmmmmmmmmmmmmml.',
  '..dmmmmmmmmmmmmd..',
  '...dmmmmmmmdddd...',
  '....dmmmmmdd......',
  '.....mmmmmm.......',
];

const SIDE_BODY=[
  '.......llllllll.......',
  '.....llllllllllll.....',
  '...mllltdlltdlllmmm...',
  '..mmmlltdlltdlltdmmm..',
  '.mmmmlltdlmmddmmdmmmm.',
  'mmmmmlldmmmmmmmmmlmmmm',
  'mmmmmmmmmmmmmmmmmlttmm',
  'mmmmmmmmmmmmmmmmlttccm',
  'mmmmmmmmmmmmmmmlttcccc',
  'mmmmmmmmmmmmmtttccwccc',
  'dmmmmmmmmmmmtttccwwccc',
  '.dmmmmmmmmtttcccwwcccc',
  '.ddmmmmmmttcccccccccc.',
  '..ddmmmttcccccccccc...',
  '....dmmmtttccccc......',
  '......mmmmtttt........',
];
const SEATED_BODY=[
  '......lllllll.......',
  '....llmmlllllll.....',
  '...mmmltttlllmmm....',
  '..mmmmltccctllmmm...',
  '.mmmmdtccwcccttmmm..',
  '.mmmmdtccwwwcctmmmm.',
  'mmmmmdtccwwwcctmmmm.',
  'mmmmmdtccwwwcctmmmmm',
  'mmmmmdtccccccctmmmmm',
  'dmmmmdttcccccttmmmmd',
  '.dmmmmdttttttdmmmmd.',
  '..ddmmmmmmmmmmmdd...',
  '...ddmmmmmmmmdd.....',
  '.....mmmmmmmm.......',
];

const HUMAN_BODY=[
  '.......lllllll.......',
  '.....llmlllllmll.....',
  '....mmltttttttmmm....',
  '...mmmltcccccctmmm...',
  '..mmmmdtccwwwcctmmm..',
  '..mmmmdtccwwwcctmmm..',
  '.mmmmmdtccwwwcctmmmm.',
  '.mmmmmdtccwwwcctmmmm.',
  'mmmmmdttcwwwwcctmmmmm',
  'mmmmmdttccccccctmmmmm',
  'dmmmmmdttccccctdmmmmd',
  '.dmmmmmmttttttmmmmd.',
  '..ddmmmmmmmmmmmdd...',
  '....mmmmmmmmmmm.....',
];

const LOAF_BODY=[
  '.......llllllll......',
  '.....llllllllllll....',
  '...mllltdlltdllmmm...',
  '..mmmmlltdlltdlmmmm..',
  '.mmmmmlmmmmmmmmmltmm.',
  'mmmmmmmmmmmmmmmlttcmm',
  'mmmmmmmmmmmmmmtttcccc',
  'mmmmmmmmmmmmmtttccwcc',
  'dmmmmmmmmmmttttccwwcc',
  '.dmmmmmmmtttccccccccc',
  '..ddmmmttccccccccccc.',
  '...dmmttcccccccccc...',
  '.....mmmmttttt.......',
];

type HeadKind='profile'|'quarter'|'rear';
function head(figure:Figure,kind:HeadKind,x:number,y:number,blink=false){
  const rows=kind==='rear'?REAR_HEAD:kind==='quarter'?QUARTER:PROFILE;
  figure.paint(rows.map((row,i)=>blink&&(i===6||i===7)?row.replace(/[eg]/g,'d'):row),x,y);
}
function tail(figure:Figure,nodes:Joint[]){
  figure.path(nodes,'m');
  // A soft upper edge and alternating broad tabby bands, without internal ink.
  const first=nodes[0],last=nodes[nodes.length-1];
  figure.path([joint(first.x,first.y-1,Math.max(.8,first.rx*.55),.8),joint(nodes[1].x,nodes[1].y-1,1,.7)],'l');
  for(const i of [2,4]){
    const q=nodes[Math.min(i,nodes.length-2)];
    figure.ellipse(q.x,q.y,Math.max(.7,q.rx*.7),.65,'d');
  }
  figure.ellipse(last.x,last.y,Math.max(.7,last.rx*.7),Math.max(.7,last.ry*.75),'d');
}
function curledTail(figure:Figure,sway=0){
  tail(figure,[joint(12,24,2.5,2),joint(8,26,2.4,2),joint(4,25,2.1,2),joint(3,22-sway,1.8,2),joint(5,20-sway,1.6,1.5),joint(7,21-sway,1.2,1.25)]);
}
function raisedTail(figure:Figure,sway=0,rootY=17){
  tail(figure,[joint(10,rootY,2.4,2.4),joint(6,rootY-1,2.2),joint(4,rootY-4,2),joint(4+sway,rootY-8,1.8),joint(5+sway,rootY-10,1.65),joint(7+sway,rootY-11,1.35)]);
}

/** The colour change at the foot is a continuous curved fur patch, never a
 * second outlined paw sprite. Far legs are laid behind the torso.
 */
function leg(figure:Figure,nodes:Joint[],far=false,cream=true){
  figure.path(nodes,far?'d':'m');
  const foot=nodes[nodes.length-1],previous=nodes[nodes.length-2];
  if(cream){
    figure.path([joint(previous.x,previous.y,Math.max(1,previous.rx*.68),Math.max(.8,previous.ry*.65)),
      joint(foot.x,foot.y,foot.rx,foot.ry)],far?'t':'c');
    if(!far)figure.ellipse(foot.x+.4,foot.y-.35,Math.max(.8,foot.rx*.55),.65,'w');
  }
  if(!far){
    const root=nodes[0];
    figure.ellipse(root.x-.45,root.y-1,Math.max(1,root.rx*.65),Math.max(1,root.ry*.65),'l');
  }
}

// Eight four-beat gait phases. The stance foot moves back through the body
// coordinates while the swing foot lifts and travels forward again.
const STRIDE=[3,2,1,0,-1,-2,-1,1];
const LIFT=[0,0,0,0,0,1,3,2];
function gait(phase:number,offset:number,standing:boolean){
  const i=(phase+offset)%8;
  return {advance:standing?0:STRIDE[i],lift:standing?0:LIFT[i]};
}
function movingLeg(figure:Figure,rootX:number,rootY:number,footX:number,groundY:number,phase:number,offset:number,far:boolean,hind:boolean,standing:boolean){
  const {advance,lift}=gait(phase,offset,standing);
  const fx=footX+advance,fy=groundY-lift;
  const bend=hind?-1:0;
  leg(figure,[joint(rootX,rootY,hind?3:2.4,3),joint(rootX+bend+advance*.35,rootY+4,hind?2.2:1.8,2.1),
    joint(fx-advance*.2,fy-2,1.5,1.8),joint(fx,fy,2.1,1.15)],far,!far);
}
function standingOrWalking(phase:number,standing:boolean,rear:boolean){
  const figure=new Figure();
  const bob=standing?0:phase%4===1?1:0;
  raisedTail(figure,standing?0:Math.round(Math.sin(phase*Math.PI/4)),17+bob);
  movingLeg(figure,14,20+bob,14,27.5,phase,4,true,true,standing);
  movingLeg(figure,29,19+bob,30,27.5,phase,6,true,false,standing);
  figure.paint(rear?rearBody(SIDE_BODY):SIDE_BODY,7,11+bob);
  movingLeg(figure,11,20+bob,11,29.5,phase,2,false,true,standing);
  movingLeg(figure,26,19+bob,27,29.5,phase,0,false,false,standing);
  // The chest and lower cheek overlap the front shoulder.
  head(figure,rear?'rear':'profile',22,7+bob);
  return figure.finish();
}
function seated(phase:number,human:boolean,sway=0,rear=false){
  const figure=new Figure();
  curledTail(figure,sway);
  if(human){
    figure.paint(HUMAN_BODY,10,13);
    leg(figure,[joint(13,24,4.2,3.5),joint(10,27,3.1,2.3),joint(9,29.5,2.4,1.1)],false);
    leg(figure,[joint(27,24,4.2,3.5),joint(30,27,3.1,2.3),joint(31,29.5,2.4,1.1)],false);
    leg(figure,[joint(16,17,2.4,2.7),joint(15.5,21,1.9,2),joint(17,23,2,1.3)],false);
    leg(figure,[joint(24,17,2.4,2.7),joint(25,21,1.9,2),joint(23,23.5,2,1.3)],false);
    figure.ellipse(17,24.2,1.7,.65,'t');
    figure.ellipse(23,24.7,1.7,.65,'t');
    head(figure,'quarter',12,3,phase===2);
  }else{
    leg(figure,[joint(21,17,2.4,3),joint(21,24,1.6,2.4),joint(21,27.5,2,1.2)],true);
    figure.paint(rear?rearBody(SEATED_BODY):SEATED_BODY,9,15);
    leg(figure,[joint(13,24,3.5,3.2),joint(12,27,2.5,2),joint(12,29.5,2.6,1.1)],false);
    leg(figure,[joint(25,17,2.6,3),joint(25,24,1.8,2.5),joint(26,29.5,2.15,1.1)],false);
    head(figure,rear?'rear':'quarter',17,6,phase===2);
  }
  return figure.finish();
}
function loaf(phase:number,rear=false){
  const figure=new Figure();
  curledTail(figure);
  figure.paint(rear?rearBody(LOAF_BODY):LOAF_BODY,10,18);
  // A continuous cream bib and tucked paws, flush with the rounded belly.
  if(!rear){figure.ellipse(27,27,4.5,2.5,'c');figure.ellipse(28,29,2.2,1.1,'w');}
  head(figure,rear?'rear':'quarter',19,12,phase===2);
  return figure.finish();
}

// In a rear three-quarter view the bib is hidden by the near shoulder.
function rearBody(rows:readonly string[]){
  return rows.map((row,i)=>row.replace(/[cw]/g,i<9?'m':'t'));
}

const REST_HEAD=[
  '...ll.......ll...',
  '..lmdl.....lmdl..',
  '..lmmllllllmmll..',
  '.mllltdlltdlllll.',
  'mlltdkddkttkdklm.',
  'mlttttttttttttlll',
  'mlttccccccncccccl',
  '.lccwwwwcckwwccwl',
  '.ttcccccccccccttl',
  '..ttccccccccctt..',
];

const SLEEP_BODY=[
  '......llllllllll.......',
  '....llllllllllllll.....',
  '..mllltdlltdlltdllmm...',
  '.mmmmlltdlltdlltdlmmm..',
  'mmmmmlmmmmmmmmmmmmmlmm.',
  'mmmmmmmmmmmmmmmmmlttcm.',
  'mmmmmmmmmmmmmmmmlttcccc',
  'dmmmmmmmmmmmmmtttcccccc',
  '.dmmmmmmmmmmtttccccwccc',
  '..ddmmmmmmttcccccccccc.',
  '....dmmmtttccccccc.....',
  '......mmmmtttt.........',
];

const STRETCH_BODY=[
  '...llllllll............',
  '..lllllllllll..........',
  '.mllltdlltdlllll.......',
  'mmmlltdlltdllmlmmm.....',
  'mmmmlmmmmmmmmmmlmmmm...',
  'mmmmmmmmmmmmmmmmmltmmm.',
  'dmmmmmmmmmmmmmmmmtttmmm',
  '.dmmmmmmmmmmmmmmtttcccm',
  '.ddmmmmmmmmmmtcccwwcccm',
  '..dmmmmmmtttccccwwcccm.',
  '....mmmttccccccccccm...',
  '......mmmmtttttmm......',
];

const CROUCH_BODY=[
  '......llllllllll.......',
  '....llllllllllllll.....',
  '..mllltdlltdlltdllmm...',
  '.mmmmlltdlltdlltdlmmm..',
  'mmmmmlmmmmmmmmmmmmmlmmm',
  'mmmmmmmmmmmmmmmmmltttcm',
  'mmmmmmmmmmmmmmmmlttcccc',
  'dmmmmmmmmmmmmmtttccwccc',
  '.dmmmmmmmmmmtttccwwcccc',
  '..ddmmmmmmttcccccccccc.',
  '....dmmmtttcccccccc....',
];

// The upper cream fur follows the convex abdomen, with the back flattened
// along the support. The neck continues into the head at the right shoulder.
const ROLLED_BODY=[
  '.......ttccccccctt.....',
  '.....ttccwwwwwcccctt...',
  '...mttccwwwwwwwccccttl.',
  '..mmttccwwwwwwwccccttll',
  '.mmlttccwwwwwwccccttlll',
  'mmmlttcccwwwwccccttlllm',
  'mmmlttcccccccccttllmmmm',
  'dmmlttcccccccttllmmmmmm',
  'dmmmllttttttllmmmmmmmdl',
  '.dmmmdllmllmmmmmmmmdd..',
  '..ddmmmmmmmmmmmmmmdd...',
  '...dddmmmmmmmmmmdd.....',
  '.....dddddddddd........',
];

// A reclined three-quarter face with the chin toward the chest, cheeks
// facing the camera and the crown and ears on the supporting side.
const RECLINED_FACE=[
  '....ttcccccc.......',
  '..ttcccccccccl.....',
  '.tcccwwccwwcccl....',
  '.lccwwcncwwwcccl...',
  '.lccwwckcwwccctl...',
  '.llttccccccctttll..',
  '.llkegktttkegklll..',
  '..lkegklltkegklll..',
  '..lltdllllldllllm..',
  '..mlltdlltdlllmmm..',
  '...mmlltdlltdmmmd..',
  '.....ldlmmmdldl....',
  '.....ldl.....ldl...',
  '......l.......l....',
];

function sleeping(phase:number){
  const figure=new Figure();
  curledTail(figure);
  // Her head lies on the floor, lower than the gently breathing back.
  figure.paint(SLEEP_BODY,8,18-(phase%2));
  figure.paint(REST_HEAD,22,20);
  figure.ellipse(25,29,4,1,'c');
  return figure.finish();
}

function stretching(phase:number,rear=false){
  const figure=new Figure();
  raisedTail(figure,phase===1?1:0,15);
  const reach=[33,37,35][phase];
  leg(figure,[joint(13,17,2.7,3),joint(13,23,2,2.5),joint(14,27.5,2,1.2)],true);
  leg(figure,[joint(26,21,2.5,2.6),joint(30,26,1.7,1.6),joint(reach-3,27.5,2,1.1)],true);
  figure.paint(rear?rearBody(STRETCH_BODY):STRETCH_BODY,7,12);
  leg(figure,[joint(11,17,3.2,3.2),joint(10,23,2.2,2.4),joint(11,29.5,2.1,1.1)],false);
  head(figure,rear?'rear':'profile',20,phase===1?15:13);
  leg(figure,[joint(25,22,2.6,2.8),joint(29,27,1.8,1.8),joint(reach+1,29.5,2.2,1.1)],false);
  return figure.finish();
}

function crouching(phase:number,rear=false){
  const figure=new Figure();
  const lower=phase===0?0:1;
  tail(figure,[joint(11,24,2.5,2),joint(7,25,2.2,1.8),joint(4,25,1.9,1.4),joint(3,23,1.6,1.4),joint(5,22-phase*.4,1.25,1.2)]);
  leg(figure,[joint(14,22,2.2,2.2),joint(11,25,1.8,1.8),joint(15,27.5,2.1,1.1)],true);
  leg(figure,[joint(28,21,2.1,2.2),joint(30,25,1.6,1.7),joint(28,27.5,2,1.1)],true);
  figure.paint(rear?rearBody(CROUCH_BODY):CROUCH_BODY,7,16+lower);
  leg(figure,[joint(13,22,3.5,3.2),joint(10,26,2.7,2.1),joint(13,29.5,2.3,1.1)],false);
  leg(figure,[joint(26,22,2.9,2.5),joint(30,26,1.9,1.8),joint(27,29.5,2.2,1.1)],false);
  head(figure,rear?'rear':'profile',22,14+lower);
  return figure.finish();
}

function jumping(phase:number,down:boolean,rear=false){
  const figure=new Figure();
  // The torso pitches toward the destination. Reaching forelegs are below
  // the chin, and trailing hind legs remain visible beyond the haunch.
  const slope=down?.25:phase===3?.1:-.28;
  const bodyY=down?13:14;
  const shoulderY=down?21:phase===3?20:17;
  const hindY=down?16:22;
  const frontX=down?[34,38,39,38][phase]:[39,39,35,38][phase];
  const frontY=down?[24,27,29,29.5][phase]:[18,16.5,21,27][phase];
  const hindX=down?[6,5,8,12][phase]:[6,8,11,13][phase];
  const hindFootY=down?[14,16,20,24][phase]:[29,27,24,26][phase];
  tail(figure,[joint(10,hindY-4,2.5,2.2),joint(6,hindY-5,2.1,1.8),joint(3,hindY-7,1.9,1.5),joint(2,hindY-9,1.6,1.4),joint(4,hindY-11,1.3,1.3)]);
  leg(figure,[joint(14,hindY,2.6,2.8),joint(hindX+4,hindFootY-3,1.9,2),joint(hindX+3,hindFootY-2,2,1.1)],true);
  leg(figure,[joint(28,shoulderY,2.2,2.5),joint(frontX-5,frontY-3,1.7,1.8),joint(frontX-3,frontY-2,1.9,1.1)],true);
  figure.paint(rear?rearBody(SIDE_BODY):SIDE_BODY,7,bodyY,slope);
  leg(figure,[joint(11,hindY,3.2,3.4),joint(hindX+2,hindFootY+(down?2:-3),2.3,2.2),joint(hindX,hindFootY,2.2,1.15)],false);
  head(figure,rear?'rear':'profile',21,down?11:phase===3?12:4);
  leg(figure,[joint(26,shoulderY,2.8,2.6),joint(frontX-5,frontY+1,1.8,1.8),joint(frontX,frontY,2,1.15)],false);
  return figure.finish();
}

function landing(phase:number,rear=false){
  if(phase===2)return standingOrWalking(0,true,rear);
  const figure=new Figure();
  raisedTail(figure,phase,16+phase*3);
  leg(figure,[joint(14,19+phase*2,2.7,2.7),joint(12,24+phase,2.1,1.9),joint(13,27.5,2,1.1)],true);
  leg(figure,[joint(28,22,2.2,2.5),joint(31,26,1.8,1.7),joint(31,27.5,2,1.1)],true);
  figure.paint(rear?rearBody(SIDE_BODY):SIDE_BODY,7,phase===0?13:15,phase===0?.17:0);
  leg(figure,[joint(12,21+phase,3.3,3.1),joint(10,26,2.2,2),joint(11,29.5,2.3,1.1)],false);
  head(figure,rear?'rear':'profile',21,phase===0?13:14);
  leg(figure,[joint(26,23,2.8,2.6),joint(31,27,2,1.8),joint(34,29.5,2.2,1.1)],false);
  return figure.finish();
}

function grooming(phase:number){
  const figure=new Figure();
  curledTail(figure,phase===1?1:0);
  leg(figure,[joint(21,18,2.4,3),joint(21,24,1.7,2),joint(21,27.5,2,1.1)],true);
  figure.paint(SEATED_BODY,9,15);
  leg(figure,[joint(13,24,3.5,3.2),joint(12,27,2.4,2),joint(12,29.5,2.6,1.1)],false);
  const pawY=[20,17,18,20][phase];
  head(figure,'profile',18,phase===1||phase===2?9:7,phase===2);
  // The lifted foreleg curves out from the shoulder, then underneath the muzzle.
  leg(figure,[joint(25,18,2.9,2.8),joint(25,23,2.1,2),joint(29,pawY+2,1.8,1.8),joint(30,pawY,2,1.25)],false);
  return figure.finish();
}

function bellyUp(phase:number){
  const figure=new Figure();
  const flex=phase===1?1:0;
  // The tail lies alongside the rump, following the floor plane.
  tail(figure,[joint(12,27,2.2,1.9),joint(8,28,2.1,1.7),joint(4,27.5,1.8,1.5),joint(3,25.5,1.5,1.4),joint(5,24.5,1.4,1.1)]);
  // Far paws emerge behind the abdomen and chest, relaxed away from the body.
  leg(figure,[joint(12,23,2.8,2.5),joint(11,19,2.2,1.9),joint(13,17-flex,2,1.25)],true);
  leg(figure,[joint(25,22,2.7,2.5),joint(26,18,1.9,1.8),joint(24,17,2,1.2)],true);
  figure.paint(ROLLED_BODY,7,18);
  figure.ellipse(18,22,4.9+flex*.5,2.8,'w');
  // A broad neck overlaps both chest and cheek, in the same rolled orientation.
  figure.ellipse(28,24,3.7,4.1,'t');
  figure.paint(RECLINED_FACE.map((row,i)=>phase===2&&(i===6||i===7)?row.replace(/[eg]/g,'d'):row),22,17,.12);
  // Near haunch and shoulder curve back into loosely curled, rounded feet.
  leg(figure,[joint(12,25,3.5,3),joint(9,23,2.5,2.2),joint(8,21+flex,2.1,1.4)],false);
  leg(figure,[joint(24,25,2.7,2.7),joint(23,22,2,2),joint(21,20-flex,2.1,1.35)],false);
  return figure.finish();
}

function animation(frames:IsoTigerFrame[],frameDurationMs:number):IsoTigerAnimation{return {frames,frameDurationMs};}

/** Foundation artwork, inspected before the remaining poses are generated. */
export const ISO_TIGER_FOUNDATION={
  standing:animation([standingOrWalking(0,true,false),standingOrWalking(0,true,false)],800),
  walk:animation(Array.from({length:8},(_,i)=>standingOrWalking(i,false,false)),90),
  sit:animation([seated(0,false),seated(0,false),seated(2,false),seated(0,false)],1000),
  humanSit:animation([seated(0,true),seated(0,true),seated(2,true),seated(0,true)],1000),
  loaf:animation([loaf(0),loaf(0),loaf(2),loaf(0)],1000),
};
export const ISO_TIGER_FOUNDATION_REAR={
  standing:animation([standingOrWalking(0,true,true),standingOrWalking(0,true,true)],800),
  walk:animation(Array.from({length:8},(_,i)=>standingOrWalking(i,false,true)),90),
};

export const ISO_TIGER_SPRITES:Record<IsoTigerPose,IsoTigerAnimation>={
  ...ISO_TIGER_FOUNDATION,
  sleep:animation([sleeping(0),sleeping(1),sleeping(1),sleeping(0)],1100),
  stretch:animation([0,1,1,2].map(i=>stretching(i)),210),
  crouch:animation([0,1,2].map(i=>crouching(i)),140),
  jumpUp:animation([0,1,2,3].map(i=>jumping(i,false)),150),
  jumpDown:animation([0,1,2,3].map(i=>jumping(i,true)),150),
  land:animation([0,1,2].map(i=>landing(i)),80),
  groom:animation([0,1,2,3].map(i=>grooming(i)),170),
  bellyUp:animation([0,1,0,2].map(i=>bellyUp(i)),550),
  tailFlick:animation([0,1,2,1,0,-1].map(i=>seated(0,false,i)),180),
};
export const ISO_TIGER_REAR:Partial<Record<IsoTigerPose,IsoTigerAnimation>>={
  ...ISO_TIGER_FOUNDATION_REAR,
  sit:animation([seated(0,false,0,true),seated(0,false,0,true)],1000),
  loaf:animation([loaf(0,true),loaf(0,true)],1000),
  stretch:animation([0,1,1,2].map(i=>stretching(i,true)),210),
  crouch:animation([0,1,2].map(i=>crouching(i,true)),140),
  jumpUp:animation([0,1,2,3].map(i=>jumping(i,false,true)),150),
  jumpDown:animation([0,1,2,3].map(i=>jumping(i,true,true)),150),
  land:animation([0,1,2].map(i=>landing(i,true)),80),
  tailFlick:animation([0,1,2,1,0,-1].map(i=>seated(0,false,i,true)),180),
};

/** Traversal poses follow the simulation phase; walking follows projected distance. */
export function selectIsoTigerFrame(animation:IsoTigerAnimation,pose:IsoTigerPose,timing:{elapsedInStateMs:number;stateTimerMs:number;jumpProgress:number},elapsedMs:number,walkDistance?:number):IsoTigerFrame {
  const count=animation.frames.length;
  let index:number;
  if(pose==='walk'){
    const step=Math.floor(walkDistance??elapsedMs/animation.frameDurationMs);
    index=((step%count)+count)%count;
  }else if(pose==='jumpUp'||pose==='jumpDown'){
    index=Math.min(count-1,Math.floor(timing.jumpProgress*count));
  }else if(pose==='crouch'||pose==='land'){
    index=Math.min(count-1,Math.floor(timing.elapsedInStateMs/Math.max(1,timing.stateTimerMs)*count));
  }else if(pose==='stretch'){
    index=Math.min(count-1,Math.floor(timing.elapsedInStateMs/animation.frameDurationMs));
  }else{
    index=Math.floor(timing.elapsedInStateMs/animation.frameDurationMs)%count;
  }
  return animation.frames[index];
}

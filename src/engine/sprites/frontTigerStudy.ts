import { PALETTE as P } from '../palette';
import type { PixelSprite } from '../types';

// Review artwork uses half-room-pixel cells on a fixed 32 × 27 logical frame.
export const FRONT_STUDY_SIZE = { width: 64, height: 54, anchor: { x: 32, y: 46 } };
export type FoundationPose = 'standing' | 'walk' | 'sit' | 'humanSit' | 'loaf';
const palette = { '.': null, k: P.ink, d: P.tigerFurDark, m: P.tigerFurMid, l: P.tigerFurLight,
  t: P.tigerTaupe, c: P.tigerCream, w: P.tigerCreamBright, e: P.tigerEye, g: P.tigerEyeLight, n: P.tigerNose };
type Joint = [x: number, y: number, rx: number, ry: number];

class Cat {
  grid = Array.from({ length: 54 }, () => Array<string>(64).fill('.'));

  dot(x: number, y: number, color: string) {
    if (x > 0 && x < 63 && y > 0 && y < 53) this.grid[y][x] = color;
  }

  oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let j = Math.ceil(y - ry); j <= Math.floor(y + ry); j++)
      for (let i = Math.ceil(x - rx); i <= Math.floor(x + rx); i++)
        if (((i - x) / rx) ** 2 + ((j - y) / ry) ** 2 <= 1) this.dot(i, j, color);
  }

  path(nodes: Joint[], color: string) {
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
      for (let j = 0; j <= steps; j++) {
        const mix = (n: number) => a[n] + (b[n] - a[n]) * j / steps;
        this.oval(mix(0), mix(1), mix(2), mix(3), color);
      }
    }
  }

  finish(): PixelSprite {
    const rows = this.grid.map(row => row.slice());
    for (let y = 1; y < 53; y++) for (let x = 1; x < 63; x++) {
      if (this.grid[y][x] === '.' && [this.grid[y-1][x], this.grid[y+1][x], this.grid[y][x-1], this.grid[y][x+1]].some(c => c !== '.'))
        rows[y][x] = 'k';
    }
    return { width: 64, height: 54, palette, rows: rows.map(row => row.join('')) };
  }
}

// Front-camera face: broad low cheeks, near-symmetrical eyes and a short muzzle.
// The lateral walking pose turns the nose and eye spacing toward the left.
function face(cat: Cat, x: number, y: number, turn = 0, blink = false) {
  const o = (dx: number, dy: number, rx: number, ry: number, c: string) => cat.oval(x+dx,y+dy,rx,ry,c);
  const p = (nodes: Joint[], c: string) => cat.path(nodes.map(([dx,dy,rx,ry])=>[x+dx,y+dy,rx,ry]),c);
  p([[-10,-4,4,5],[-10,-11,2.6,2.2]],'l');
  p([[9,-4,4,5],[9,-11,2.6,2.2]],'l');
  p([[-10,-5,2.5,3],[-10,-10,1.4,1.2]],'d');
  p([[9,-5,2.5,3],[9,-10,1.4,1.2]],'d');
  o(0,0,13,10,'m');
  o(-1,-2,12,8,'l');
  o(-8,2,5,5,'t'); o(8,2,5,5,'t');
  // Broken forehead stripes and cheek bars, using fur shadow rather than ink.
  p([[-6,-8,1.2,.9],[-5,-5,.95,1]],'d');
  p([[0,-8,1.2,.9],[-1,-4,1,1]],'d');
  p([[6,-8,1.2,.9],[5,-5,.95,1]],'d');
  p([[-11,-1,1.1,.8],[-9,0,1,.8]],'m');
  p([[11,-1,1.1,.8],[9,0,1,.8]],'m');
  const eye = (dx:number, width:number) => {
    o(dx,-1.8,width,3.1,'d');
    if (blink) { o(dx,0,width-.5,.65,'k'); return; }
    o(dx,-1.5,width-.65,2.4,'e');
    o(dx-.55,-1.8,1.1,1.7,'g');
    o(dx+.5,-1.4,.65,1.8,'k');
  };
  eye(-6+turn,3); eye(6+turn,turn ? 2.1 : 3);
  o(-4+turn,5.8,7,4.1,'c'); o(4+turn,5.8,7,4.1,'c');
  o(-4+turn,5.5,4.5,2.6,'w'); o(4+turn,5.5,4.5,2.6,'w');
  o(turn,3,1.7,1.1,'n');
  o(turn,5.5,.55,1.4,'d'); o(turn,7,2,.55,'t');
}
function tail(cat: Cat, nodes: Joint[]) {
  cat.path(nodes,'m');
  const a=nodes[1], b=nodes[2], end=nodes[nodes.length-1];
  cat.oval(a[0],a[1],a[2]*.75,1.2,'l');
  cat.oval(b[0],b[1],b[2]*.85,1.15,'d');
  cat.oval(end[0],end[1],end[2]*.85,end[3]*.75,'d');
}
function paw(cat: Cat, nodes: Joint[], far = false) {
  cat.path(nodes,far?'d':'m');
  const [x,y,rx,ry]=nodes[nodes.length-1];
  cat.oval(x,y,rx,ry,far?'t':'c');
  if (!far) cat.oval(x-.5,y-.5,rx*.67,.8,'w');
}
function walking(phase: number, standing: boolean) {
  const cat=new Cat();
  const advance=[0,2,3,1,-1,-3,-2,0], lift=[0,0,0,0,0,2,4,2];
  const foot=(root:number, offset:number, far:boolean) => {
    const i=(phase+offset)%8, dx=standing?0:advance[i], dy=standing?0:lift[i];
    const y=(far?42:44)-dy;
    paw(cat,[[root,34,3.6,4],[root+dx*.4,39,2.4,3],[root+dx,y,2.8,1.5]],far);
  };
  tail(cat,[[47,33,3,3],[54,32,3,2.7],[57,26,2.5,3],[57,20,2.1,2.6],[55,18,1.8,1.7]]);
  foot(28,4,true); foot(48,6,true);
  cat.oval(36,31.5,17,9,'m');
  cat.oval(38,29,14,6,'l');
  cat.oval(34,36.5,13,4,'t'); cat.oval(32,37.5,10,3,'c');
  for (const x of [34,40,46]) cat.path([[x,25,1.5,1],[x-1,29,1.3,1.4],[x,31,.8,.8]],'d');
  cat.oval(46,33,6,6,'m'); cat.oval(45,31,4,4,'l');
  foot(23,0,false); foot(44,2,false);
  cat.oval(23,32,6,7,'t'); cat.oval(21,32,4,6,'c');
  face(cat,18,24,-2);
  return cat.finish();
}
function sitting(human:boolean, phase:number) {
  const cat=new Cat();
  tail(cat,[[37,40,4,3],[46,41,3.5,3],[51,37,3,3],[50,33,2.5,2.5],[47,33,2,2]]);
  cat.oval(30,33,human?17:14,12,'m');
  cat.oval(30,29,11,10,'l');
  cat.oval(30,33,8,10,'t'); cat.oval(30,34,6.5,9,'c'); cat.oval(30,31,4.5,6,'w');
  if(human) {
    paw(cat,[[19,36,6,5],[13,42,4.8,3],[10,43.5,4.2,2.5]]);
    paw(cat,[[41,36,6,5],[47,42,4.8,3],[50,43.5,4.2,2.5]]);
    paw(cat,[[23,28,3.6,4],[24,35,2.7,3],[25,39,3,1.8]]);
    paw(cat,[[37,28,3.6,4],[36,35,2.7,3],[35,39,3,1.8]]);
  } else {
    cat.oval(20,37,7,7,'m'); cat.oval(40,37,7,7,'m');
    cat.oval(19,43,4,2,'t'); cat.oval(41,43,4,2,'t');
    cat.path([[25,31,3.7,4],[25,41,3.3,4]],'d');
    paw(cat,[[24,29,3.5,4],[24,39,2.7,4],[24,43,3.5,2]]);
    cat.path([[35,31,3.7,4],[35,41,3.3,4]],'d');
    paw(cat,[[36,29,3.5,4],[36,39,2.7,4],[36,43,3.5,2]]);
  }
  cat.oval(16,35,1.2,2,'d'); cat.oval(44,35,1.2,2,'d');
  face(cat,30,17,0,phase===2);
  return cat.finish();
}
function loaf(phase:number) {
  const cat=new Cat();
  tail(cat,[[42,40,4,3],[51,40,3,3],[55,37,2.7,2.7],[54,34,2,2],[51,34,1.5,1.5]]);
  cat.oval(34,35,21,10,'m'); cat.oval(37,31,16,6,'l');
  cat.oval(32,41,15,3.5,'t'); cat.oval(27,41,11,3.5,'c');
  for(const x of [35,42,48])cat.path([[x,27,1.5,1],[x-1,30,1.2,1.3],[x,32,.8,.8]],'d');
  cat.oval(19,36,8,8,'c'); cat.oval(21,42,5,2,'w'); cat.oval(30,43,4,1.5,'c');
  face(cat,19,27,0,phase===2);
  return cat.finish();
}
export const FRONT_TIGER_STUDY = {
  standing: [walking(0,true)],
  walk: Array.from({length:8},(_,i)=>walking(i,false)),
  sit: Array.from({length:4},(_,i)=>sitting(false,i)),
  humanSit: Array.from({length:4},(_,i)=>sitting(true,i)),
  loaf: Array.from({length:4},(_,i)=>loaf(i)),
} satisfies Record<FoundationPose, PixelSprite[]>;



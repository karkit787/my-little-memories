import { AVATAR_NATIVE_FRAMES } from './avatarAnimationFrames';
import { deskContactOffset, deskInteraction } from '../deskInteraction';
import { linePixels, polygonSpans, type PixelPoint } from '../pixelArt';
import type { AvatarAnimationFrame } from '../avatarAnimationTypes';

/** Rear-left seated drawing, using the approved rear-view hair and glasses.
 * The back, bent legs, sleeves and individual hand contacts are drawn for the desk. */
export function rearDeskFrame(pose: 'seat' | 'typing' | 'mouse' | 'monitor', phase = 0, rise = 0): AvatarAnimationFrame {
  const anchor = { x: 68, y: 69 + rise };
  const width = 91, height = 96 + rise;
  const rows = Array.from({ length: height }, () => Array<string>(width).fill('.'));
  const head = AVATAR_NATIVE_FRAMES['stand-isometric-rear-right'].sprite;
  const set = (x: number, y: number, color: string) => { if (rows[y] && x >= 0 && x < width) rows[y][x] = color; };
  const polygon = (color: string, coords: number[][], outline = true) => {
    const points = coords.map(([x,y]) => ({ x: x + anchor.x, y: y + anchor.y - (y < 0 ? Math.round(rise * Math.min(1,-y/30)) : 0) }));
    for (const span of polygonSpans(points)) for (let x = span.from; x < span.to; x++) set(x, span.y, color);
    if (outline) points.forEach((p,i) => linePixels(p,points[(i+1)%points.length]).forEach(q => set(q.x,q.y,'k')));
  };
  // Trouser legs follow the seat-to-desk direction, with the feet below the desk.
  polygon('q', [[-9,-8],[-24,-12],[-36,-4],[-35,12],[-29,17],[-23,13],[-24,3],[-4,3]]);
  polygon('p', [[-4,-5],[-20,-8],[-30,1],[-27,17],[-17,20],[-13,16],[-17,4],[8,3]]);
  polygon('f', [[-35,10],[-28,13],[-29,18],[-43,18],[-43,15],[-38,12]]);
  polygon('c', [[-27,16],[-18,17],[-16,22],[-33,23],[-36,20]]);
  // Rounded cream shirt back and shoulder seam, seen predominantly from behind.
  polygon('f', [[-19,-32],[-10,-38],[4,-35],[14,-27],[15,-15],[9,0],[-6,3],[-17,-4],[-20,-17]]);
  polygon('c', [[7,-33],[14,-26],[15,-15],[9,0],[2,1],[6,-15]], false);
  polygon('w', [[-14,-30],[-7,-34],[2,-31],[5,-23],[-12,-21]], false);
  polygon('t', [[-15,-8],[-3,-4],[7,-7],[4,-3],[-5,-1]], false);
  polygon('c', [[-6,-18],[-2,-11],[5,-9],[-4,-10]], false);
  polygon('w', [[-14,-18],[-13,-9],[-9,-5],[-11,-14]], false);
  const left = deskContactOffset(deskInteraction.keyboardLeft);
  const right = deskContactOffset(pose === 'mouse' ? deskInteraction.mouse : deskInteraction.keyboardRight);
  function limb(a: PixelPoint, b: PixelPoint, startWidth: number, endWidth: number, color: string) {
    const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy)||1;
    const nx=-dy/length, ny=dx/length;
    polygon(color, [[a.x+nx*startWidth,a.y+ny*startWidth],[b.x+nx*endWidth,b.y+ny*endWidth],[b.x-nx*endWidth,b.y-ny*endWidth],[a.x-nx*startWidth,a.y-ny*startWidth]]);
  }
  function arm(shoulder: PixelPoint, elbow: PixelPoint, target: PixelPoint, near: boolean) {
    const {x,y}=target;
    limb(shoulder,elbow,5,4,near?'c':'f');
    limb(elbow,{x:x+2,y},3.5,2.5,'l');
    polygon('n',[[x-4,y-2],[x+1,y-3],[x+4,y],[x+2,y+3],[x-4,y+2]]);
    polygon('l',[[x-3,y],[x+2,y],[x+2,y+2],[x-3,y+2]],false);
  }
  arm({x:-18,y:-29},{x:-23,y:-23},{...left,y:left.y+(pose==='typing'?phase:0)},false);
  arm({x:7,y:-28},{x:-6,y:-20},{...right,y:right.y+(pose==='typing'?1-phase:phase)},true);
  // Copy the directional hair/ear artwork from the approved rear standing head.
  // This is the same head viewed from the opposite rear quarter, with the seated body authored above.
  const headX = anchor.x - 29, headY = anchor.y - 68 - rise + (pose === 'monitor' ? -1 : 0);
  for (let y = 0; y < 39; y++) for (let x = 0; x < head.width; x++) {
    const color = head.rows[y][head.width-1-x];
    if (head.palette[color]) set(headX+x,headY+y,color);
  }
  return { sprite: {width,height,rows:rows.map(row=>row.join('')),palette:head.palette}, anchor, support:'chairSeat' };
}

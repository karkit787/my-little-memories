import { PALETTE as P } from '../palette';
import type { PixelSprite } from '../types';
import type { TigerPose } from './tiger';

const palette = {
  '.': null, k: '#3e3431', d: P.tigerFurDark, m: P.tigerFurMid,
  l: P.tigerFurLight, t: P.tigerTaupe, c: P.tigerCream,
  w: P.tigerCreamBright, e: P.tigerEye, g: P.tigerEyeLight, n: P.tigerNose,
  s: '#c6b9a6', h: '#b8a38f',
};

// The head is drawn as a three-quarter view, with broad cheek ruffs and
// offset eyes, then placed on the independently authored body silhouettes.
const head = [
  '.....kk........kk....',
  '....kddk......kddk...',
  '....kdldk....kdntk...',
  '...kdlnlkmmmmklntk...',
  '..kdllldmmlllltttdk..',
  '.kdlltdllmlltdllltdk.',
  '.kdltldltdlttdllttdk.',
  'kdmllltttdtttttttttdk',
  'kdmltttdttldttdtlttdk',
  'kdlltdkkgkttkegktttdk',
  'kdltteeggdttdeegtttdk',
  'kdltttddtttttddttttdk',
  '.kltcttcccccccctttck.',
  '.kctccccwcnwccccccwk.',
  '..kccwwwccdccwwccwk..',
  '...kccwwwwdwwwwcck...',
  '....kkccccwcccckk....',
  '......kkkkkkkkk......',
];
const rearHead = [
  '.....kk........kk....',
  '....kddk......kddk...',
  '....kdldk....kddlk...',
  '...kdlllkmmmmklldk...',
  '..kdllldmmlllltdtdk..',
  '.kdlltdllmlltdllltdk.',
  '.kdltldltdlttdllttdk.',
  'kdmllltttdtttttttttdk',
  'kdmltdtttdttttdttttdk',
  'kdlltdtlltdlltdllttdk',
  'kdltddtlltdlltdllttdk',
  'kdlttddlltdlltdttttdk',
  '.kltlltdtdlltdtttttk.',
  '.kdtlllddmllddttttdk.',
  '..kdllmmmmmmmmllldk..',
  '...kddmmmmmmmdddkk...',
  '....kkddddddddkkk....',
  '......kkkkkkkkk......',
];
const walkingBody = [
  '.....kkkkkkkkkkkkk...............',
  '...kkdllllllllllldkk.............',
  '..kddllttlltdllttlmddk...........',
  '.kdmmlltdlltdlltdlmmmddk.........',
  'kdmmmlltdlltdlltdlmmmmtddk.......',
  'kdmmmmdllmmddmmddmmmmtttdk.......',
  'kdmmmmmdmmmmmmmmmmmltttcdk.......',
  'kdmmmmmmmmmmmmmmmtttccccdk.......',
  '.kdmmmmmmmmmmmmttttcccccck.......',
  '.kddmmmmmmmmttttcccccwwcck.......',
  '..kdddmmmtttcccccccwwwcck........',
  '...kkddmmcccwccccccwcckk.........',
  '.....kkkkkkkkkkkkkkkk............',
];
const sittingBody = [
  '...........kkkkkkkkk.........',
  '.........kkdllllllldkk.......',
  '........kdmmllttttlmddk......',
  '.......kdmmmltttttllmddk.....',
  '......kdmmmtltccctllmddk.....',
  '.....kdmmmtdtccwccctmmddk....',
  '....kdmmmdttccwwwccttmmddk...',
  '...kdmmmmdtccwwwwccctmmddk...',
  '..kdmmmmdttccwwwwwccttmmddk..',
  '.kdmmmmmdtttcwwwwcccttmmddk..',
  '.kdmmmmmdtttccccccccttmmddk..',
  'kdmmmmmmmdtttccccccctmmdddk..',
  'kdmmmmmmmmttttttttttmmddddk..',
  '.kddmmmmmmmmmmmmmmmmmddddk...',
  '..kkdddmmmmmmmmmmmmdddkk.....',
  '....kkkkkkkkkkkkkkkkkk.......',
];
const loafBody = [
  '.......kkkkkkkkkkkkkkkk..........',
  '....kkkdlllllllllllllldkk........',
  '..kkdmmmlltdlltdlltdllmmddk......',
  '.kdmmmmmlltdlltdlltdlmmmmddk.....',
  'kdmmmmmmmdllmmddmmddmmmmmtddk....',
  'kdmmmmmmmmmmmmmmmmmmmmmmtttddk...',
  'kdmmmmmmmmmmmmmmmmmmmmttttccdk...',
  'kdmmmmmmmmmmmmmmmmmmtttcccccck...',
  '.kdmmmmmmmmmmmmmmtttccccwwwcck...',
  '.kddmmmmmmmmmmmtttccccwwwwcck....',
  '..kkdddmmmmmmmmccccccccccckk.....',
  '....kkkkkkkkkkkkkkkkkkkkkk.......',
];
const bellyBody = [
  '........kkkkkkkkkkkkkk........',
  '.....kkkdlllllllllllldkk......',
  '...kkdllllttcccccttlllddkk....',
  '..kdmmllttccccwcccctllmmddk...',
  '.kdmmllttccwwwwwcccctllmmddk..',
  'kdmmllttccwwwwwwwcccctllmmmddk',
  'kdmmllttccwwwwwwwcccctllmmmddk',
  'kdmmmllttccwwwwwcccctllmmmdddk',
  '.kdmmmllttcccccccccctllmmdddk.',
  '..kdmmmlltttccccctttllmmdddk..',
  '...kkdmmmmllllllllmmmmdddkk...',
  '.....kkkkkkkkkkkkkkkkkkkk.....',
];
const paw = ['.kkkk.','kdttdk','kccwck','kccwck','.kkkk.'];
const tail = [
  '...kkkk.......',
  '..kdlllk......',
  '.kdlltdlk.....',
  'kdlltdllk.....',
  'kdlltdllk.....',
  'kdllldllk.....',
  '.kdmmddlk.....',
  '.kdmmdmmk.....',
  '..kdmmddk.....',
  '...kdmmddk....',
  '....kdmmddkk..',
  '.....kddmmddkk',
  '......kkkkkkkk',
];

const WIDTH = 54, HEIGHT = 44;
function makeSprite(pose: TigerPose, phase: number, rear = false): PixelSprite {
  const grid = Array.from({ length: HEIGHT }, () => Array<string>(WIDTH).fill('.'));
  function stamp(rows: string[], x: number, y: number) {
    rows.forEach((row, dy) => [...row].forEach((pixel, dx) => {
      if (pixel !== '.' && grid[y + dy]?.[x + dx] !== undefined) grid[y + dy][x + dx] = pixel;
    }));
  }
  const sleeping = pose === 'sleep', sitting = ['sit','humanSit','groom','tailFlick'].includes(pose);
  const low = ['loaf','sleep','crouch','land','stretch'].includes(pose);
  const jump = pose === 'jumpUp' || pose === 'jumpDown';
  const blink = sleeping || ((pose === 'sit' || pose === 'humanSit' || pose === 'loaf') && phase === 2);
  const face = (rear ? rearHead : head).map((row, i) => blink && (i === 9 || i === 10) ? row.replace(/[eg]/g, 'd') : row);
  if (pose === 'bellyUp') {
    stamp(tail,5,28); stamp(bellyBody,10,27);
    stamp(paw,12,23+phase); stamp(paw,20,24); stamp(paw,32,24); stamp(paw,39,25+phase);
    stamp(face,31,22);
  } else if (sitting) {
    const upright=pose==='humanSit';
    stamp(tail,3+(pose==='tailFlick'?phase:0),29);
    stamp(sittingBody,8, upright?23:25);
    stamp(paw,12,39);stamp(paw,31,39);
    stamp(face,19,upright?10:13);
    if (upright || pose==='groom') {
      stamp(paw,23, upright?31:27+phase*2);
      stamp(paw,30, upright?32:32-phase);
    }
  } else if (low) {
    stamp(tail,3,30);
    stamp(loafBody,8,30-(sleeping?phase:0));
    stamp(face,29,sleeping?26:24);
    if(pose==='stretch') {stamp(paw,40,39);stamp(paw,46,38);}
    else if(pose==='land') {stamp(paw,14,39);stamp(paw,36,39);}
  } else {
    stamp(tail,2,16+phase);
    // Far legs first; near paws remain anchored at the visible ground line.
    stamp(paw,15+(phase?2:0),34);stamp(paw,28-(phase?2:0),34);
    stamp(walkingBody,jump?7:8,23);
    stamp(['kddk','kmdk','kmdk','kctk','kcck'],12+(phase?3:0),33);
    stamp(paw,11+(phase?3:0),37-(jump?1:0));
    stamp(['kddk','kmdk','kctk','kcck'],29-(phase?3:0),33);
    stamp(paw,28-(phase?3:0),37-(jump?1:0));
    stamp(face,26,jump?(pose==='jumpUp'?13:19):17);
  }
  return { width: WIDTH, height: HEIGHT, rows: grid.map(row=>row.join('')), palette };
}

const poses: TigerPose[] = ['sleep','sit','humanSit','loaf','bellyUp','walk','stretch','groom','tailFlick','crouch','jumpUp','jumpDown','land'];
export const ISO_TIGER_SPRITES = Object.fromEntries(poses.map(pose => [pose, {
  frames: ["sit","humanSit","loaf"].includes(pose) ? [makeSprite(pose,0),makeSprite(pose,0),makeSprite(pose,0),makeSprite(pose,2)] : [makeSprite(pose,0),makeSprite(pose,1)],
  frameDurationMs: pose==='walk'?140:pose==='groom'?280:850,
}])) as Record<TigerPose,{frames:PixelSprite[];frameDurationMs:number}>;

export const ISO_TIGER_REAR = Object.fromEntries(
  (['walk','jumpUp','jumpDown'] as TigerPose[]).map(pose=>[pose,{
    frames:[makeSprite(pose,0,true),makeSprite(pose,1,true)],
    frameDurationMs:pose==='walk'?140:850,
  }]),
) as Partial<Record<TigerPose,{frames:PixelSprite[];frameDurationMs:number}>>;

export const ISO_PLANT: PixelSprite = {
  width: 19, height: 22,
  palette: {'.':null,k:'#3b4c35',g:'#526e48',l:'#81a06b',h:'#adc392',s:'#657c49',p:P.albumPink,d:P.albumPinkDark,c:P.albumPinkLight},
  rows:[
    '........kl.........','.......klgk........','....k..klgk........',
    '...klgkklgk..k.....','...klggklgk.kgk....','....kggklgkkglk....',
    '..k..kgkskgllk.....','.klgkkgksgggk......','.klgggkssgk..k.....',
    '..kgggsksk.klgk....','...kkkksgkkgglk....','......ksgsggkk.....',
    '......ksgkkk.......','....kkkkkkkkkk.....','...kcccccccccck....',
    '...kppppppppddk....','....kppppppddk.....','....kppppppddk.....',
    '.....kppppddk......','.....kpppdddk......','......kkkkkk.......',
    '...................',
  ],
};




import { ISO_TIGER_FOUNDATION } from './isometricTiger';
import type { PixelSprite } from '../types';

export type IdentityPose = 'standing' | 'sit' | 'humanSit';

// The original artists' grid and colours are retained. Each cell is 3/4
// of a front room unit, with a support point shared by all six studies.
export const IDENTITY_SCALE = 0.75;
export const IDENTITY_ANCHOR = { x: 21, y: 32 };
export const approved = (pose: IdentityPose) => ISO_TIGER_FOUNDATION[pose].frames[0];
const palette = approved('standing').palette;
export const grid = () => Array.from({length:34},()=>Array<string>(42).fill('.'));
type Grid = ReturnType<typeof grid>;

export function paste(target: Grid, rows: readonly string[], x: number, y: number) {
  rows.forEach((row,j)=>[...row].forEach((pixel,i)=>{
    if (pixel !== '.' && target[y+j] && x+i>=0 && x+i<42) target[y+j][x+i]=pixel;
  }));
}
export function finish(target: Grid): PixelSprite {
  return {width:42,height:34,rows:target.map(row=>row.join('')),palette};
}
export function sourceRows(pose: IdentityPose, left: number, top: number, width: number, height: number) {
  return approved(pose).rows.slice(top,top+height).map(row=>row.slice(left,left+width));
}
export function edit(target: Grid, x: number, y: number, row: string) {
  [...row].forEach((pixel,i)=>target[y][x+i]=pixel);
}

// The face is cut directly from the approved human-sitting frame. The lower
// two cheek rows remove adjoining shoulder pixels; all eye, nose, ear and
// muzzle pixels above them are copied verbatim.
export const FRONT_TIGER_FACE = [
  ...sourceRows('humanSit',11,2,20,13),
  '..kttcccccccccttk...',
  '...kkttcccccttkk....',
];

// Option B uses the same 20-cell face, source-colour clusters and one-cell
// charcoal contours. These orthographic body grids are edited at native
// resolution, keeping the broad shoulder, tucked belly and compact paws.
function optionBStanding() {
  const target=grid();
  paste(target,[
    '...kk...................',
    '..kmdk..................',
    '.kmmmdk.................',
    '.kdddk..................',
    '.kmmmk.........kkkkkkkk.',
    '.kmmmk......kkllllllllkk',
    '.kmmmk....kklltdlltdllllk',
    '.kmddmk..kmmmtdlltdllmmm',
    '..kmmmmkkmmmmldmmmddmmmm',
    '...kmmmmmmmmmmmmmmmmmmmm',
    '....kmmmllllmmmmmmmmmmmm',
    '.....kmmllllmmmmmmmtttcc',
    '.....kmmllllmmmmtttccwwc',
    '.....kdmmmmmmmttcccccccc',
    '......kmmmmmmttccccccccc',
    '.......kmmmmmtttccccccck',
    '.......kmmmmmdddkkkccmmk',
    '........kmcmdddk...kmcmk',
    '........kcccdddk...kccck',
    '........kcwwkkck...kcwwk',
    '........kccck.k....kccck',
    '.........kkk.kk.....kkk.',
  ],2,10);
  // Face at the shoulder, so the full cream cheeks project in front of
  // the chest. The same source face is used for the two upright poses.
  paste(target,FRONT_TIGER_FACE,19,9);
  // Blend the copied cheek into the torso at the shared shoulder.
  for(let y=14;y<=22;y++){
    const x=y===14?21:20;
    if(target[y][x]==='k')target[y][x]=y<19?'m':'t';
  }
  edit(target,22,23,'ttcccccttmmk');
  edit(target,24,24,'ccmmmmmmdk');
  edit(target,24,25,'cmmmmmmmdk');
  edit(target,24,26,'mmmmmdddk.');
  // Complete lower shoulder and short foreleg beneath the pasted cheek.
  paste(target,[
    'kmmmdk',
    'kmmmdk',
    'kcmmdk',
    'kcccdk',
    'kcwwkk',
    'kccck.',
    '.kkk..',
  ],27,25);
  edit(target,25,25,'mmmmmmmdk');
  edit(target,25,26,'mmmmmmddk');
  edit(target,25,27,'mmtmcmmdk');
  edit(target,25,28,'ddkcccdk.');
  edit(target,25,29,'k.kcwwkk.');
  edit(target,10,29,'kcwwkdmk');
  edit(target,10,30,'kccckdk.');
  edit(target,11,31,'kkk.kk.');
  return finish(target);
}
function optionBSit() {
  const target=grid();
  // Source tail is reused at the near hip, with the seated rump largely
  // hidden behind the chest rather than projected sideways.
  paste(target,sourceRows('sit',1,18,9,11),5,18);
  paste(target,[
    '......kkkkkkkkkk......',
    '....kkllllllllllkk....',
    '...kmmmlttttttlllmk...',
    '..kmmmmtccwccttmmmk...',
    '.kmmmmdtccwwwcctmmmk..',
    '.kmmmmdtccwwwcctmmmk..',
    'kmmmllmtccwwwcctmmmk..',
    'kmmllllmmccccctmllmmk.',
    'kmmmmllmmccccctmlllmk.',
    'kmmmmmmmtccccctmlllmk.',
    '.kmmmmmmmtccctmccccmk.',
    '.kmcccmmdttttdmccccmk.',
    '..kccccmmkkkkkmcccck..',
    '..kccwwck.....kcwwck..',
    '..kccccck.....kcccck..',
    '...kkkkk.......kkkk...',
  ],11,16);
  paste(target,FRONT_TIGER_FACE,12,5);
  edit(target,15,19,'ttccccccccctt');
  edit(target,14,20,'mmtccwwwcctm');
  edit(target,26,22,'cctmmk');
  edit(target,25,27,'tmcccmk');
  return finish(target);
}
function optionBHuman() {
  const target=grid();
  paste(target,sourceRows('humanSit',1,18,10,11),3,18);
  paste(target,[
    '......kkkkkkkkkkkk......',
    '....kkllllllllllllkk....',
    '...kmmllttttttttllmmk...',
    '..kmmmlltcwwccttlmmmk...',
    '..kmmmmmtcwwwcctmmmmmk..',
    '.kmmmmmmccwwwcctmmmmmk..',
    '.kmmllmcccwwwwcmmcmmmk..',
    'kmmllllcccccccctccclmmk.',
    'kmmllllccwwccccwwcclmmk.',
    'kmmllllttttttccclllllmk.',
    'kmmmmllmmmmmmmmtttmllmmk',
    'kmmmccmmmmmmmmmmmmmmccmk',
    'kmmccccmmmkkkkkkkkmmcccmk',
    '.kmccccmmkk......kkmcccck',
    '.kccwwckk..........kcwwck',
    '.kccccck...........kcccck',
    '..kkkkk.............kkkk.',
  ],8,15);
  paste(target,FRONT_TIGER_FACE,11,2);
  edit(target,13,16,'mllttcccccttlmmk');
  edit(target,13,17,'mmllmmcwwmllmmmk');
  return finish(target);
}

export const APPROVED_FRONT_TIGER = { standing:optionBStanding(), sit:optionBSit(), humanSit:optionBHuman() } satisfies Record<IdentityPose,PixelSprite>;

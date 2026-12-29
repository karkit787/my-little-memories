import { APPROVED_FRONT_TIGER, approved, grid, paste, finish, edit, type IdentityPose } from './frontTigerDesign';
import type { PixelSprite } from '../types';
export { IDENTITY_SCALE, IDENTITY_ANCHOR, type IdentityPose } from './frontTigerDesign';
export const IDENTITY_POSES: IdentityPose[] = ['standing', 'sit', 'humanSit'];

function optionAStanding() {
  const target=grid();
  const source=approved('standing').rows;
  // Preserve the side torso, cream underside and exterior ink. Shorten the
  // projected body by two columns, and take the raised tail down a few cells
  // so its elevation reads against the horizontal floor instead of the iso view.
  source.forEach((row,y)=>{
    const trunk=row.slice(0,18)+row.slice(20);
    edit(target,1,y,trunk);
  });
  for(let y=4;y<14;y++)edit(target,0,y,'.'.repeat(11));
  for(let y=4;y<14;y++){
    const tail=source[y].slice(0,10);
    paste(target,[tail],1,y+3);
  }
  edit(target,4,14,'mmmlmmmm');
  edit(target,4,15,'mmmllmmm');
  edit(target,3,16,'mdddmllll');
  // Rebuild the far paws behind the existing near paws on the flatter floor.
  edit(target,12,27,'mcmdddk');
  edit(target,12,28,'cccdddk');
  edit(target,12,29,'cwwkdck');
  edit(target,12,30,'ccckkck');
  edit(target,12,31,'kkk.kk.');
  edit(target,26,29,'cwwkdck');
  edit(target,26,30,'ccckkck');
  edit(target,26,31,'kkk.kk.');
  return finish(target);
}

function optionASit() {
  const target=grid();
  // Remove the foreshortened gap between tail and haunch and three cells
  // from the wide near-side rump. The face and cream bib remain intact.
  approved('sit').rows.forEach((row,y)=>edit(target,3,y,row.slice(0,8)+row.slice(11,14)+row.slice(16)));
  edit(target,11,28,'kccc');
  edit(target,10,29,'kccwwck');
  edit(target,10,30,'kccccck');
  edit(target,10,31,'.kkkkk.');
  // The far foot is visible next to the front foot from the lower camera.
  edit(target,21,29,'kkccwwmk');
  edit(target,21,30,'.kcccck.');
  edit(target,21,31,'..kkkk..');
  return finish(target);
}

function optionAHuman() {
  const target=grid();
  const source=approved('humanSit').rows;
  source.forEach((row,y)=>edit(target,0,y,row));
  // The original pose is nearly frontal already. Bring the tail around the
  // near hip and set the right forepaw a pixel lower on the belly.
  edit(target,1,18,'.....kkk..k');
  edit(target,1,19,'..kkmmmk..k');
  edit(target,1,20,'.kmmdddk..k');
  edit(target,1,21,'kmmmmmdmkk');
  edit(target,23,22,'mccmlll');
  edit(target,23,23,'ccwwcll');
  edit(target,23,24,'ctcccll');
  return finish(target);
}

export const FRONT_IDENTITY_STUDIES = {
  A: { standing:optionAStanding(), sit:optionASit(), humanSit:optionAHuman() },
  B: APPROVED_FRONT_TIGER,
} satisfies Record<'A'|'B',Record<IdentityPose,PixelSprite>>;

import { PALETTE as P } from '../palette';
import type { PixelSprite } from '../types';
export { ISO_TIGER_SPRITES, ISO_TIGER_REAR } from './isometricTiger';

export const ISO_PLANT:PixelSprite={
  width:12,height:14,
  palette:{'.':null,k:P.ink,g:P.albumSageDark,l:P.albumSage,h:P.albumSageLight,p:P.albumPink,d:P.albumPinkDark,c:P.albumPinkLight},
  rows:[
    '.....kk.....','..k..klk....','.klgkklk..k.','.klggklgkklk',
    '..kggklggllk','...klglgggk.','....kgggkk..','...kkkkkkk..',
    '..kccccccck.','..kpppppddk.','...kpppddk..','...kpppddk..',
    '....kkkkk...','............',
  ],
};

import { PALETTE as P } from '../palette';
import type { PixelSprite } from '../types';
import { MECH_KEYBOARD, WHITE_MOUSE, CLOSED_LAPTOP, DESKTOP_PC } from './bedroom';

/** Perspective-specific top-face artwork. Dimensions and colours come from the
 * original accessories, while their raster footprints describe the real tops.
 */
const palette={'.':null,k:P.ink,d:P.metalDeep,m:P.metalDark,g:P.greyMid,l:P.greyLight,s:P.wallShadow,c:P.wallBase,w:P.wallBright,t:P.tealLight,T:P.tealDark,q:P.rgbCyan,Q:P.rgbCyanSoft};
export const ISO_KEYBOARD_TOP:PixelSprite=(()=>{
  const width=MECH_KEYBOARD.width,height=10;
  const rows=Array.from({length:height},()=>Array<string>(width).fill('T'));
  for(let x=0;x<width;x++){rows[0][x]='k';rows[height-1][x]='k';}
  for(let y=0;y<height;y++){rows[y][0]='k';rows[y][width-1]='k';}
  for(let row=0;row<4;row++){
    const y=1+row*2;
    for(let col=0;col<12;col++){
      if(row===3&&col>2&&col<9)continue;
      const x=1+Math.round(col*2.65),color=col===0||col===11?'t':(row+col)%4===0?'w':'c';
      rows[y][x]=color;rows[y][x+1]=color;
      rows[y+1][x]=color==='t'?'T':'s';rows[y+1][x+1]=color==='t'?'T':'s';
    }
  }
  for(let x=9;x<25;x++){rows[7][x]='w';rows[8][x]='s';}
  return {width,height,rows:rows.map(row=>row.join('')),palette};
})();
export const ISO_MOUSE_TOP:PixelSprite={
  width:WHITE_MOUSE.width,height:9,palette,
  rows:['..kkkk..','.kwwwwk.','kwwdkwwk','kwwdkwwk','kwwwwwwk','kcccccck','kcccccck','.kssssk.','..kkkk..'],
};
export const ISO_LAPTOP_TOP:PixelSprite=(()=>{
  const width=CLOSED_LAPTOP.width,height=15;
  const rows=Array.from({length:height},()=>Array<string>(width).fill('l'));
  for(let x=0;x<width;x++){rows[0][x]='k';rows[1][x]='g';rows[height-1][x]='k';}
  for(let y=0;y<height;y++){rows[y][0]='k';rows[y][width-1]='k';}
  rows[0][0]=rows[0][width-1]=rows[height-1][0]=rows[height-1][width-1]='.';
  rows[6][10]='w';rows[6][11]='w';rows[7][10]='w';rows[7][11]='w';
  return {width,height,rows:rows.map(row=>row.join('')),palette};
})();
export function isoPcFace(rgb:string):PixelSprite {
  const width=DESKTOP_PC.width,height=DESKTOP_PC.height-2;
  const rows=Array.from({length:height},()=>Array<string>(width).fill('d'));
  for(let x=0;x<width;x++){rows[0][x]='k';rows[height-1][x]='k';}
  for(let y=0;y<height;y++){rows[y][0]='k';rows[y][width-1]='k';rows[y][1]='m';}
  for(let x=3;x<width-3;x++)rows[3][x]='m';
  for(let x=3;x<9;x++){rows[5][x]='q';rows[6][x]='Q';}
  rows[2][width-5]='q';rows[2][width-4]='q';
  for(let y=9;y<=14;y+=2)for(let x=4;x<width-4;x++)rows[y][x]='m';
  for(let x=4;x<14;x+=3){rows[17][x]='q';rows[18][x]='Q';}
  for(let x=3;x<width-3;x++)rows[height-4][x]='m';
  return {width,height,rows:rows.map(row=>row.join('')),palette:{...palette,q:rgb,Q:P.rgbCyanSoft}};
}

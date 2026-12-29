import { avatarScale, rasterAvatar, FRONT_AVATAR_REDUCTION } from './avatarScale';
import { AVATAR_DIRECTIONS, type AvatarAction, type AvatarDirection } from './avatarAnimations';
import type { AvatarAnimationFrame } from './avatarAnimationTypes';
import { registerFrontLapArtwork, type AvatarArtworkPlacement, type AvatarChairOffset } from './avatarArtwork';
import { computeRoomGeometry } from './geometry';
import { chairSurface, surfacePoint, type Perspective } from './world';
import { deskInteraction } from './deskInteraction';
import { rasterFrontTiger, FRONT_TIGER_SCALE, FRONT_TIGER_ANCHOR } from './tigerScale';
import { TIGER_SPRITES } from './sprites/tiger';
import { ISO_TIGER_SPRITES } from './sprites/isometricTiger';
import type { PixelSprite } from './types';

const geo = computeRoomGeometry();

/** The isometric camera observes the same logical heading at a quarter-diagonal offset. */
export function cameraDirection(direction:AvatarDirection,perspective:Perspective):AvatarDirection {
  return perspective==='front'?direction:AVATAR_DIRECTIONS[(AVATAR_DIRECTIONS.indexOf(direction)+1)%AVATAR_DIRECTIONS.length];
}

const mirroredFrames=new WeakMap<AvatarAnimationFrame,AvatarAnimationFrame>();
function reflect(frame:AvatarAnimationFrame):AvatarAnimationFrame {
  const cached=mirroredFrames.get(frame);if(cached)return cached;
  const result={...frame,anchor:{x:frame.sprite.width-1-frame.anchor.x,y:frame.anchor.y},sprite:{...frame.sprite,rows:frame.sprite.rows.map(row=>[...row].reverse().join(''))}};
  mirroredFrames.set(frame,result);return result;
}

const lapSprites=new WeakMap<PixelSprite,Map<string,PixelSprite>>();
/** Compose the existing Tiger loaf on the supported lap. Skin pixels
 * in the hand area remain foreground, so the arms cradle Tiger's silhouette. */
function withLapTiger(frame:AvatarAnimationFrame,perspective:Perspective,elapsedMs:number):AvatarAnimationFrame {
  const animation=perspective==='front'?TIGER_SPRITES.loaf:ISO_TIGER_SPRITES.loaf;
  const index=Math.floor(elapsedMs/animation.frameDurationMs)%animation.frames.length;
  const key=`${perspective}:${index}`;
  let cache=lapSprites.get(frame.sprite);
  if(!cache){cache=new Map();lapSprites.set(frame.sprite,cache);}
  let sprite=cache.get(key);
  if(!sprite){
    const nativeTiger=animation.frames[index];
    const tiger=perspective==='front'?rasterFrontTiger(nativeTiger):nativeTiger;
    const rows=frame.sprite.rows.map(row=>[...row]);
    const palette={...frame.sprite.palette};
    const remap=new Map<string,string>();
    for(const [key,color] of Object.entries(tiger.palette))if(color){const symbol=key.toUpperCase();remap.set(key,symbol);palette[symbol]=color;}
    const supportY=frame.sprite.height-(perspective==='front'?17:8);
    const supportX=frame.anchor.x+(perspective==='isometric'?1:0);
    const originX=supportX-(perspective==='front'?Math.round(FRONT_TIGER_ANCHOR.x*FRONT_TIGER_SCALE):21),originY=supportY-(perspective==='front'?Math.round(FRONT_TIGER_ANCHOR.y*FRONT_TIGER_SCALE):32);
    const hands=new Set(['l','m','n','s','b']);
    tiger.rows.forEach((row,y)=>[...row].forEach((key,x)=>{
      const mapped=remap.get(key),dy=originY+y,dx=originX+x;
      if(!mapped||dy<0||dy>=rows.length||dx<0||dx>=frame.sprite.width)return;
      if(dy>frame.sprite.height*(perspective==='front'?.78:.69)&&hands.has(rows[dy][dx]))return;
      rows[dy][dx]=mapped;
    }));
    sprite={...frame.sprite,rows:rows.map(row=>row.join('')),palette};cache.set(key,sprite);
    if(perspective==='front')registerFrontLapArtwork(sprite,{avatar:frame.sprite,tiger:nativeTiger,support:{x:supportX,y:supportY}});
  }
  return {...frame,sprite};
}


/** Project the same desk seat for every working action. */
export function deskChairOffset(_action:AvatarAction,reduction:number):AvatarChairOffset {
  const {seat,originalSeat}=deskInteraction;
  const frontTarget=geo.desk.keyboard.x+geo.desk.keyboard.width/2;
  return {frontX:Math.round(frontTarget-4*avatarScale('front',reduction)-geo.chair.centerX),roomX:seat.x-originalSeat.x,roomDepth:seat.depth-originalSeat.depth};
}
export function prepareAvatarFrame(frame:AvatarAnimationFrame,action:AvatarAction,perspective:Perspective,elapsedMs:number,reduction=FRONT_AVATAR_REDUCTION):AvatarAnimationFrame {
  const pet=['crouchTiger','reachTiger','petTiger','playTiger'].includes(action);
  const raster=rasterAvatar(pet&&perspective==='isometric'?reflect(frame):frame,perspective,reduction);
  return action==='lapTiger'?withLapTiger(raster,perspective,elapsedMs):raster;
}
export function chairPlacement(frame:AvatarAnimationFrame,action:AvatarAction,perspective:Perspective,reduction=FRONT_AVATAR_REDUCTION):AvatarArtworkPlacement {
  const offset=deskChairOffset(action,reduction);
  const original=surfacePoint(chairSurface,chairSurface.width/2,chairSurface.length/2);
  return {...rasterAvatar(frame,perspective,reduction),alreadyRasterized:true,chairOffset:offset,frontPosition:{x:geo.chair.centerX+offset.frontX,depth:geo.chair.seatDepth,elevation:geo.chair.seatElevation-Math.round(25*(1-avatarScale('front',reduction)))},roomPosition:{...original,x:original.x+offset.roomX,depth:original.depth+offset.roomDepth}};
}

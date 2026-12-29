import { avatarScale, rasterAvatar, FRONT_AVATAR_REDUCTION } from '@/engine/avatarScale';
import { AVATAR_DIRECTIONS, type AvatarAction, type AvatarDirection } from '@/engine/avatarAnimations';
import type { AvatarAnimationFrame } from '@/engine/avatarAnimationTypes';
import type { AvatarArtworkPlacement, AvatarChairOffset } from '@/engine/avatarArtwork';
import { computeRoomGeometry } from '@/engine/geometry';
import { chairSurface, deskAttachments, ISO_SCALE, projectIso, roomPoint, surfacePoint, type Perspective } from '@/engine/world';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { TIGER_SPRITES } from '@/engine/sprites/tiger';
import { ISO_TIGER_SPRITES } from '@/engine/sprites/isometricTiger';
import type { PixelSprite } from '@/engine/types';

const geo = computeRoomGeometry();
const tigerInitial = createInitialTigerState(geo);
const petActions = new Set<AvatarAction>(['crouchTiger','reachTiger','petTiger','playTiger']);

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
/** Compose the existing, unscaled Tiger loaf on the supported lap. Skin pixels
 * in the hand area remain foreground, so the arms cradle Tiger's silhouette. */
function withLapTiger(frame:AvatarAnimationFrame,perspective:Perspective,elapsedMs:number):AvatarAnimationFrame {
  const animation=perspective==='front'?TIGER_SPRITES.loaf:ISO_TIGER_SPRITES.loaf;
  const index=Math.floor(elapsedMs/animation.frameDurationMs)%animation.frames.length;
  const key=`${perspective}:${index}`;
  let cache=lapSprites.get(frame.sprite);
  if(!cache){cache=new Map();lapSprites.set(frame.sprite,cache);}
  let sprite=cache.get(key);
  if(!sprite){
    const tiger=animation.frames[index];
    const rows=frame.sprite.rows.map(row=>[...row]);
    const palette={...frame.sprite.palette};
    const remap=new Map<string,string>();
    for(const [key,color] of Object.entries(tiger.palette))if(color){const symbol=key.toUpperCase();remap.set(key,symbol);palette[symbol]=color;}
    const supportY=frame.sprite.height-(perspective==='front'?17:8);
    const supportX=frame.anchor.x+(perspective==='isometric'?1:0);
    const originX=supportX-(perspective==='front'?12:21),originY=supportY-(perspective==='front'?17:32);
    const hands=new Set(['l','m','n','s','b']);
    tiger.rows.forEach((row,y)=>[...row].forEach((key,x)=>{
      const mapped=remap.get(key),dy=originY+y,dx=originX+x;
      if(!mapped||dy<0||dy>=rows.length||dx<0||dx>=frame.sprite.width)return;
      if(dy>frame.sprite.height*(perspective==='front'?.78:.69)&&hands.has(rows[dy][dx]))return;
      rows[dy][dx]=mapped;
    }));
    sprite={...frame.sprite,rows:rows.map(row=>row.join('')),palette};cache.set(key,sprite);
  }
  return {...frame,sprite};
}


/** Native hand offsets measured from the seated typing and mouse drawings.
 * Invert the existing isometric projection to position the original chair so
 * those grips reach the desktop's actual attachment surface. */
function deskChairOffset(action:AvatarAction,reduction:number):AvatarChairOffset {
  const mouse=action==='mouse';
  const attachment=mouse?deskAttachments.mouse:deskAttachments.keyboard;
  const target=surfacePoint(attachment.surface,attachment.u+attachment.width/2,attachment.v+attachment.length/2,attachment.height);
  const screen=projectIso(target.x,target.depth,target.elevation);
  const hand=mouse?{x:-38,y:-22}:{x:-19,y:-23};
  const seatScreen={x:screen.x-hand.x,y:screen.y-hand.y};
  const difference=(seatScreen.x-255)/ISO_SCALE;
  const sum=(seatScreen.y-141+chairSurface.origin.elevation*ISO_SCALE)/(ISO_SCALE/2);
  const original=surfacePoint(chairSurface,chairSurface.width/2,chairSurface.length/2);
  const frontGrip=mouse?29:4;
  const frontTarget=mouse?geo.desk.mouse.x+geo.desk.mouse.width/2:geo.desk.keyboard.x+geo.desk.keyboard.width/2;
  return {frontX:Math.round(frontTarget-frontGrip*avatarScale('front',reduction)-geo.chair.centerX),roomX:Math.round((sum+difference)/2-original.x),roomDepth:Math.round((sum-difference)/2-original.depth)};
}

export function animationPlacement(frame:AvatarAnimationFrame,action:AvatarAction,perspective:Perspective,direction:AvatarDirection,elapsedMs:number,reduction=FRONT_AVATAR_REDUCTION):AvatarArtworkPlacement {
  const scale=avatarScale(perspective,reduction);
  const onChair=frame.support==='chairSeat';
  if(onChair){
    const offset=deskChairOffset(action,reduction);
    const original=surfacePoint(chairSurface,chairSurface.width/2,chairSurface.length/2);
    return {...rasterAvatar(frame,perspective,reduction),alreadyRasterized:true,chairOffset:offset,frontPosition:{x:geo.chair.centerX+offset.frontX,depth:geo.chair.seatDepth,elevation:geo.chair.seatElevation-Math.round(25*(1-avatarScale('front',reduction)))},roomPosition:{...original,x:original.x+offset.roomX,depth:original.depth+offset.roomDepth}};
  }
  const pet=petActions.has(action);
  const raster=rasterAvatar(pet&&perspective==='isometric'?reflect(frame):frame,perspective,reduction);
  const placed=action==='lapTiger'?withLapTiger(raster,perspective,elapsedMs):raster;
  const beside=action==='sitTiger';
  const frontPosition={x:pet?tigerInitial.worldX+Math.round(24*scale):tigerInitial.worldX-(beside?44:52),depth:tigerInitial.worldDepth-(pet||beside?3:7),elevation:0};
  if(action==='walk'){
    // A short review path shares one logical position and clock across both cameras.
    // It repeats for inspection; full obstacle-aware navigation belongs to the next phase.
    const heading=AVATAR_DIRECTIONS.indexOf(direction)*Math.PI/4;
    const fraction=(elapsedMs%1740)/1740-.5;
    frontPosition.x+=Math.sin(heading)*fraction*48;
    frontPosition.depth+=Math.cos(heading)*fraction*10;
  }
  const catRoom=roomPoint('floor',{x:tigerInitial.worldX,depth:tigerInitial.worldDepth,elevation:0});
  // Petting artwork has a left-facing reaching pose in the isometric camera;
  // its support point stays beside Tiger instead of overlapping the cat.
  const roomPosition=pet?{x:catRoom.x+2,depth:catRoom.depth-29,elevation:0}:roomPoint('floor',frontPosition);
  return {...placed,alreadyRasterized:true,frontPosition,roomPosition};
}

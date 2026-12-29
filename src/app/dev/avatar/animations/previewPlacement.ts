import { avatarScale, FRONT_AVATAR_REDUCTION } from '@/engine/avatarScale';
import { AVATAR_DIRECTIONS, type AvatarAction, type AvatarDirection } from '@/engine/avatarAnimations';
import type { AvatarAnimationFrame } from '@/engine/avatarAnimationTypes';
import type { AvatarArtworkPlacement } from '@/engine/avatarArtwork';
import { computeRoomGeometry } from '@/engine/geometry';
import { roomPoint, type Perspective } from '@/engine/world';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { chairPlacement, prepareAvatarFrame } from '@/engine/avatarPlacement';
export { cameraDirection } from '@/engine/avatarPlacement';
const tigerInitial=createInitialTigerState(computeRoomGeometry());
const petActions=new Set<AvatarAction>(['crouchTiger','reachTiger','petTiger','playTiger']);
export function animationPlacement(frame:AvatarAnimationFrame,action:AvatarAction,perspective:Perspective,direction:AvatarDirection,elapsedMs:number,reduction=FRONT_AVATAR_REDUCTION):AvatarArtworkPlacement {
  const scale=avatarScale(perspective,reduction);
  if(frame.support==='chairSeat')return chairPlacement(frame,action,perspective,reduction);
  const pet=petActions.has(action);
  const placed=prepareAvatarFrame(frame,action,perspective,elapsedMs,reduction);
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

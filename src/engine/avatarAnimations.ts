import { deskCameraHeading } from './deskInteraction';
import { rearDeskFrame } from './sprites/rearDeskAvatar';
import { AVATAR_NATIVE_FRAMES } from './sprites/avatarAnimationFrames';
import { AVATAR_SEAT_STUDY } from './sprites/avatarProportions';
import type { AvatarAnimationFrame } from './avatarAnimationTypes';
import type { Perspective } from './world';

export const AVATAR_DIRECTIONS = ['front', 'front-right', 'right', 'rear-right', 'rear', 'rear-left', 'left', 'front-left'] as const;
export type AvatarDirection = typeof AVATAR_DIRECTIONS[number];
export const AVATAR_ACTIONS = [
  { id: 'idle', label: 'Standing idle', group: 'Movement' },
  { id: 'turn', label: 'Turn around', group: 'Movement' },
  { id: 'walk', label: 'Walking', group: 'Movement' },
  { id: 'sitDown', label: 'Sit down', group: 'Movement' },
  { id: 'standUp', label: 'Stand up', group: 'Movement' },
  { id: 'wave', label: 'Wave', group: 'Gestures' },
  { id: 'glasses', label: 'Adjust glasses', group: 'Gestures' },
  { id: 'stretch', label: 'Stretch', group: 'Gestures' },
  { id: 'seat', label: 'Sit at desk', group: 'Desk' },
  { id: 'typing', label: 'Typing', group: 'Desk' },
  { id: 'mouse', label: 'Use mouse', group: 'Desk' },
  { id: 'monitor', label: 'Look at monitor', group: 'Desk' },
  { id: 'crossLegged', label: 'Sit cross-legged', group: 'Bedroom' },
  { id: 'readAlbum', label: 'Read album', group: 'Bedroom' },
  { id: 'listenMusic', label: 'Listen to music', group: 'Bedroom' },
  { id: 'relax', label: 'Relax', group: 'Bedroom' },
  { id: 'crouchTiger', label: 'Crouch beside Tiger', group: 'Tiger' },
  { id: 'reachTiger', label: 'Reach toward Tiger', group: 'Tiger' },
  { id: 'petTiger', label: 'Pet Tiger', group: 'Tiger' },
  { id: 'playTiger', label: 'Play with Tiger', group: 'Tiger' },
  { id: 'sitTiger', label: 'Sit beside Tiger', group: 'Tiger' },
  { id: 'lapTiger', label: 'Tiger on lap', group: 'Tiger' },
] as const;
export type AvatarAction = typeof AVATAR_ACTIONS[number]['id'];

export interface AvatarTimedFrame extends AvatarAnimationFrame { durationMs: number }
export interface AvatarAnimationClip {
  frames: AvatarTimedFrame[];
  durationMs: number;
  loop: boolean;
  reducedMotionFrame: number;
}

const native = AVATAR_NATIVE_FRAMES as Record<string, AvatarAnimationFrame>;
function frame(key:string):AvatarAnimationFrame {
  const result = native[key];
  if (!result) throw new Error(`Missing avatar artwork ${key}`);
  return result;
}
const mirrored = new WeakMap<AvatarAnimationFrame, AvatarAnimationFrame>();
function mirror(original:AvatarAnimationFrame):AvatarAnimationFrame {
  const cached=mirrored.get(original);if(cached)return cached;
  const result={...original,sprite:{...original.sprite,rows:original.sprite.rows.map(row=>[...row].reverse().join(''))},anchor:{x:original.sprite.width-1-original.anchor.x,y:original.anchor.y}};
  mirrored.set(original,result);return result;
}
function directional(action:'stand'|'walk',perspective:Perspective,direction:AvatarDirection,index?:number):AvatarAnimationFrame {
  const flip=direction.includes('left');
  const basis=flip?direction.replace('left','right'):direction;
  const result=frame(`${action}-${perspective}-${basis}${index===undefined?'':`-${index}`}`);
  return flip?mirror(result):result;
}
function editPixels(original:AvatarAnimationFrame,edit:(rows:string[][])=>void):AvatarAnimationFrame {
  const rows=original.sprite.rows.map(row=>[...row]);edit(rows);
  return {...original,sprite:{...original.sprite,rows:rows.map(row=>row.join(''))}};
}
const breathCache=new WeakMap<AvatarAnimationFrame,AvatarAnimationFrame>();
/** Small one-pixel cloth-fold redraws convey breathing without moving the feet or independent limbs. */
function breath(original:AvatarAnimationFrame):AvatarAnimationFrame {
  const cached=breathCache.get(original);if(cached)return cached;
  const result=editPixels(original,rows=>{
    const top=Math.round(rows.length*.45),bottom=Math.round(rows.length*.66);
    let changed=false;
    for(let y=top;y<bottom;y++){
      const row=rows[y];
      // One pixel of each selected fabric fold changes as the shirt rises.
      for(let x=2;x<row.length-2;x++) {
        if(row[x]==='t'&&row[x+1]==='f'&&row[x-1]==='f'&&y%3!==0){row[x]='f';row[x+1]='t';changed=true;break;}
      }
    }
    if (!changed) {
      // Some seated drawings have broad cream panels rather than a thin fold.
      // Add a tiny connected shadow cluster inside that panel as it exhales.
      for (let y=top;y<bottom-1;y++) {
        const row=rows[y],next=rows[y+1];
        const x=row.findIndex((color,i)=>i>1&&i<row.length-3&&color==='f'&&row[i+1]==='f'&&row[i+2]==='f'&&next[i+1]==='f');
        if(x>=0){row[x+1]='c';row[x+2]='c';next[x+1]='c';break;}
      }
    }
  });
  breathCache.set(original,result);return result;
}
function closedEyes(original:AvatarAnimationFrame,perspective:Perspective):AvatarAnimationFrame {
  return editPixels(original,rows=>{
    const lenses=perspective==='front'?[{x:13,y:27,w:7},{x:28,y:27,w:7}]:[{x:19,y:23,w:6},{x:30,y:23,w:4}];
    for(const lens of lenses){
      for(let y=lens.y;y<lens.y+3;y++)for(let x=lens.x;x<lens.x+lens.w;x++){
        if(['h','w','p','q','j','c'].includes(rows[y][x]))rows[y][x]='l';
      }
      for(let x=lens.x+1;x<lens.x+lens.w-1;x++)if(rows[lens.y+2][x]!=='i'&&rows[lens.y+2][x]!=='e')rows[lens.y+2][x]='h';
    }
  });
}
const seatFrames:Record<Perspective,AvatarAnimationFrame>={
  front:{sprite:AVATAR_SEAT_STUDY.front,anchor:AVATAR_SEAT_STUDY.anchors.front,support:'chairSeat'},
  isometric:{sprite:AVATAR_SEAT_STUDY.isometric,anchor:AVATAR_SEAT_STUDY.anchors.isometric,support:'chairSeat'},
};
/** The sitting transition uses the fixed seat datum, keeping the feet in the same location until hip contact. */
function chairStanding(perspective:Perspective):AvatarAnimationFrame {
  const standing=directional('stand',perspective,deskAvatarDirection(perspective));
  return {...standing,support:'chairSeat',anchor:{x:standing.anchor.x+(perspective==='isometric'?20:0),y:standing.anchor.y-(perspective==='isometric'?22:25)}};
}
function clip(frames:AvatarAnimationFrame[],timings:number[],loop=true,reducedMotionFrame=0):AvatarAnimationClip {
  const timed=frames.map((f,i)=>({...f,durationMs:timings[i]}));
  return {frames:timed,durationMs:timings.reduce((sum,ms)=>sum+ms,0),loop,reducedMotionFrame};
}
function gestureFrames(name:string,perspective:Perspective):AvatarAnimationFrame[] {
  return [0,1,2].map(i=>frame(`${name}-${perspective}-${i}`));
}
export function deskAvatarDirection(perspective:Perspective):AvatarDirection {
  const {x,y}=deskCameraHeading(perspective);
  return AVATAR_DIRECTIONS[(Math.round(Math.atan2(x,y)/(Math.PI/4))+8)%8];
}
const clips=new Map<string,AvatarAnimationClip>();
export function getAvatarAnimation(action:AvatarAction,perspective:Perspective,direction:AvatarDirection=perspective==='front'?'front':'front-right'):AvatarAnimationClip {
  const key=`${action}:${perspective}:${direction}`;
  const cached=clips.get(key);if(cached)return cached;
  const base=directional('stand',perspective,direction);
  const forward=directional('stand',perspective,perspective==='front'?'front':'front-right');
  const pose=(name:string,i:number)=>frame(`${name}-${perspective}-${i}`);
  const deskDirection = deskAvatarDirection(perspective);
  const rear = deskDirection === 'rear-left';
  const seat=rear ? rearDeskFrame('seat') : seatFrames[perspective];
  const deskPose=(index:number)=>rear ? rearDeskFrame(index<2?'typing':index===2?'mouse':'monitor',index%2) : pose('desk',index);
  const transition=(index:number)=>rear ? rearDeskFrame('seat',0,index===0?12:5) : pose('sit-transition',index);
  let result:AvatarAnimationClip;
  switch(action){
    case 'idle': {
      const canonical=perspective==='front'?direction==='front':direction==='front-right';
      result=clip([base,breath(base),base,canonical?closedEyes(base,perspective):breath(base),base],[1400,1100,750,110,1400]);break;
    }
    case 'turn':{const start=AVATAR_DIRECTIONS.indexOf(direction);result=clip(AVATAR_DIRECTIONS.map((_,i)=>directional('stand',perspective,AVATAR_DIRECTIONS[(start+i)%AVATAR_DIRECTIONS.length])),AVATAR_DIRECTIONS.map(()=>145));break;}
    case 'walk':result=clip([0,1,2,3].map(i=>directional('walk',perspective,direction,i)),[165,125,165,125]);break;
    case 'sitDown':result=clip([chairStanding(perspective),transition(0),transition(1),seat],[250,210,210,650],false,3);break;
    case 'standUp':result=clip([seat,transition(1),transition(0),chairStanding(perspective)],[250,210,210,650],false,3);break;
    case 'wave':{const [a,b,c]=gestureFrames('wave',perspective);result=clip([forward,a,b,c,b,c,a,forward],[350,220,200,180,180,180,230,500],false,2);break;}
    case 'glasses':{const [a,b,c]=gestureFrames('glasses',perspective);result=clip([forward,a,b,c,forward],[350,230,480,240,500],false,2);break;}
    case 'stretch':{const [a,b,c]=gestureFrames('stretch',perspective);result=clip([forward,a,b,c,forward],[400,350,1100,380,600],false,2);break;}
    case 'seat':result=clip([seat,breath(seat)],[1700,1300]);break;
    case 'typing':result=clip([deskPose(0),deskPose(1)],[170,160]);break;
    case 'mouse':result=clip([deskPose(2),rear?rearDeskFrame('mouse',1):deskPose(3),breath(deskPose(2)),deskPose(2)],[330,650,250,420]);break;
    case 'monitor':result=clip([seat,deskPose(3),breath(deskPose(3))],[900,1800,1400]);break;
    case 'crossLegged':case 'sitTiger':case 'relax':{const sitting=pose('leisure',0);result=clip([sitting,breath(sitting)],[1600,1400]);break;}
    case 'readAlbum':result=clip([pose('leisure',1),breath(pose('leisure',1)),pose('leisure',2),pose('leisure',1)],[2100,1500,550,600]);break;
    case 'listenMusic':{const listening=pose('leisure',3);result=clip([listening,breath(listening)],[1800,1600]);break;}
    case 'crouchTiger':{const crouch=pose('tiger-reach',0);result=clip([crouch,breath(crouch)],[1300,1100]);break;}
    case 'reachTiger':result=clip([pose('tiger-reach',0),pose('tiger-reach',1),pose('tiger-reach',2)],[300,350,550],false,2);break;
    case 'petTiger':result=clip([pose('tiger-reach',1),pose('tiger-reach',2),pose('tiger-reach',1),pose('tiger-reach',2)],[300,550,300,550]);break;
    case 'playTiger':result=clip([pose('play',0),pose('play',1),pose('play',0)],[700,550,350]);break;
    case 'lapTiger':{const lap=frame(`lap-${perspective}`);result=clip([lap,breath(lap)],[1600,1300]);break;}
  }
  clips.set(key,result);return result;
}

/** Both renderers consume the same activity time. One-shot gestures hold their last frame. */
export function selectAvatarAnimationFrame(clip:AvatarAnimationClip,elapsedMs:number,reducedMotion=false):AvatarTimedFrame {
  if(reducedMotion)return clip.frames[clip.reducedMotionFrame];
  let time=Math.max(0,elapsedMs);
  time=clip.loop?time%clip.durationMs:Math.min(time,clip.durationMs-1);
  for(const f of clip.frames){if(time<f.durationMs)return f;time-=f.durationMs;}
  return clip.frames[clip.frames.length-1];
}

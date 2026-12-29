'use client';
import { useEffect, useRef, useState } from 'react';
import { FRONT_TIGER_STUDY } from '@/engine/sprites/frontTigerStudy';
import { FRONT_IDENTITY_STUDIES, IDENTITY_POSES, IDENTITY_SCALE, IDENTITY_ANCHOR, type IdentityPose } from '@/engine/sprites/frontTigerIdentityStudy';
import { LEGACY_TIGER_SPRITES } from '@/engine/sprites/tiger';
import { ISO_TIGER_FOUNDATION } from '@/engine/sprites/isometricTiger';
import { drawSprite } from '@/engine/renderer';
import { DESKTOP_SIZE, buildAlbumVisuals, renderMemoryRoom } from '@/engine/roomScene';
import { AtmosphereController, DEFAULT_ATMOSPHERE } from '@/engine/atmosphere';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { createInitialParticles } from '@/engine/particles';
import { roomPoint } from '@/engine/world';
import { APPROVED_AVATAR_STANDING } from '@/engine/sprites/avatarProportions';
import { MOCK_ALBUMS } from '@/data/mockAlbums';
import type { PixelSprite } from '@/engine/types';
import './review.css';

const names = {standing:'Standing',sit:'Sitting',humanSit:'Human sitting'};
const variants = ['Existing front', 'Rejected proposal', 'Option A', 'Option B', 'Approved isometric'] as const;
type Variant = typeof variants[number];

function getSprite(pose: IdentityPose, variant: Variant): PixelSprite {
  if (variant === 'Rejected proposal') return FRONT_TIGER_STUDY[pose][0];
  if (variant === 'Option A') return FRONT_IDENTITY_STUDIES.A[pose];
  if (variant === 'Option B') return FRONT_IDENTITY_STUDIES.B[pose];
  if (variant === 'Approved isometric') return ISO_TIGER_FOUNDATION[pose].frames[0];
  return LEGACY_TIGER_SPRITES[pose === 'standing' ? 'walk' : pose].frames[0];
}

function occupiedBounds(sprite: PixelSprite) {
  let left=sprite.width,top=sprite.height,right=-1,bottom=-1;
  sprite.rows.forEach((row,y)=>[...row].forEach((key,x)=>{
    if (!sprite.palette[key]) return;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }));
  return {left,top,width:right-left+1,height:bottom-top+1};
}

function Artwork({ pose, variant }: {pose: IdentityPose; variant: Variant}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if (!ctx) return;
    const sprite=getSprite(pose,variant);
    const source=document.createElement('canvas');
    source.width=sprite.width;source.height=sprite.height;
    const sourceCtx=source.getContext('2d');
    if(!sourceCtx)return;
    const flip=pose==='standing' && (variant==='Option A'||variant==='Option B'||variant==='Approved isometric');
    drawSprite(sourceCtx,sprite,0,0,{flipX:flip});
    const bounds=occupiedBounds(sprite);
    const factor=132/Math.max(bounds.width,bounds.height);
    const w=Math.round(bounds.width*factor),h=Math.round(bounds.height*factor);
    ctx.clearRect(0,0,180,150);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(source,flip?sprite.width-bounds.left-bounds.width:bounds.left,bounds.top,bounds.width,bounds.height,
      Math.round((180-w)/2),144-h,w,h);
  },[pose,variant]);
  return <canvas ref={ref} width={180} height={150} className="sprite" aria-label={variant+' '+names[pose]}/>;
}

function RoomStudy({pose,option}:{pose:IdentityPose;option:'A'|'B'}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx)return;
    const geometry=computeRoomGeometry(), tiger=createInitialTigerState(geometry);
    const environment=new AtmosphereController().update(12,{...DEFAULT_ATMOSPHERE,weather:'Clear',reducedMotion:true},0,0);
    const avatar=APPROVED_AVATAR_STANDING.front;
    const frontPosition={x:tiger.worldX-52,depth:tiger.worldDepth-7,elevation:0};
    ctx.setTransform(4,0,0,4,0,0);
    ctx.imageSmoothingEnabled=false;
    renderMemoryRoom(ctx,{timeOfDay:'afternoon',environment,albums:buildAlbumVisuals(MOCK_ALBUMS),
      hoveredId:null,openingId:null,particles:createInitialParticles(),tiger,elapsedMs:0,showTiger:false,
      avatarArtwork:{sprite:avatar,anchor:{x:Math.floor(avatar.width/2),y:avatar.height-1},support:'floor',
        frontPosition,roomPosition:roomPoint('floor',frontPosition)}});
    ctx.globalAlpha=.2;ctx.fillStyle='#211b1a';
    ctx.fillRect(Math.round(tiger.worldX-10),Math.round(tiger.worldDepth-1),20,2);ctx.globalAlpha=1;
    // Four backing cells per logical room unit and three per artwork cell.
    // Draw directly at the existing support; the live room is never mutated.
    const artworkScale=4*IDENTITY_SCALE;
    ctx.setTransform(artworkScale,0,0,artworkScale,
      Math.round(tiger.worldX*4)-IDENTITY_ANCHOR.x*artworkScale,
      Math.round(tiger.worldDepth*4)-IDENTITY_ANCHOR.y*artworkScale);
    const sprite=FRONT_IDENTITY_STUDIES[option][pose];
    drawSprite(ctx,sprite,0,0,{flipX:pose==='standing'});
  },[pose,option]);
  return <canvas ref={ref} width={DESKTOP_SIZE.width*4} height={DESKTOP_SIZE.height*4} className="room" aria-label={'Option '+option+' '+names[pose]+' in bedroom'}/>;
}

export default function TigerReview() {
  const [roomPose,setRoomPose]=useState<IdentityPose>('standing');
  return <main className="tiger-review">
    <h1>Tiger · character identity review</h1>
    <p>Option A adapts the approved isometric pose pixels. Option B uses the approved face and native pixel clusters in a front-camera body. The existing walking frame is the standing reference.</p>
    <h2>Enlarged comparison</h2>
    <p>Each sprite is normalized to the same occupied maximum dimension of 132 display pixels.</p>
    <div className="comparison">{variants.map(v=><strong key={v}>{v}</strong>)}
      {IDENTITY_POSES.flatMap(p=>variants.map(v=><figure key={p+v}><Artwork pose={p} variant={v}/><figcaption>{names[p]}</figcaption></figure>))}
    </div>
    <h2>Actual room scale</h2>
    <label>Pose <select value={roomPose} onChange={e=>setRoomPose(e.target.value as IdentityPose)}>{IDENTITY_POSES.map(p=><option key={p} value={p}>{names[p]}</option>)}</select></label>
    <div className="room-comparison">{(['A','B'] as const).map(option=><figure key={option}><figcaption>Option {option}</figcaption><RoomStudy pose={roomPose} option={option}/></figure>)}</div>
  </main>;
}


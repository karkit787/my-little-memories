'use client';
import { useEffect, useRef } from 'react';
import { RoomStudy } from '../AvatarReview';
import { APPROVED_AVATAR_STANDING } from '@/engine/sprites/avatarProportions';
import { AVATAR_DIRECTIONS, getAvatarAnimation } from '@/engine/avatarAnimations';
import type { AvatarAnimationFrame } from '@/engine/avatarAnimationTypes';
import { AVATAR_LOGICAL_FRAME, rasterAvatar } from '@/engine/avatarScale';
import { drawSprite } from '@/engine/renderer';
import '../review.css';
import '../animations/animations.css';

const reductions = [0, 10, 15, 20];
const locations = ['tiger', 'desk', 'besideChair', 'door'] as const;
const names = ['Tiger', 'Desk', 'Chair', 'Door'];
function WalkFrame({ frame, index }: { frame: AvatarAnimationFrame; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height, anchor } = AVATAR_LOGICAL_FRAME;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    drawSprite(ctx, frame.sprite, anchor.x - frame.anchor.x, anchor.y - frame.anchor.y);
    ctx.strokeStyle = '#b33f37'; ctx.beginPath(); ctx.moveTo(0, anchor.y + .5); ctx.lineTo(width, anchor.y + .5); ctx.stroke();
    ctx.fillStyle = '#b33f37'; ctx.fillRect(anchor.x - 2, anchor.y - 2, 5, 5);
  }, [frame, width, height, anchor]);
  return <figure className="animation-frame-tile"><canvas ref={ref} width={width} height={height} style={{width:width*2,height:height*2}}/><figcaption>Frame {index+1} · {frame.sprite.width} × {frame.sprite.height}</figcaption></figure>;
}
export function ScaleReview() {
  const sprite=APPROVED_AVATAR_STANDING.front;
  return <main className="avatar-review animation-review" style={{maxWidth:2400}}><header><h1>Avatar perspective scale comparison</h1><p>Uniform front scale. Isometric remains 1×. <a href="/dev/avatar/animations">Animation workshop</a></p></header>
    {locations.map((location,i)=><section key={location} className="avatar-study-section"><h2>Beside {names[i]}</h2><div className="avatar-rooms">{reductions.map(reduction=>{const raster=rasterAvatar({sprite,anchor:{x:Math.floor(sprite.width/2),y:sprite.height-1},support:'floor'},'front',reduction);return <RoomStudy key={reduction} sprite={sprite} perspective="front" location={location} reduction={reduction} title={`${reduction===0?'Baseline':`−${reduction}%`}${reduction===15?' (selected)':''} · ${raster.sprite.width} × ${raster.sprite.height}`}/>;})}</div></section>)}
    <section className="avatar-study-section"><h2>Isometric walking contact sheets</h2><p>All directions at identical 2× enlargement. Red marks the floor support anchor.</p>{AVATAR_DIRECTIONS.map(direction=><div key={direction}><h3>{direction}</h3><div className="animation-frame-strip">{getAvatarAnimation('walk','isometric',direction).frames.map((frame,index)=><WalkFrame key={index} frame={frame} index={index}/>)}</div></div>)}</section>
  </main>;
}

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_ACTIONS, AVATAR_DIRECTIONS, getAvatarAnimation, selectAvatarAnimationFrame, type AvatarAction, type AvatarDirection, type AvatarAnimationClip, type AvatarTimedFrame } from '@/engine/avatarAnimations';
import type { AvatarAnimationFrame } from '@/engine/avatarAnimationTypes';
import { AtmosphereController, DEFAULT_ATMOSPHERE } from '@/engine/atmosphere';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialParticles } from '@/engine/particles';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { buildAlbumVisuals, DESKTOP_SIZE, renderMemoryRoom } from '@/engine/roomScene';
import { ISO_SIZE, renderIsometric } from '@/engine/isometric';
import { AVATAR_LOGICAL_FRAME, avatarFrameMetrics, avatarScale, FRONT_AVATAR_REDUCTION, rasterAvatar } from '@/engine/avatarScale';
import { drawSprite } from '@/engine/renderer';
import type { Perspective } from '@/engine/world';
import { MOCK_ALBUMS } from '@/data/mockAlbums';
import { animationPlacement, cameraDirection } from './previewPlacement';
import '../review.css';
import './animations.css';

const views=['front','isometric'] as const;
const groups=[...new Set(AVATAR_ACTIONS.map(action=>action.group))];
const viewName=(view:Perspective)=>view==='front'?'Front 2.5D':'Isometric';
interface Stage {width:number;height:number;x:number;y:number}
const stage:Stage={width:AVATAR_LOGICAL_FRAME.width,height:AVATAR_LOGICAL_FRAME.height,x:AVATAR_LOGICAL_FRAME.anchor.x,y:AVATAR_LOGICAL_FRAME.anchor.y};
function paintSprite(canvas:HTMLCanvasElement|null,frame:AvatarAnimationFrame,diagnostics:boolean){
  const ctx=canvas?.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,stage.width,stage.height);ctx.imageSmoothingEnabled=false;
  const x=stage.x-frame.anchor.x,y=stage.y-frame.anchor.y;
  drawSprite(ctx,frame.sprite,x,y);
  if(diagnostics){
    const {occupied,contacts}=avatarFrameMetrics(frame);
    ctx.strokeStyle='#967557';ctx.strokeRect(.5,.5,stage.width-1,stage.height-1);
    ctx.strokeStyle='#23857a';ctx.strokeRect(x+occupied.x+.5,y+occupied.y+.5,occupied.width,occupied.height);
    ctx.strokeStyle='#b33f37';ctx.beginPath();ctx.moveTo(0,stage.y+.5);ctx.lineTo(stage.width,stage.y+.5);ctx.stroke();
    ctx.fillStyle='#b33f37';ctx.fillRect(stage.x-2,stage.y-2,5,5);
    ctx.fillStyle='#2b736e';for(const contact of contacts)ctx.fillRect(x+contact.x-1,y+contact.y-1,3,3);
  }
}
function FrameTile({frame,index,view,reduction,diagnostics}:{frame:AvatarTimedFrame;index:number;view:Perspective;reduction:number;diagnostics:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  const raster=rasterAvatar(frame,view,reduction);
  useEffect(()=>paintSprite(ref.current,raster,diagnostics),[raster,diagnostics]);
  return <figure className="animation-frame-tile"><canvas ref={ref} width={stage.width} height={stage.height} style={{width:stage.width*2,height:stage.height*2}} aria-label={`Keyframe ${index+1}`} /><figcaption>{index+1} - {frame.durationMs} ms - {raster.sprite.width} x {raster.sprite.height}</figcaption></figure>;
}
function nextFrameTime(clip:AvatarAnimationClip,elapsed:number,total:number){
  const phase=elapsed%clip.durationMs;
  let boundary=0;
  for(const frame of clip.frames){boundary+=frame.durationMs;if(boundary>phase+.5)return (elapsed-phase+boundary)%total;}
  return 0;
}

export function AvatarAnimationReview(){
  const [action,setAction]=useState<AvatarAction>('idle');
  const [direction,setDirection]=useState<AvatarDirection>('front');
  const [playing,setPlaying]=useState(false);
  const [repeat,setRepeat]=useState(true);
  const [speed,setSpeed]=useState(1);
  const [reduction,setReduction]=useState(FRONT_AVATAR_REDUCTION);
  const [diagnostics,setDiagnostics]=useState(false);
  const metrics=useRef<Record<string,HTMLParagraphElement|null>>({});
  const [reducedMotion,setReducedMotion]=useState(false);
  const elapsed=useRef(0);
  const renderNow=useRef<()=>void>(()=>{});
  const canvases=useRef<Record<string,HTMLCanvasElement|null>>({});
  const timeline=useRef<HTMLInputElement>(null);
  const status=useRef<HTMLSpanElement>(null);
  const clips=useMemo(()=>Object.fromEntries(views.map(view=>[view,getAvatarAnimation(action,view,cameraDirection(direction,view))])) as Record<Perspective,AvatarAnimationClip>,[action,direction]);
  const duration=clips.front.durationMs*(action==='walk'?3:1);
  const currentAction=AVATAR_ACTIONS.find(item=>item.id===action)!;
  const directional=action==='idle'||action==='walk'||action==='turn';
  const attach=(key:string)=>(canvas:HTMLCanvasElement|null)=>{canvases.current[key]=canvas;};

  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const initial=requestAnimationFrame(()=>{setReducedMotion(preference.matches);setPlaying(!preference.matches);});
    const changed=(event:MediaQueryListEvent)=>{setReducedMotion(event.matches);if(event.matches)setPlaying(false);};
    preference.addEventListener('change',changed);return()=>{cancelAnimationFrame(initial);preference.removeEventListener('change',changed);};
  },[]);
  useEffect(()=>{elapsed.current=0;},[action,direction]);
  useEffect(()=>{
    const geometry=computeRoomGeometry();
    const tiger=createInitialTigerState(geometry);
    const environment=new AtmosphereController().update(12,{...DEFAULT_ATMOSPHERE,weather:'Clear',reducedMotion:true},0,0);
    const base={timeOfDay:'afternoon' as const,environment,albums:buildAlbumVisuals(MOCK_ALBUMS),hoveredId:null,openingId:null,particles:createInitialParticles(),tiger,showTiger:action!=='lapTiger'};
    let previous=-Infinity,lastTick=0,raf=0;
    const render=()=>{
      const ms=elapsed.current;
      for(const view of views){
        const f=selectAvatarAnimationFrame(clips[view],ms, false);
        const placement=animationPlacement(f,action,view,direction,ms,reduction);
        paintSprite(canvases.current[`native-${view}`],placement,diagnostics);
        paintSprite(canvases.current[`large-${view}`],placement,diagnostics);
        const metric=metrics.current[view];
        if(metric){const m=avatarFrameMetrics(placement);metric.textContent=`${action} | frame ${clips[view].frames.indexOf(f)+1}/${clips[view].frames.length} | scale ${avatarScale(view,reduction).toFixed(2)}x | source ${f.sprite.width}x${f.sprite.height} | destination ${placement.sprite.width}x${placement.sprite.height} | logical ${stage.width}x${stage.height} | occupied ${m.occupied.width}x${m.occupied.height} | trim ${m.trimOffset.x},${m.trimOffset.y} | ${placement.support} anchor ${placement.anchor.x},${placement.anchor.y}`;}
        const ctx=canvases.current[`room-${view}`]?.getContext('2d');
        if(!ctx)continue;ctx.imageSmoothingEnabled=false;
        const scene={...base,elapsedMs:ms,avatarArtwork:placement};
        if(view==='front')renderMemoryRoom(ctx,scene);else renderIsometric(ctx,scene);
      }
      if(timeline.current)timeline.current.value=String(ms);
      if(status.current)status.current.textContent=`${(ms/1000).toFixed(2)} / ${(duration/1000).toFixed(2)} s`;
    };
    renderNow.current=render;render();
    const tick=(now:number)=>{
      if(!lastTick)lastTick=now;
      const delta=Math.min(100,now-lastTick);lastTick=now;
      if(playing){
        elapsed.current+=delta*speed;
        if(elapsed.current>=duration){
          if(repeat)elapsed.current%=duration;
          else{elapsed.current=duration-1;setPlaying(false);}
        }
        if(now-previous>=45){render();previous=now;}
      }
      raf=requestAnimationFrame(tick);
    };
    if(playing)raf=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(raf);renderNow.current=()=>{};};
  },[action,direction,clips,duration,playing,repeat,speed,reduction,diagnostics]);

  function reset(){elapsed.current=0;renderNow.current();}
  function step(){setPlaying(false);elapsed.current=nextFrameTime(clips.front,elapsed.current,duration);renderNow.current();}
  function play(){if(elapsed.current>=duration-2)reset();setPlaying(value=>!value);}
  return <main className="avatar-review animation-review">
    <header className="animation-heading">
      <div><h1>Concept A - animation workshop</h1><p>Approved 30% proportions · native sprites · synchronized camera previews</p></div>
      <a className="animation-link" href="/dev/avatar/scale">Scale comparison and walking sheets</a>
    </header>
    <section className="animation-controls" aria-label="Animation controls">
      <label>Activity <select value={action} onChange={event=>setAction(event.target.value as AvatarAction)}>{groups.map(group=><optgroup key={group} label={group}>{AVATAR_ACTIONS.filter(item=>item.group===group).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}</select></label>
      <label>Facing <select value={direction} disabled={!directional} onChange={event=>setDirection(event.target.value as AvatarDirection)}>{AVATAR_DIRECTIONS.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
      <label>Speed <select value={speed} onChange={event=>setSpeed(Number(event.target.value))}><option value={.5}>0.5x</option><option value={1}>1x</option><option value={1.5}>1.5x</option></select></label>
      <label>Front reduction <select value={reduction} onChange={event=>setReduction(Number(event.target.value))}>{[0,10,15,20].map(value=><option key={value} value={value}>{value}%</option>)}</select></label>
      <label className="animation-repeat"><input type="checkbox" checked={diagnostics} onChange={event=>setDiagnostics(event.target.checked)}/> Diagnostics</label>
      <div className="animation-buttons"><button type="button" onClick={play}>{playing?'Pause':'Play'}</button><button type="button" onClick={reset}>Restart</button><button type="button" onClick={step}>Next frame</button></div>
      <label className="animation-repeat"><input type="checkbox" checked={repeat} onChange={event=>setRepeat(event.target.checked)} /> Repeat</label>
      <label className="animation-timeline">Timeline <input ref={timeline} type="range" min={0} max={duration-1} step={1} defaultValue={0} onChange={event=>{elapsed.current=Number(event.target.value);renderNow.current();}} /><span ref={status}/></label>
    </section>
    {reducedMotion&&<p className="animation-motion-note">Reduced-motion preference detected. Playback is paused until you choose Play.</p>}
    <section className="animation-preview" aria-label="Live animation preview">
      <h2>{currentAction.label}</h2>
      <div className="animation-views">
        {views.map(view=>{
          const size=view==='front'?DESKTOP_SIZE:ISO_SIZE;
          return <article key={view} className="animation-view">
            <h3>{viewName(view)}</h3>
            <p ref={element=>{metrics.current[view]=element;}} hidden={!diagnostics} className="animation-metrics"/>
            <div className="animation-room-canvas"><canvas ref={attach(`room-${view}`)} width={size.width} height={size.height} aria-label={`${viewName(view)} room animation preview`} /></div>
            <div className="animation-sprite-preview">
              <figure><figcaption>Native · 1x</figcaption><div className="animation-sprite-stage"><canvas ref={attach(`native-${view}`)} width={stage.width} height={stage.height} aria-label={`${viewName(view)} native animation`} /></div></figure>
              <figure><figcaption>Enlarged · 3x</figcaption><div className="animation-sprite-stage"><canvas ref={attach(`large-${view}`)} width={stage.width} height={stage.height} style={{width:stage.width*3,height:stage.height*3}} aria-label={`${viewName(view)} enlarged animation`} /></div></figure>
            </div>
          </article>;
        })}
      </div>
    </section>
    <section className="animation-keyframes">
      <h2>Animation frames</h2>
      {views.map(view=><div key={view}><h3>{viewName(view)} · {clips[view].frames.length} timed frames</h3><div className="animation-frame-strip">
        {clips[view].frames.map((f,index)=><FrameTile frame={f} view={view} reduction={reduction} diagnostics={diagnostics} index={index} key={index}/>)}</div></div>)}
    </section>
  </main>;
}

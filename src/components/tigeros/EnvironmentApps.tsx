'use client';

import { useEffect, useRef } from 'react';
import { clockParts, useEnvironment, ClockMode } from '../EnvironmentProvider';
import { AtmosphereController, PRESETS, Preset, WEATHERS, Weather } from '@/engine/atmosphere';
import { drawOutdoor } from '@/engine/outdoor';

export function DateTimeApp(){
  const {clock,now,setClock,setTime}=useEnvironment();
  const parts=clockParts(now,clock.timezone);
  return <div className="tos-page env-settings"><h1>Date and Time</h1><div className="env-clock"><strong>{parts.time}</strong><span>{parts.date} · {clock.timezone}</span></div>
    <label>Clock mode<select value={clock.mode} onChange={e=>setClock({mode:e.target.value as ClockMode})}><option value="real">Real time</option><option value="virtual">Virtual time (running)</option><option value="frozen">Frozen time</option></select></label>
    <label>Timezone<select value={clock.timezone} onChange={e=>setClock({timezone:e.target.value})}>{['Asia/Singapore','UTC','Asia/Tokyo','Asia/Hong_Kong','Europe/London','America/New_York','America/Los_Angeles','Australia/Sydney'].map(zone=><option key={zone}>{zone}</option>)}</select></label>
    <label>Adjust time<input type="time" aria-label="Adjust time" value={parts.time} onChange={e=>setTime(e.target.value,clock.mode==='virtual'?'virtual':'frozen')}/></label>
    <label>Virtual speed<select disabled={clock.mode!=='virtual'} value={clock.rate} onChange={e=>setClock({rate:Number(e.target.value)})}>{[1,5,15,60].map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select></label>
    <button onClick={()=>setClock({mode:'real',rate:1})}>Reset to real time</button>
    <p>Bedroom lighting and the taskbar share this clock.</p>
  </div>;
}
function Preview({visible}:{visible:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const {hour,atmosphere}=useEnvironment();
  const latest=useRef({hour,atmosphere});
  useEffect(()=>{latest.current={hour,atmosphere};},[hour,atmosphere]);
  useEffect(()=>{
    if(!visible)return;
    const ctx=canvas.current?.getContext('2d');if(!ctx)return;
    const controller=new AtmosphereController();let last=performance.now(),elapsed=0,raf=0;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const paint=(now:number)=>{const dt=Math.min(100,now-last);last=now;elapsed+=dt;const state=latest.current;drawOutdoor(ctx,0,0,160,64,controller.update(state.hour,{...state.atmosphere,reducedMotion:state.atmosphere.reducedMotion||motion.matches},dt,elapsed),elapsed);raf=requestAnimationFrame(paint);};
    raf=requestAnimationFrame(paint);return()=>cancelAnimationFrame(raf);
  },[visible]);
  return <canvas className="env-preview" ref={canvas} width={160} height={64} aria-label="Live outdoor scenery preview"/>;
}
export function AtmosphereApp({visible=true}:{visible?:boolean}){
  const {atmosphere:a,setAtmosphere,selectPreset}=useEnvironment();
  return <div className="tos-page env-settings"><h1>Atmosphere Settings</h1><Preview visible={visible}/>
    <div className="env-presets">{(Object.keys(PRESETS) as Preset[]).map(p=><button key={p} className={a.preset===p?'pressed':''} aria-pressed={a.preset===p} onClick={()=>selectPreset(p)}>{p}</button>)}</div>
    <label>Weather<select value={a.weather} onChange={e=>setAtmosphere({weather:e.target.value as Weather,preset:'Natural'})}>{WEATHERS.map(w=><option key={w}>{w}</option>)}</select></label>
    {([['intensity','Weather intensity',0,1,.05],['light','Lighting intensity',.3,1.5,.05],['animation','Animation intensity',0,1.5,.05],['transition','Transition seconds',5,15,1]] as const).map(([key,label,min,max,step])=><label key={key}>{label} <input aria-label={label} type="range" min={min} max={max} step={step} value={a[key]} onChange={e=>setAtmosphere({[key]:Number(e.target.value)})}/><output>{a[key]}</output></label>)}
    <label><input type="checkbox" checked={a.lightning} onChange={e=>setAtmosphere({lightning:e.target.checked})}/> Lightning flashes</label>
    <label><input type="checkbox" checked={a.reducedMotion} onChange={e=>setAtmosphere({reducedMotion:e.target.checked})}/> Reduced motion</label>
    <p>Presets retain your chosen clock. Adjust the date and time for evening or night skies.</p>
  </div>;
}

'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AtmosphereSettings, DEFAULT_ATMOSPHERE, PRESETS, Preset } from '@/engine/atmosphere';

export type ClockMode = 'real'|'virtual'|'frozen';
type ClockSettings = { mode:ClockMode; timezone:string; anchor:number; started:number; rate:number };
const DEFAULT_CLOCK:ClockSettings = {mode:'real',timezone:'Asia/Singapore',anchor:0,started:0,rate:1};
export function clockParts(date:Date,timezone:string) {
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const get=(name:string)=>parts.find(p=>p.type===name)?.value||'00';
  return {date:get('year')+'-'+get('month')+'-'+get('day'),time:get('hour')+':'+get('minute'),hour:Number(get('hour'))+Number(get('minute'))/60+Number(get('second'))/3600};
}
function clockNow(clock:ClockSettings,now:number) {
  return new Date(clock.mode==='real'?now:clock.anchor+(clock.mode==='virtual'?(now-clock.started)*clock.rate:0));
}
type Environment = {clock:ClockSettings; now:Date; hour:number; atmosphere:AtmosphereSettings; setClock:(patch:Partial<ClockSettings>)=>void; setTime:(time:string,mode?:ClockMode)=>void; setAtmosphere:(patch:Partial<AtmosphereSettings>)=>void; selectPreset:(preset:Preset)=>void};
const Context=createContext<Environment|null>(null);
export function EnvironmentProvider({children}:{children:ReactNode}) {
  const [clock,updateClock]=useState(DEFAULT_CLOCK);
  const [atmosphere,updateAtmosphere]=useState(DEFAULT_ATMOSPHERE);
  const [now,setNow]=useState(0);
  useEffect(()=>{
    const init=()=>{
      try {
        const saved=JSON.parse(localStorage.getItem('lm-clock')||'null');
        if(saved){clockParts(new Date(),saved.timezone);updateClock({...DEFAULT_CLOCK,...saved});}
      }catch{}
      try {const saved=JSON.parse(localStorage.getItem('lm-atmosphere')||'null');if(saved)updateAtmosphere({...DEFAULT_ATMOSPHERE,...saved});}catch{}
      setNow(Date.now());
    };
    const frame=requestAnimationFrame(init);
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return()=>{cancelAnimationFrame(frame);clearInterval(timer);};
  },[]);
  const date=clockNow(clock,now||Date.UTC(2026,0,1,4));
  const setClock=(patch:Partial<ClockSettings>)=>{
    const real=Date.now();
    const next={...clock,anchor:clockNow(clock,real).getTime(),started:real,...patch};
    try{clockParts(new Date(),next.timezone);localStorage.setItem('lm-clock',JSON.stringify(next));updateClock(next);}catch{}
  };
  const setTime=(time:string,mode:ClockMode='frozen')=>{
    const [h,m]=time.split(':').map(Number);
    if(!Number.isFinite(h)||!Number.isFinite(m)||h<0||h>23||m<0||m>59)return;
    const date=clockNow(clock,Date.now());
    const parts=clockParts(date,clock.timezone);
    setClock({mode,anchor:date.getTime()+((h+m/60)-parts.hour)*3600000,started:Date.now()});
  };
  const setAtmosphere=(patch:Partial<AtmosphereSettings>)=>{
    updateAtmosphere(prev=>{const next={...prev,...patch};try{localStorage.setItem('lm-atmosphere',JSON.stringify(next));}catch{}return next;});
  };
  const selectPreset=(preset:Preset)=>setAtmosphere(preset==='Natural'?{preset,light:1,animation:1}:{...PRESETS[preset],preset});
  return <Context.Provider value={{clock,now:date,hour:clockParts(date,clock.timezone).hour,atmosphere,setClock,setTime,setAtmosphere,selectPreset}}>{children}</Context.Provider>;
}
export function useEnvironment(){const context=useContext(Context);if(!context)throw Error('Environment provider missing');return context;}

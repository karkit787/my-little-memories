'use client';

import { createContext,useContext,useEffect,useRef,useState,type ReactNode } from 'react';
import { useMusic } from '../MusicProvider';
import type { CallbackReason } from '@/data/spotifyDiagnostics';
import { loadSpotifySDK, SpotifyClientError, spotifyRequest, type Playback, type SDKPlayer, type SDKState, type SpotifyDevice, type SpotifyProfile, type SpotifyTrack } from './spotifyClient';

type Status={configured:boolean;connected:boolean;origin?:string;reason?:CallbackReason};
type PlayerState={track:SpotifyTrack|null;playing:boolean;position:number;duration:number;shuffle:boolean;repeat:'off'|'track'|'context';disallows:Record<string,boolean>};
const EMPTY:PlayerState={track:null,playing:false,position:0,duration:0,shuffle:false,repeat:'off',disallows:{}};
type SpotifyContextValue={
  status:Status|null;profile:SpotifyProfile|null;error:string;loading:boolean;deviceId:string;browserId:string;devices:SpotifyDevice[];
  state:PlayerState;active:boolean;ready:boolean;volume:number;retry:()=>void;connect:()=>void;disconnect:()=>Promise<void>;
  enable:()=>Promise<void>;refreshDevices:()=>Promise<void>;chooseDevice:(id:string)=>Promise<void>;
  play:(uri?:string)=>Promise<void>;toggle:()=>Promise<void>;previous:()=>Promise<void>;next:()=>Promise<void>;seek:(ms:number)=>Promise<void>;
  setVolume:(percent:number)=>Promise<void>;shuffle:()=>Promise<void>;repeat:()=>Promise<void>;
  report:(error:unknown)=>void;
};
const Context=createContext<SpotifyContextValue|null>(null);
export function SpotifyProvider({children}:{children:ReactNode}){
  const music=useMusic();
  const [status,setStatus]=useState<Status|null>(null);
  const [profile,setProfile]=useState<SpotifyProfile|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [devices,setDevices]=useState<SpotifyDevice[]>([]);
  const [deviceId,setDeviceId]=useState('');
  const [browserId,setBrowserId]=useState('');
  const [ready,setReady]=useState(false);
  const [state,setState]=useState(EMPTY);
  const [active,setActive]=useState(false);
  const [volume,updateVolume]=useState(70);
  const player=useRef<SDKPlayer|null>(null);
  const generation=useRef(0);
  const enabling=useRef(false);
  const backoffUntil=useRef(0);
  const selected=useRef('');
  const browser=useRef('');
  const controlled=useRef(false);
  const playing=useRef(false);
  const refreshRunning=useRef(false);
  const readyTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const localPause=useRef(music.pause);
  useEffect(()=>{localPause.current=music.pause;},[music.pause]);

  function disposeSDK(){
    if(readyTimer.current)clearTimeout(readyTimer.current);
    generation.current++;player.current?.disconnect();player.current=null;enabling.current=false;
  }
  function resetPlayer(){
    disposeSDK();
    browser.current='';selected.current='';controlled.current=false;playing.current=false;
    setBrowserId('');setDeviceId('');setDevices([]);setState(EMPTY);setReady(false);setActive(false);
  }
  function report(err:unknown){
    setError(err instanceof Error?err.message:'Spotify could not complete the request.');
    if(err instanceof SpotifyClientError){
      if(err.status===429)backoffUntil.current=Date.now()+Math.max(1,err.retryAfter)*1000;
      if(err.status===401||err.status===409){resetPlayer();setStatus(prev=>prev?{...prev,connected:false}:prev);setProfile(null);}
    }
  }
  async function connect(){
    setLoading(true);setError('');
    try{
      await pauseForOtherMedia().catch(()=>{});
      const data=await spotifyRequest<{url:string}>('connect',{});
      window.location.assign(data.url);
    }catch(err){report(err);setLoading(false);}
  }
  async function disconnect(){
    setLoading(true);setError('');
    try{
      await pauseForOtherMedia().catch(()=>{});
      resetPlayer();
      await spotifyRequest('disconnect',{});
      if(profile)try{localStorage.removeItem('lm-spotify-volume-'+profile.id);}catch{}
      setProfile(null);setStatus(prev=>prev?{...prev,connected:false}:prev);
    }catch(err){report(err);}finally{setLoading(false);}
  }
  function pauseOtherMedia(){
    localPause.current();
    document.querySelectorAll('video').forEach(video=>{if(!video.paused)video.pause();});
  }
  function applySDKState(value:SDKState|null){
    if(selected.current!==browser.current||!browser.current)return;
    if(!value){playing.current=false;setState(EMPTY);return;}
    playing.current=!value.paused;
    if(!value.paused){pauseOtherMedia();controlled.current=true;setActive(true);}
    setState({track:value.track_window.current_track,playing:!value.paused,position:value.position,duration:value.duration,shuffle:value.shuffle,repeat:value.repeat_mode===2?'track':value.repeat_mode===1?'context':'off',disallows:value.disallows||{}});
  }
  async function refreshDevices(){
    try{
      if(Date.now()<backoffUntil.current)return;
      const result=await spotifyRequest<{devices:SpotifyDevice[]}>('devices');setDevices(result.devices||[]);
    }catch(err){report(err);}
  }
  async function enable(){
    if(!status?.connected||enabling.current)return;
    if(player.current){
      if(ready){await player.current.activateElement().catch(report);return;}
      player.current.disconnect();player.current=null;
    }
    await initializeBrowserPlayback(volume);
  }
  async function initializeBrowserPlayback(initialVolume:number){
    if(enabling.current||player.current)return;
    enabling.current=true;setLoading(true);setError('');
    const attempt=++generation.current;
    try{
      const sdk=await loadSpotifySDK();
      if(attempt!==generation.current)return;
      const instance=new sdk.Player({name:'Little Memories — Tigerfy',volume:initialVolume/100,getOAuthToken:callback=>{
        void spotifyRequest<{accessToken:string}>('token',{}).then(data=>{if(attempt===generation.current)callback(data.accessToken);}).catch(report);
      }});
      player.current=instance;
      instance.addListener('ready',(({device_id}:{device_id:string})=>{
        if(attempt!==generation.current)return;
        if(readyTimer.current)clearTimeout(readyTimer.current);
        const preferBrowser=!selected.current||selected.current===browser.current;
        browser.current=device_id;setBrowserId(device_id);setReady(true);setLoading(false);enabling.current=false;
        if(preferBrowser){selected.current=device_id;setDeviceId(device_id);}
        void refreshDevices();
      }) as (data:never)=>void);
      instance.addListener('not_ready',(()=>{setReady(false);setError('Browser playback device is offline. Enable it again to reconnect.');}) as (data:never)=>void);
      instance.addListener('player_state_changed',((value:SDKState|null)=>{if(attempt===generation.current)applySDKState(value);}) as (data:never)=>void);
      for(const event of ['initialization_error','authentication_error','account_error','playback_error']){
        instance.addListener(event,(({message}:{message:string})=>{
          if(attempt!==generation.current)return;
          setError(event==='account_error'?'Spotify Premium is required for browser playback.':message||'Spotify playback failed.');
          if(event!=='playback_error'){setReady(false);enabling.current=false;setLoading(false);}
        }) as (data:never)=>void);
      }
      instance.addListener('autoplay_failed',(()=>setError('Press Play to start Spotify. Your browser requires a user gesture.')) as (data:never)=>void);
      readyTimer.current=setTimeout(()=>{if(attempt===generation.current&&enabling.current){instance.disconnect();player.current=null;enabling.current=false;setLoading(false);setReady(false);setError('Spotify browser device did not become ready. Try again or choose a Connect device.');}},25000);
      if(!await instance.connect())throw Error('The Spotify browser player could not connect.');
    }catch(err){if(attempt===generation.current){player.current?.disconnect();player.current=null;setLoading(false);enabling.current=false;report(err);}}
  }
  async function retry(){
    setError('');setLoading(true);
    try{
      const result=await spotifyRequest<Status>('status');setStatus(result);
      if(result.connected){
        const account=await spotifyRequest<SpotifyProfile>('profile');setProfile(account);
        let initialVolume=volume;
        try{const saved=localStorage.getItem('lm-spotify-volume-'+account.id);if(saved!==null&&Number.isFinite(Number(saved)))initialVolume=Math.max(0,Math.min(100,Number(saved)));}catch{}
        updateVolume(initialVolume);
        if(!player.current&&!enabling.current)await initializeBrowserPlayback(initialVolume);
      }else{setProfile(null);resetPlayer();}
    }catch(err){report(err);}finally{if(!enabling.current)setLoading(false);}
  }
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>void retry());
    return()=>{cancelAnimationFrame(frame);disposeSDK();};
    // A page session owns exactly one SDK player, independent of windows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  async function refreshPlayback(){
    if(!selected.current||refreshRunning.current||Date.now()<backoffUntil.current)return;
    refreshRunning.current=true;
    const target=selected.current;
    try{
      const data=await spotifyRequest<Playback|null>('playback');
      if(target!==selected.current)return;
      if(!data||data.device?.id!==target){playing.current=false;setState(EMPTY);return;}
      playing.current=data.is_playing;
      if(data.is_playing&&controlled.current){setActive(true);pauseOtherMedia();}
      setState({track:data.item?.uri?.startsWith('spotify:track:')?data.item:null,playing:data.is_playing,position:data.progress_ms||0,duration:data.item?.duration_ms||0,shuffle:data.shuffle_state,repeat:data.repeat_state,disallows:data.actions?.disallows||{}});
    }catch(err){report(err);}finally{refreshRunning.current=false;}
  }
  useEffect(()=>{
    if(!status?.connected||!deviceId)return;
    const timer=setInterval(()=>void refreshPlayback(),15000);
    const frame=requestAnimationFrame(()=>void refreshPlayback());
    return()=>{cancelAnimationFrame(frame);clearInterval(timer);};
    // Refresh canonical Web API state, while SDK events deliver immediate local changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[status?.connected,deviceId]);
  useEffect(()=>{
    if(!state.playing)return;
    const timer=setInterval(()=>setState(prev=>({...prev,position:Math.min(prev.duration,prev.position+1000)})),1000);
    return()=>clearInterval(timer);
  },[state.playing]);
  async function pauseForOtherMedia(){
    if(!controlled.current||!playing.current||!selected.current){controlled.current=false;setActive(false);return;}
    const target=selected.current;
    if(target===browser.current&&player.current)await player.current.pause();
    else await spotifyRequest('pause',{deviceId:target});
    playing.current=false;controlled.current=false;setActive(false);setState(prev=>({...prev,playing:false}));
  }
  useEffect(()=>{
    music.registerExternalPause(pauseForOtherMedia);
    const onVideo=(event:Event)=>{
      const video=event.target;
      if(!(video instanceof HTMLVideoElement)||video.muted||!controlled.current||!playing.current)return;
      video.pause();
      void pauseForOtherMedia().then(()=>video.play()).catch(report);
    };
    document.addEventListener('play',onVideo,true);
    return()=>{music.registerExternalPause(null);document.removeEventListener('play',onVideo,true);};
    // The refs above keep playback coordination current across window changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  async function command(action:string,body:Record<string,unknown>={}){
    if(!selected.current)return false;
    if(Date.now()<backoffUntil.current){setError('Spotify is rate limiting requests. Please wait.');return false;}
    setError('');
    try{await spotifyRequest(action,{deviceId:selected.current,...body});await refreshPlayback();return true;}catch(err){report(err);return false;}
  }
  async function chooseDevice(id:string){
    if(!id)return;
    setError('');
    try{
      await pauseForOtherMedia();
      if(id===browser.current)await player.current?.activateElement();
      pauseOtherMedia();
      await spotifyRequest('transfer',{deviceId:id});
      selected.current=id;setDeviceId(id);setState(EMPTY);setActive(true);controlled.current=true;
      await refreshPlayback();await refreshDevices();
    }catch(err){report(err);}
  }
  async function play(uri?:string){
    if(!selected.current)return;
    if(Date.now()<backoffUntil.current){setError('Spotify is rate limiting requests. Please wait.');return;}
    setError('');
    try{
      if(selected.current===browser.current)await player.current?.activateElement();
      pauseOtherMedia();
      await spotifyRequest('play',{deviceId:selected.current,...(uri?{uri}:{})});
      controlled.current=true;playing.current=true;setActive(true);
      await refreshPlayback();
    }catch(err){report(err);}
  }
  async function toggle(){
    if(playing.current){if(await command('pause')){playing.current=false;setState(prev=>({...prev,playing:false}));}}
    else await play();
  }
  async function setVolume(percent:number){
    updateVolume(percent);
    if(profile)try{localStorage.setItem('lm-spotify-volume-'+profile.id,String(percent));}catch{}
    if(selected.current===browser.current&&player.current)try{await player.current.setVolume(percent/100);}catch(err){report(err);}
    else await command('volume',{volume:percent});
  }
  return <Context.Provider value={{status,profile,error,loading,deviceId,browserId,devices,state,active,ready,volume,retry,connect,disconnect,enable,refreshDevices,chooseDevice,play,toggle,previous:async()=>{await command('previous');},next:async()=>{await command('next');},seek:async(position)=>{await command('seek',{position});},setVolume,shuffle:async()=>{await command('shuffle',{state:!state.shuffle});},repeat:async()=>{await command('repeat',{state:state.repeat==='off'?'context':state.repeat==='context'?'track':'off'});},report}}>{children}</Context.Provider>;
}
export function useSpotify(){const value=useContext(Context);if(!value)throw Error('Spotify provider missing');return value;}

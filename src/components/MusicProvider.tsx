'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Preset } from '@/engine/atmosphere';
import { useEnvironment } from './EnvironmentProvider';
import { LocalMoodTags, resolveLocalMood } from '@/engine/localMusicMood';

export type LocalTrack = { id:string; title:string; artist:string; album:string; url:string; mood?:Preset };
type Repeat = 'off'|'all'|'one';
type Music = {
  tracks:LocalTrack[]; track:LocalTrack|undefined; playing:boolean; position:number; duration:number;
  volume:number; shuffle:boolean; repeat:Repeat; error:string; moodEnabled:boolean;
  addFiles:(files:FileList|null)=>void; select:(id:string)=>void; toggle:()=>void; next:()=>void; previous:()=>void;
  seek:(time:number)=>void; setVolume:(volume:number)=>void; setShuffle:(value:boolean)=>void; setRepeat:(value:Repeat)=>void;
  clear:()=>void; updateTrack:(id:string,patch:Partial<Pick<LocalTrack,'title'|'artist'|'album'|'mood'>>)=>void; setMoodEnabled:(value:boolean)=>void;
  moodTags:LocalMoodTags; setPlaylistMood:(preset:Preset|undefined)=>void; setAlbumMood:(album:string,preset:Preset|undefined)=>void;
  pause:()=>void; registerExternalPause:(fn:(()=>Promise<void>)|null)=>void;
};
const MusicContext=createContext<Music|null>(null);
export function MusicProvider({children}:{children:ReactNode}) {
  const audio=useRef<HTMLAudioElement>(null);
  const externalPause=useRef<(()=>Promise<void>)|null>(null);
  const urls=useRef<string[]>([]);
  const [tracks,setTracks]=useState<LocalTrack[]>([]);
  const [id,setId]=useState('');
  const [playing,setPlaying]=useState(false);
  const [position,setPosition]=useState(0);
  const [duration,setDuration]=useState(0);
  const [volume,updateVolume]=useState(.7);
  const [shuffle,setShuffle]=useState(false);
  const [repeat,setRepeat]=useState<Repeat>('off');
  const [error,setError]=useState('');
  const [moodEnabled,setMoodEnabled]=useState(false);
  const [moodTags,setMoodTags]=useState<LocalMoodTags>({albums:{}});
  const {selectPreset}=useEnvironment();
  const track=tracks.find(t=>t.id===id);
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      try{const saved=Number(localStorage.getItem('lm-music-volume'));if(localStorage.getItem('lm-music-volume')!==null && saved>=0&&saved<=1){updateVolume(saved);if(audio.current)audio.current.volume=saved;}else if(audio.current)audio.current.volume=.7;}catch{}
    });
    const ownedUrls=urls.current;
    return()=>{cancelAnimationFrame(frame);ownedUrls.forEach(URL.revokeObjectURL);};
  },[]);
  const play=(item=track)=>{
    const player=audio.current;if(!player)return;
    const start=()=>player.play();
    const pending=externalPause.current ? externalPause.current().then(start) : start();
    void pending.then(()=>{
      const mood=item&&resolveLocalMood(item,moodTags);
      if(moodEnabled&&mood)selectPreset(mood);
    }).catch(()=>setError('Playback could not start. Try Play again or choose a supported audio file.'));
  };
  const selectTrack=(item:LocalTrack,autoplay=true)=>{
    const player=audio.current;if(!player)return;
    setId(item.id);setError('');setPosition(0);setDuration(0);
    player.src=item.url;
    if(autoplay)play(item);
  };
  const select=(id:string)=>{const item=tracks.find(t=>t.id===id);if(item)selectTrack(item);};
  const addFiles=(files:FileList|null)=>{
    if(!files)return;
    const newTracks=Array.from(files).filter(f=>f.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(f.name)).map(f=>{
      const url=URL.createObjectURL(f);urls.current.push(url);
      return {id:url,title:f.name.replace(/\.[^.]+$/,''),artist:'Local audio',album:'My music',url};
    });
    if(!newTracks.length){setError('Choose a supported audio file.');return;}
    setTracks(prev=>[...prev,...newTracks]);if(!track)selectTrack(newTracks[0],false);
  };
  const toggle=()=>{if(!track)return;setError('');if(audio.current?.paused)play();else audio.current?.pause();};
  const next=()=>{
    if(!track||!tracks.length)return;
    const index=tracks.indexOf(track);
    const following=shuffle&&tracks.length>1?(index+1+Math.floor(Math.random()*(tracks.length-1)))%tracks.length:(index+1)%tracks.length;
    selectTrack(tracks[following]);
  };
  const previous=()=>{if(!track)return;if((audio.current?.currentTime||0)>3){if(audio.current)audio.current.currentTime=0;return;}selectTrack(tracks[(tracks.indexOf(track)-1+tracks.length)%tracks.length]);};
  const setVolume=(value:number)=>{updateVolume(value);if(audio.current)audio.current.volume=value;try{localStorage.setItem('lm-music-volume',String(value));}catch{}};
  const seek=(time:number)=>{if(audio.current&&Number.isFinite(time)&&Number.isFinite(audio.current.duration))audio.current.currentTime=Math.max(0,Math.min(time,audio.current.duration));};
  const clear=()=>{const player=audio.current;player?.pause();player?.removeAttribute('src');player?.load();urls.current.forEach(URL.revokeObjectURL);urls.current.length=0;setTracks([]);setId('');setPlaying(false);setPosition(0);setDuration(0);setError('');};
  const updateTrack:Music['updateTrack']=(id,patch)=>setTracks(prev=>prev.map(t=>t.id===id?{...t,...patch}:t));
  const setPlaylistMood=(preset:Preset|undefined)=>setMoodTags(prev=>({...prev,playlist:preset}));
  const setAlbumMood=(album:string,preset:Preset|undefined)=>setMoodTags(prev=>{
    const albums={...prev.albums};if(preset)albums[album]=preset;else delete albums[album];return {...prev,albums};
  });
  return <MusicContext.Provider value={{tracks,track,playing,position,duration,volume,shuffle,repeat,error,moodEnabled,moodTags,setPlaylistMood,setAlbumMood,addFiles,select,toggle,next,previous,seek,setVolume,setShuffle,setRepeat,clear,updateTrack,setMoodEnabled,pause:()=>audio.current?.pause(),registerExternalPause:fn=>{externalPause.current=fn;}}}>
    <audio ref={audio} preload="metadata" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)} onError={()=>{setPlaying(false);setError('This audio format may not be supported by your browser.');}} onEnded={()=>{if(repeat==='one'){seek(0);play();}else if(repeat==='all'||shuffle||tracks.indexOf(track!)<tracks.length-1)next();else setPlaying(false);}}/>
    {children}
  </MusicContext.Provider>;
}
export function useMusic(){const value=useContext(MusicContext);if(!value)throw Error('Music provider missing');return value;}

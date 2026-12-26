'use client';

import { useEffect, useState } from 'react';
import { useMusic } from '../MusicProvider';
import { PixelIcon, TigerMascot } from './PixelArt';
import { PRESETS, Preset } from '@/engine/atmosphere';
import { useSpotify } from '../spotify/SpotifyProvider';
import { SpotifyArtwork, SpotifyBrand, SpotifyPanel } from '../spotify/SpotifyPanel';
import { spotifyLink } from '../spotify/spotifyClient';
import { callbackReason } from '@/data/spotifyDiagnostics';

const format=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
export function Tigerfy({visible=true}:{visible?:boolean}){
  const spotify=useSpotify();
  const [callbackResult]=useState(()=>typeof window==='undefined'?'':new URLSearchParams(location.search).get('spotify')||'');
  const [reason]=useState(()=>callbackReason(typeof window==='undefined'?null:new URLSearchParams(location.search).get('reason')));
  const [source,setSource]=useState<'local'|'spotify'>(()=>callbackResult||spotify.active?'spotify':'local');
  useEffect(()=>{
    if(callbackResult){const url=new URL(location.href);url.searchParams.delete('spotify');url.searchParams.delete('reason');history.replaceState(history.state,'',url);}
  },[callbackResult]);
  const music=useMusic();const {track,tracks,playing,duration,position}=music;
  return <div className="tos-page tigerfy"><header className="tf-header"><PixelIcon name="music" size={45}/><div><h1>Tigerfy</h1><small>Your little music collection</small></div><TigerMascot pose="loaf" size={64}/></header>
    <div className="tf-source-tabs" role="tablist" aria-label="Music source"><button role="tab" aria-selected={source==='local'} className={source==='local'?'pressed':''} onClick={()=>setSource('local')}>Local Music</button><button role="tab" aria-selected={source==='spotify'} className={source==='spotify'?'pressed':''} onClick={()=>setSource('spotify')}>Spotify</button></div>
    {source==='spotify'?<SpotifyPanel visible={visible} callbackResult={callbackResult} callbackFailureReason={reason}/>:<>
    <div className="tf-now"><div className="tf-art"><PixelIcon name="music" size={86}/></div><div className="tf-info"><small>NOW PLAYING · LOCAL FILES</small><h2>{track?.title||'Choose a song'}</h2><p>{track?.artist||'Your own music, at home'}</p><p>{track?.album||'Add audio files to begin'}</p></div></div>
    <div className="tf-seek"><span>{format(position)}</span><input aria-label="Playback position" type="range" min={0} max={duration||1} step={.1} value={Math.min(position,duration||0)} disabled={!track||!duration} onChange={e=>music.seek(Number(e.target.value))}/><span>{format(duration)}</span></div>
    <div className="tf-controls"><button disabled={!track} onClick={music.previous} aria-label="Previous track">|◀</button><button disabled={!track} onClick={music.toggle} aria-label={playing?'Pause':'Play'}>{playing?'Ⅱ':'▶'}</button><button disabled={!track} onClick={music.next} aria-label="Next track">▶|</button><button aria-pressed={music.shuffle} onClick={()=>music.setShuffle(!music.shuffle)}>Shuffle</button><button onClick={()=>music.setRepeat(music.repeat==='off'?'all':music.repeat==='all'?'one':'off')}>Repeat: {music.repeat}</button></div>
    <label className="tf-volume">Volume <input aria-label="Volume" type="range" min={0} max={1} step={.05} value={music.volume} onChange={e=>music.setVolume(Number(e.target.value))}/></label>
    {music.error&&<p role="alert">{music.error}</p>}
    <div className="tf-library"><h2>Local playlist</h2><label className="tf-file">Add audio files <input type="file" accept="audio/*,.flac,.m4a,.opus" multiple onChange={e=>{music.addFiles(e.target.files);e.target.value='';}}/></label><button disabled={!tracks.length} onClick={music.clear}>Clear playlist</button>
      {tracks.map((item,i)=><div className="tf-track" key={item.id}><button className={track?.id===item.id?'pressed':''} onClick={()=>music.select(item.id)}>{i+1}. {item.title}</button><select aria-label={'Mood for '+item.title} value={item.mood||''} onChange={e=>music.updateTrack(item.id,{mood:(e.target.value||undefined) as Preset|undefined})}><option value="">No mood</option>{Object.keys(PRESETS).map(p=><option key={p}>{p}</option>)}</select></div>)}
      {track&&<details><summary>Edit track information</summary>{(['title','artist','album'] as const).map(field=><label key={field}>{field}<input value={track[field]} onChange={e=>music.updateTrack(track.id,{[field]:e.target.value})}/></label>)}</details>}
      <label><input type="checkbox" checked={music.moodEnabled} onChange={e=>music.setMoodEnabled(e.target.checked)}/> Apply my local track mood tags when playing</label>
      {music.moodEnabled&&<><label>Playlist mood <select aria-label="Playlist mood" value={music.moodTags.playlist||''} onChange={e=>music.setPlaylistMood((e.target.value||undefined) as Preset|undefined)}><option value="">No default</option>{Object.keys(PRESETS).map(p=><option key={p}>{p}</option>)}</select></label>
      {track&&<label>Album mood <select aria-label="Album mood" value={music.moodTags.albums[track.album]||''} onChange={e=>music.setAlbumMood(track.album,(e.target.value||undefined) as Preset|undefined)}><option value="">Use playlist mood</option>{Object.keys(PRESETS).map(p=><option key={p}>{p}</option>)}</select></label>}</>}
    </div></>}
  </div>;
}
export function BedroomMiniPlayer({onOpen}:{onOpen:()=>void}){
  const music=useMusic();const spotify=useSpotify();const [collapsed,setCollapsed]=useState(false);
  return <div className="bedroom-music"><button onClick={onOpen} aria-label="Open Tigerfy"><PixelIcon name="music" size={24}/> Tigerfy</button>{spotify.active&&spotify.state.track?<><SpotifyCompactPlayer collapsed={collapsed}/><button aria-label={collapsed?'Expand mini player':'Collapse mini player'} onClick={()=>setCollapsed(v=>!v)}>{collapsed?'+':'−'}</button></>:music.track&&<><span className="bedroom-track">{music.track.title} · {music.track.artist}</span><button onClick={music.toggle} aria-label={music.playing?'Pause music':'Play music'}>{music.playing?'Ⅱ':'▶'}</button>{!collapsed&&<><button aria-label="Previous music track" onClick={music.previous}>|◀</button><button aria-label="Next music track" onClick={music.next}>▶|</button></>}<button aria-label={collapsed?'Expand mini player':'Collapse mini player'} onClick={()=>setCollapsed(v=>!v)}>{collapsed?'+':'−'}</button></>}</div>;
}
export function SpotifyCompactPlayer({collapsed=false,onOpen}:{collapsed?:boolean;onOpen?:()=>void}){
  const spotify=useSpotify();const {state}=spotify;
  if(!spotify.active||!state.track)return null;
  const disabled=!spotify.deviceId||(spotify.deviceId===spotify.browserId&&!spotify.ready);
  return <div className="sp-compact">
    <SpotifyArtwork track={state.track} size={28}/><div className="sp-compact-info"><a title={state.track.name+' · '+state.track.artists.map(a=>a.name).join(', ')} href={spotifyLink(state.track.uri,state.track.external_urls?.spotify)} target="_blank" rel="noopener noreferrer">{state.track.name} · {state.track.artists.map(a=>a.name).join(', ')}</a>{!collapsed&&<progress aria-label="Spotify track progress" value={state.position} max={state.duration||1}/>}</div>
    <SpotifyBrand compact href={spotifyLink(state.track.uri,state.track.external_urls?.spotify)}/>
    <button disabled={disabled||(state.playing?!!state.disallows.pausing:!!state.disallows.resuming)} aria-label={state.playing?'Pause Spotify music':'Resume Spotify music'} onClick={spotify.toggle}>{state.playing?'Ⅱ':'▶'}</button>
    {!collapsed&&<><button disabled={disabled||!!state.disallows.skipping_prev} aria-label="Previous Spotify track" onClick={spotify.previous}>|◀</button><button disabled={disabled||!!state.disallows.skipping_next} aria-label="Next Spotify track" onClick={spotify.next}>▶|</button></>}
    {onOpen&&<button onClick={onOpen} aria-label="Open Tigerfy">♫</button>}
  </div>;
}

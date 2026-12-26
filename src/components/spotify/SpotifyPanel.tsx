'use client';
/* eslint-disable @next/next/no-img-element -- Spotify artwork and brand assets are displayed directly, without image transformations. */

import { useEffect,useState } from 'react';
import { useSpotify } from './SpotifyProvider';
import { spotifyLink,spotifyRequest,type SpotifyTrack,type SpotifyPlaylist } from './spotifyClient';
import { TigerMascot } from '../tigeros/PixelArt';
import { useMusic } from '../MusicProvider';
import { useMediaAccess } from '../MediaAccessProvider';
import { CALLBACK_EXPLANATIONS, callbackReason, type CallbackReason } from '@/data/spotifyDiagnostics';
import { ConfigurationDiagnostics } from './ConfigurationDiagnostics';

const format=(ms:number)=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
/* Original Spotify-supplied black logo, unmodified. */
export function SpotifyBrand({href='https://open.spotify.com/',compact=false}:{href?:string;compact?:boolean}){
  return <a className={compact?'sp-brand compact':'sp-brand'} href={href} target="_blank" rel="noopener noreferrer" aria-label="Open in Spotify"><img src={compact?'/spotify-logo.svg':'/spotify-wordmark.svg'} alt="Spotify"/></a>;
}
export function SpotifyArtwork({track,size=84}:{track:SpotifyTrack|null;size?:number}){
  const image=track?.album?.images?.[0]?.url;
  return <a className="sp-artwork" style={{width:size,height:size}} href={spotifyLink(track?.uri,track?.external_urls?.spotify)} target="_blank" rel="noopener noreferrer" aria-label="Open track in Spotify">{image?<img src={image} alt={track?.album?.name||'Album artwork'}/>:<span aria-hidden="true">♪</span>}</a>;
}
type Page={items?:Array<SpotifyTrack|SpotifyPlaylist|{track?:SpotifyTrack;item?:SpotifyTrack}|null>;next?:string|null;tracks?:Page;total?:number};
type Section='playlists'|'saved'|'recent'|'search'|'playlist';
export function SpotifyPanel({visible=true,callbackResult,callbackFailureReason}:{visible?:boolean;callbackResult?:string;callbackFailureReason?:CallbackReason}){
  const spotify=useSpotify();
  const music=useMusic();
  const {authenticated,unlock}=useMediaAccess();
  const reason=callbackReason(callbackFailureReason);
  const [section,setSection]=useState<Section>('playlists');
  const [playlist,setPlaylist]=useState<SpotifyPlaylist|null>(null);
  const [query,setQuery]=useState('');
  const [submitted,setSubmitted]=useState('');
  const [offset,setOffset]=useState(0);
  const [items,setItems]=useState<NonNullable<Page['items']>>([]);
  const [next,setNext]=useState(false);
  const [busy,setBusy]=useState(false);
  const [libraryError,setLibraryError]=useState('');
  const [revision,setRevision]=useState(0);
  const [embedUrl,setEmbedUrl]=useState('');
  const [embedInput,setEmbedInput]=useState('');
  const [showEmbed,setShowEmbed]=useState(false);
  const [seek,setSeek]=useState<number|null>(null);
  const [vol,setVol]=useState<number|null>(null);
  useEffect(()=>{
    if(!showEmbed)return;
    const close=()=>setShowEmbed(false);
    document.addEventListener('play',close,true);
    return()=>document.removeEventListener('play',close,true);
  },[showEmbed]);
  const {status,profile}=spotify;
  useEffect(()=>{
    if(!status?.connected||!visible)return;
    const controller=new AbortController();
    const params=new URLSearchParams({offset:String(offset)});
    if(section==='search')params.set('q',submitted);
    if(section==='playlist'&&playlist)params.set('id',playlist.id);
    const frame=requestAnimationFrame(()=>{
      setBusy(true);setLibraryError('');setItems([]);
      spotifyRequest<Page>(section+'?'+params,undefined,controller.signal).then(data=>{
        const page=data.tracks||data;
        setItems(page.items||[]);setNext(!!page.next);
      }).catch(err=>{if(err.name!=='AbortError'){setLibraryError(err.message);if(err.status===401)spotify.report(err);}}).finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    });
    return()=>{cancelAnimationFrame(frame);controller.abort();};
    // Library requests are tied to account, selected collection and pagination.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[status?.connected,profile?.id,visible,section,playlist?.id,submitted,offset,revision]);
  const browse=(nextSection:Section)=>{setSection(nextSection);setOffset(0);setItems([]);};
  const selectPlaylist=(item:SpotifyPlaylist)=>{setPlaylist(item);browse('playlist');};
  const current=spotify.state;
  const selected=spotify.devices.find(d=>d.id===spotify.deviceId);
  const isBrowser=spotify.deviceId===spotify.browserId&&!!spotify.browserId;
  const canControl=!!spotify.deviceId&&(isBrowser?spotify.ready:!!selected&&!selected.is_restricted);
  const canPlay=canControl&&!spotify.loading;
  const ios=typeof navigator!=='undefined'&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
  const volumeSupported=(isBrowser&&!ios)||(!isBrowser&&selected?.supports_volume===true);
  const deviceOptions=spotify.devices.filter(d=>!!d.id);
  const startEmbed=()=>{
    try{
      const parsed=new URL(embedInput.trim());
      const match=parsed.pathname.match(/^\/(track|album|playlist)\/([a-zA-Z0-9]+)\/?$/);
      if(parsed.protocol!=='https:'||parsed.hostname!=='open.spotify.com'||!match)throw Error();
      music.pause();document.querySelectorAll('video').forEach(video=>video.pause());
      setEmbedUrl('https://open.spotify.com/embed/'+match[1]+'/'+match[2]);setShowEmbed(true);
    }catch{setLibraryError('Paste a Spotify track, album or playlist link.');}
  };
  return <div className="sp-panel">
    <div className="sp-heading"><SpotifyBrand/><span className="sp-status">{status===null?'Checking connection…':status.connected?'Connected':status.configured?'Disconnected':'Setup needed'}</span></div>
    {callbackResult&&callbackResult!=='connected'&&<div role="alert" className="sp-notice">
      <p>Spotify connection was {callbackResult==='denied'?'cancelled or denied':'unsuccessful'}. Try connecting again.</p>
      {(callbackResult==='failed'||reason!=='UNKNOWN_CALLBACK_ERROR')&&<><p>{CALLBACK_EXPLANATIONS[reason]}</p><p>Diagnostic code <code style={{overflowWrap:'anywhere'}}>{reason}</code></p></>}
    </div>}
    {authenticated ? <ConfigurationDiagnostics/> : <button onClick={()=>void unlock()}>Unlock configuration diagnostics</button>}
    {status?.reason&&!status.connected&&<p role="status" className="sp-notice">{CALLBACK_EXPLANATIONS[callbackReason(status.reason)]} <code style={{overflowWrap:'anywhere'}}>{callbackReason(status.reason)}</code></p>}
    {spotify.error&&<p className="sp-notice" role="alert">{spotify.error} <button onClick={spotify.retry}>Retry connection</button></p>}
    {!status?.connected ? <div className="sp-connect">
      <TigerMascot size={80}/><h2>Your Spotify collection</h2>
      <p>Connect your own account to browse music and listen through the official Spotify player. Premium is required for browser playback.</p>
      {status?.configured===false&&<p className="sp-notice">Spotify setup is required on the server. See the project setup guide for developer credentials and redirect URI.</p>}
      {status?.configured&&status.origin&&typeof window!=='undefined'&&window.location.origin!==status.origin&&<p className="sp-notice">Open Little Memories at <a href={status.origin}>{status.origin}</a> to connect securely.</p>}
      <button className="sp-primary" disabled={!status?.configured||spotify.loading} onClick={spotify.connect}>{spotify.loading?'Connecting…':'Connect Spotify'}</button>
      <button onClick={spotify.retry}>Check connection</button>
      <p className="sp-small">Your password is entered only on Spotify. This browser has its own private connection.</p>
    </div> : <>
      <div className="sp-account">{profile?.images?.[0]?.url&&<a href={spotifyLink('spotify:user:'+profile.id,profile.external_urls?.spotify)} target="_blank" rel="noopener noreferrer"><img src={profile.images[0].url} alt="Spotify profile" /></a>}<div><strong>{profile?.display_name||'Spotify account'}</strong><small>Personal listening session</small></div><button disabled={spotify.loading} onClick={spotify.disconnect}>Disconnect</button><button disabled={spotify.loading} onClick={spotify.connect}>Switch account</button></div>
      <div className="tf-now sp-now"><SpotifyArtwork track={current.track} size={100}/><div className="tf-info"><small>SPOTIFY PLAYBACK</small><h2>{current.track?.name||'Choose music to play'}</h2><p>{current.track?.artists?.map(a=>a.name).join(', ')||'Select a playlist or track'}</p><p>{current.track?.album?.name||'Enable a device to listen'}</p>{current.track&&<a href={spotifyLink(current.track.uri,current.track.external_urls?.spotify)} target="_blank" rel="noopener noreferrer">Open track in Spotify ↗</a>}</div></div>
      <div className="sp-device"><button disabled={spotify.loading||spotify.ready} onClick={spotify.enable}>{spotify.ready?'Browser player ready':'Enable browser playback'}</button><button onClick={spotify.refreshDevices}>Refresh devices</button><label>Playback device <select aria-label="Spotify playback device" value={spotify.deviceId} onChange={e=>void spotify.chooseDevice(e.target.value)}><option value="">Choose a device</option>{spotify.browserId&&!deviceOptions.some(d=>d.id===spotify.browserId)&&<option value={spotify.browserId}>Little Memories — Tigerfy</option>}{deviceOptions.map(device=><option key={device.id} value={device.id!} disabled={device.is_restricted}>{device.name}{device.is_active?' (active)':''}</option>)}</select></label>
      {!canControl&&<small>Enable the browser player or choose an available Spotify Connect device.</small>}</div>
      <div className="tf-seek"><span>{format(seek??current.position)}</span><input aria-label="Spotify playback position" type="range" min={0} max={current.duration||1} step={1000} disabled={!canPlay||!current.track||!!current.disallows.seeking} value={Math.min(seek??current.position,current.duration||0)} onChange={e=>setSeek(Number(e.target.value))} onPointerUp={()=>{if(seek!==null){void spotify.seek(seek);setSeek(null);}}} onKeyUp={()=>{if(seek!==null){void spotify.seek(seek);setSeek(null);}}}/><span>{format(current.duration)}</span></div>
      <div className="tf-controls"><button disabled={!canPlay||!current.track||!!current.disallows.skipping_prev} aria-label="Spotify previous track" onClick={spotify.previous}>|◀</button><button disabled={!canPlay||!current.track||(current.playing?!!current.disallows.pausing:!!current.disallows.resuming)} aria-label={current.playing?'Pause Spotify':'Play Spotify'} onClick={spotify.toggle}>{current.playing?'Ⅱ':'▶'}</button><button disabled={!canPlay||!current.track||!!current.disallows.skipping_next} aria-label="Spotify next track" onClick={spotify.next}>▶|</button><button disabled={!canPlay||!current.track||!!current.disallows.toggling_shuffle} aria-pressed={current.shuffle} onClick={spotify.shuffle}>Shuffle</button><button disabled={!canPlay||!current.track||!!current.disallows.toggling_repeat_context} onClick={spotify.repeat}>Repeat: {current.repeat}</button></div>
      <label className="tf-volume">Volume <input aria-label="Spotify volume" type="range" min={0} max={100} step={5} disabled={!canControl||!volumeSupported} value={vol??spotify.volume} onChange={e=>setVol(Number(e.target.value))} onPointerUp={()=>{if(vol!==null){void spotify.setVolume(vol);setVol(null);}}} onKeyUp={()=>{if(vol!==null){void spotify.setVolume(vol);setVol(null);}}}/></label>
      {ios&&isBrowser&&<small>Use your device&apos;s volume buttons on iOS.</small>}
      <section className="sp-library"><h2>Your music</h2><div className="sp-nav">{(['playlists','saved','recent'] as const).map((tab,index)=><button key={tab} aria-pressed={section===tab} className={section===tab?'pressed':''} onClick={()=>browse(tab)}>{['Playlists','Saved tracks','Recently played'][index]}</button>)}</div><form className="sp-search" onSubmit={e=>{e.preventDefault();setSubmitted(query);browse('search');setRevision(v=>v+1);}}><input aria-label="Search Spotify" placeholder="Find a song or artist" value={query} onChange={e=>setQuery(e.target.value)}/><button>Search</button></form>
      {section==='playlist'&&playlist&&<div className="sp-playlist-heading"><button onClick={()=>browse('playlists')}>← Playlists</button><strong>{playlist.name}</strong><button disabled={!canPlay} onClick={()=>spotify.play(playlist.uri)}>Play playlist</button><a href={spotifyLink(playlist.uri,playlist.external_urls?.spotify)} target="_blank" rel="noopener noreferrer">Open ↗</a></div>}
      {busy?<p>Loading your music…</p>:libraryError?<p role="alert" className="sp-notice">{libraryError} <button onClick={()=>setRevision(v=>v+1)}>Retry</button></p>:!items.length?<p>No music found here yet.</p>:<div className="sp-results">{items.map((entry,index)=>{
        if(!entry)return null;
        if(section==='playlists'){
          const item=entry as SpotifyPlaylist;
          return <div className="sp-row" key={item.id}><a href={spotifyLink(item.uri,item.external_urls?.spotify)} target="_blank" rel="noopener noreferrer" className="sp-row-art">{item.images?.[0]?.url?<img src={item.images[0].url} alt="Playlist artwork"/>:<span>♪</span>}</a><button className="sp-row-title" onClick={()=>selectPlaylist(item)}>{item.name}</button><button disabled={!canPlay} aria-label={'Play '+item.name} onClick={()=>spotify.play(item.uri)}>▶</button><a href={spotifyLink(item.uri,item.external_urls?.spotify)} target="_blank" rel="noopener noreferrer">↗</a></div>;
        }
        const wrapper=entry as {track?:SpotifyTrack;item?:SpotifyTrack};
        const item=wrapper.item||wrapper.track||entry as SpotifyTrack;
        if(!item.uri?.startsWith('spotify:track:'))return null;
        return <div className="sp-row" key={item.uri+'-'+index}><SpotifyArtwork track={item} size={42}/><div className="sp-row-title"><a href={spotifyLink(item.uri,item.external_urls?.spotify)} target="_blank" rel="noopener noreferrer">{item.name}{item.explicit?' [E]':''}</a><small>{item.artists?.map(a=>a.name).join(', ')}</small></div><button aria-label={'Play '+item.name} disabled={!canPlay||item.is_playable===false||item.is_local} onClick={()=>spotify.play(item.uri)}>▶</button></div>;
      })}</div>}
      {section!=='recent'&&<div className="sp-pagination"><button disabled={!offset||busy} onClick={()=>setOffset(v=>Math.max(0,v-(section==='search'?10:20)))}>Previous page</button><button disabled={!next||busy} onClick={()=>setOffset(v=>v+(section==='search'?10:20))}>Next page</button></div>}</section>
    </>}
    {!status?.connected&&<details className="sp-embed"><summary>Spotify Embed fallback</summary><p>Open an official Spotify embed for a track, album or playlist. Playback availability depends on Spotify, your browser and account. The embed closes when Tigerfy is hidden or other media starts.</p><form className="sp-search" onSubmit={e=>{e.preventDefault();startEmbed();}}><input aria-label="Spotify embed link" placeholder="https://open.spotify.com/playlist/…" value={embedInput} onChange={e=>setEmbedInput(e.target.value)}/><button>Show player</button></form>{libraryError&&<p role="alert">{libraryError}</p>}{showEmbed&&visible&&<><button onClick={()=>setShowEmbed(false)}>Close embed</button><iframe title="Official Spotify Embed" src={embedUrl} width="100%" height={352} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></>}</details>}
    <details className="sp-embed"><summary>Connection privacy</summary><p>Spotify authorises this browser session. Little Memories stores encrypted access and refresh tokens on its server, requests your profile and music library on demand, and uses the short-lived access token for the official player. Music metadata is not used for atmosphere or analytics. Disconnect removes the session record. You may also revoke access from your Spotify account apps page.</p><a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">Manage Spotify app access ↗</a></details>
  </div>;
}

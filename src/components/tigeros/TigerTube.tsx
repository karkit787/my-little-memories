'use client';

import { useEffect, useRef, useState } from 'react';
import { MemoryVideo, loadVideoLibrary } from '@/data/videoLibrary';
import { TigerMascot } from './PixelArt';

type LibraryState = { favorites: string[]; progress: Record<string, number>; history: string[]; playlists: Record<string, string[]> };
const EMPTY: LibraryState = { favorites: [], progress: {}, history: [], playlists: {} };
const STORAGE = 'little-memories-tigertube-v1';
function readState(): LibraryState {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORAGE) || '{}') }; } catch { return EMPTY; }
}
function duration(seconds: number) {
  return `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
}

export function TigerTube({ visible = true }: { visible?: boolean }) {
  const [videos, setVideos] = useState<MemoryVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [libraryVersion, setLibraryVersion] = useState(0);
  const lastRevision = useRef(0);
  const [library, setLibrary] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [section, setSection] = useState('Recently added');
  const [selected, setSelected] = useState<string | null>(null);
  const [theatre, setTheatre] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [playerError, setPlayerError] = useState(false);
  const [speed, setSpeed] = useState(1);
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const sync = () => setLibrary(readState());
    const frame = requestAnimationFrame(sync);
    window.addEventListener('tigertube-state', sync);
    window.addEventListener('storage', sync);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('tigertube-state', sync); window.removeEventListener('storage', sync); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const force = revision !== lastRevision.current;
    lastRevision.current = revision;
    loadVideoLibrary(controller.signal, force).then(items => { setVideos(items); setError(""); setLoading(false); }).catch(e => {
      if (e.name !== 'AbortError') { setError(e.message); setLoading(false); }
    });
    return () => controller.abort();
  }, [revision, libraryVersion, visible]);
  useEffect(() => { const update = () => setLibraryVersion(value => value + 1); window.addEventListener('drive-library-updated', update); return () => window.removeEventListener('drive-library-updated', update); }, []);
  useEffect(() => { if (!visible) player.current?.pause(); }, [visible]);
  const update = (fn: (current: LibraryState) => LibraryState) => {
    const next = fn(readState());
    try { localStorage.setItem(STORAGE, JSON.stringify(next)); } catch { /* session state remains available */ }
    setLibrary(next);
    window.dispatchEvent(new Event('tigertube-state'));
  };
  const watch = (video: MemoryVideo) => {
    setSelected(video.id); setPlayerError(false);
    update(s => ({ ...s, history: [video.id, ...s.history.filter(id => id !== video.id)] }));
  };
  const favorite = (id: string) => update(s => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter(item => item !== id) : [...s.favorites, id] }));
  const current = videos.find(v => v.id === selected);
  const categories = ['All', ...new Set(videos.map(v => v.category))];
  const filtered = videos.filter(v => (category === 'All' || v.category === category) && (v.title+' '+v.description+' '+v.category).toLowerCase().includes(search.toLowerCase()) &&
    (section === 'Favourites' ? library.favorites.includes(v.id) : section === 'Watch history' ? library.history.includes(v.id) : section === 'Continue watching' ? (library.progress[v.id] || 0) > 0 : section.startsWith('Playlist: ') ? library.playlists[section.slice(10)]?.includes(v.id) : true))
    .sort((a,b) => section === 'Watch history' ? library.history.indexOf(a.id)-library.history.indexOf(b.id) : b.date.localeCompare(a.date));
  const card = (video: MemoryVideo) => <article className="tt-card" key={video.id}>
    <button className="tt-thumbnail" onClick={() => watch(video)} aria-label={`Watch ${video.title}`}>
      {video.thumbnail ? <img src={video.thumbnail} alt="" loading="lazy"/> : <span aria-hidden="true">Video</span>}
      <span className="tt-play">▶</span><span className="tt-duration">{duration(video.duration)}</span>
      {library.progress[video.id] > 0 && <span className="tt-progress" style={{ width: Math.min(100, library.progress[video.id]/Math.max(1, video.duration)*100)+'%' }}/>}
    </button><button className="tt-video-title" onClick={() => watch(video)}>{video.title}</button>
    <div className="tt-meta">{video.category} · {video.date}{video.mock && ' · Demo'}</div>
    <button className="tt-fav" aria-label={library.favorites.includes(video.id) ? 'Remove favourite' : 'Add favourite'} aria-pressed={library.favorites.includes(video.id)} onClick={() => favorite(video.id)}>{library.favorites.includes(video.id) ? '♥' : '♡'}</button>
    {section.startsWith('Playlist: ') && <button className="tt-remove" onClick={()=>{const name=section.slice(10);update(s=>({...s,playlists:{...s.playlists,[name]:s.playlists[name].filter(id=>id!==video.id)}}));}}>Remove</button>}
  </article>;
  return <div className="tt-site">
    <header className="tt-header"><button className="tt-logo" onClick={() => {setSelected(null); setSection('Recently added'); setSearch(''); setCategory('All');}}><TigerMascot size={42}/><span>Tiger<b>Tube</b><small>Little moments, forever.</small></span></button>
      <form onSubmit={e => {e.preventDefault(); setSelected(null);}}><input aria-label="Search videos" placeholder="Search memories..." value={search} onChange={e => {setSearch(e.target.value); setSelected(null);}}/><button>Search</button></form>
      <button disabled={!videos.length} onClick={() => watch(videos[Math.floor(Math.random()*videos.length)])}>Random memory</button>
    </header>
    <div className="tt-layout"><aside className="tt-sidebar"><p>YOUR LIBRARY</p>{['Recently added','Continue watching','Favourites','Watch history'].map(item => <button key={item} className={section===item && !current ? 'pressed' : ''} onClick={() => {setSection(item); setSelected(null);}}>{item}</button>)}
      <p>PLAYLISTS</p>{Object.keys(library.playlists).map(name => <button key={name} onClick={() => {setSection('Playlist: '+name); setSelected(null);}}>{name}</button>)}
      <form onSubmit={e => {e.preventDefault(); const name = playlistName.trim(); if(name){update(s => ({...s, playlists:{...s.playlists,[name]:s.playlists[name] || []}})); setPlaylistName('');}}}><input aria-label="New playlist name" placeholder="New playlist" value={playlistName} onChange={e => setPlaylistName(e.target.value)}/><button>+</button></form>
      <button onClick={() => {setError('');setLoading(!videos.length);setRevision(v=>v+1);}}>Refresh library</button>
      <div className="tt-sidebar-cat"><TigerMascot pose="loaf" size={66}/></div>
    </aside><main className="tt-content">
      {error && videos.length > 0 && <p role="alert">{error}</p>}
      {loading ? <div className="tos-empty"><TigerMascot pose="walk" size={90}/><p>Tiger is fetching your memories…</p></div> : error && !videos.length ? <div className="tos-empty"><p>{error}</p><button onClick={() => {setError('');setLoading(!videos.length);setRevision(v=>v+1);}}>Try again</button></div> : current ? <div className={theatre ? 'tt-watch theatre' : 'tt-watch'}>
        <button onClick={() => setSelected(null)}>← Browse videos</button>
        <video key={current.id} ref={player} src={current.src} controls playsInline preload="metadata" onLoadedMetadata={e => {e.currentTarget.currentTime = Math.min(library.progress[current.id] || 0, Math.max(0,e.currentTarget.duration-0.1)); e.currentTarget.playbackRate=speed;}} onTimeUpdate={e => {const time=e.currentTarget.currentTime; if (Math.abs(time-(readState().progress[current.id] || 0)) >= 1) update(s=>({...s,progress:{...s.progress,[current.id]:time}}));}} onPause={e=>{const time=e.currentTarget.currentTime;update(s=>({...s,progress:{...s.progress,[current.id]:time}}));}} onEnded={()=>update(s=>({...s,progress:{...s.progress,[current.id]:0}}))} onError={()=>setPlayerError(true)}/>
        {playerError && <p role="alert">Tiger couldn&apos;t play this file. Its codec may be unsupported.</p>}
        <div className="tt-watch-controls"><button onClick={()=>setTheatre(v=>!v)}>{theatre?'Normal view':'Theatre mode'}</button><label>Speed <select value={speed} onChange={e=>{const value=Number(e.target.value);setSpeed(value);if(player.current)player.current.playbackRate=value;}}>{[.5,1,1.5,2].map(s=><option key={s} value={s}>{s}×</option>)}</select></label><button onClick={()=>player.current?.requestFullscreen().catch(()=>{})}>Fullscreen</button><button aria-pressed={library.favorites.includes(current.id)} onClick={()=>favorite(current.id)}>{library.favorites.includes(current.id)?'♥ Favourited':'♡ Favourite'}</button></div>
        <h1>{current.title}</h1><p>{current.category} · {current.date} {current.mock && '· Demo media'}</p><p>{current.description}</p>
        {Object.keys(library.playlists).length > 0 && <label>Add to playlist <select value="" onChange={e=>{const name=e.target.value;if(name)update(s=>({...s,playlists:{...s.playlists,[name]:[...new Set([...s.playlists[name],current.id])]}}));}}><option value="">Choose playlist</option>{Object.keys(library.playlists).map(name=><option key={name}>{name}</option>)}</select></label>}
        <div className="tt-watch-controls"><button onClick={()=>watch(videos[(videos.indexOf(current)+videos.length-1)%videos.length])}>← Previous</button><button onClick={()=>watch(videos[(videos.indexOf(current)+1)%videos.length])}>Next →</button></div><h2>Related memories</h2><div className="tt-grid">{videos.filter(v=>v.id!==current.id).map(card)}</div>
      </div> : <>
        {videos.some(v=>v.mock) && <div className="tt-demo">Demo library · Sample footage, not personal videos.</div>}
        <div className="tt-filters">{categories.map(c=><button key={c} className={category===c?'pressed':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {section==='Recently added' && !search && category==='All' && <div className="tt-recommend"><TigerMascot size={74}/><div><small>A LITTLE PICK FROM TIGER</small><h2>Tiger recommends</h2><p>Take a moment to revisit something lovely.</p></div>{videos.length>0 && <button onClick={()=>watch(videos[0])}>Watch now ▶</button>}</div>}
        <h1>{search ? 'Search results' : section}</h1>
        {filtered.length ? <div className="tt-grid">{filtered.map(card)}</div> : <div className="tos-empty"><TigerMascot pose="sleep" size={96}/><p>No memories here yet.</p></div>}
        {section.startsWith('Playlist: ') && <button onClick={()=>{const name=section.slice(10); update(s=>{const playlists={...s.playlists};delete playlists[name];return {...s,playlists};});setSection('Recently added');}}>Delete playlist</button>}
      </>}
    </main></div>
  </div>;
}

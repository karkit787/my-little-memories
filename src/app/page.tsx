'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Album } from '@/data/mockAlbums';
import { MediaAccessProvider, useMediaAccess } from '@/components/MediaAccessProvider';
import { getTimeOfDayFromHour } from '@/engine/palette';
import { InteractiveHitbox, TimeOfDay } from '@/engine/types';
import { MemoryRoomCanvas } from '@/components/MemoryRoomCanvas';
import { ScrapbookModal } from '@/components/ScrapbookModal';
import { TimeToggle } from '@/components/TimeToggle';
import { TigerOS, AppId } from '@/components/tigeros/TigerOS';
import { EnvironmentProvider, useEnvironment, clockParts } from '@/components/EnvironmentProvider';
import { MusicProvider } from '@/components/MusicProvider';
import { SpotifyProvider } from '@/components/spotify/SpotifyProvider';
import { BedroomMiniPlayer } from '@/components/tigeros/Tigerfy';
import { Perspective, ISO_SIZE } from '@/engine/world';
import { computeRoomGeometry, ROOM_SIZE } from '@/engine/geometry';

export default function HomePage() {
  return <EnvironmentProvider><MusicProvider><SpotifyProvider><MediaAccessProvider><Bedroom/></MediaAccessProvider></SpotifyProvider></MusicProvider></EnvironmentProvider>;
}
function Bedroom(){
  const {clock,now,hour,atmosphere,setClock,setTime}=useEnvironment();
  const { albums, authenticated, lock, refresh, checking, libraryError } = useMediaAccess();

  const [perspective,setPerspective] = useState<Perspective>("front");
  useEffect(()=>{ if(localStorage.getItem("bedroom-perspective")==="isometric") setPerspective("isometric"); },[]);
  const [shelfPage, setShelfPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(albums.length / 6));
  const visiblePage = Math.min(shelfPage, pageCount - 1);
  const [activeAlbum, setActiveAlbum] = useState<Album | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [inspectedNote, setInspectedNote] = useState<InteractiveHitbox | null>(null);
  const [showShelfIndex, setShowShelfIndex] = useState(false);
  const [computerOrigin, setComputerOrigin] = useState<DOMRect | null>(null);
  const [computerOpen, setComputerOpen] = useState(false);
  const [appRequest,setAppRequest]=useState<{id:AppId;seq:number}>();

  const effectiveTime = getTimeOfDayFromHour(hour);
  const changeTime=(mode:'auto'|TimeOfDay)=>{
    if(mode==='auto')setClock({mode:'real'});
    else setTime({morning:'06:30',afternoon:'12:00',sunset:'18:30',night:'00:00'}[mode]);
  };
  const openApp=(id:AppId)=>{
    const canvas=document.querySelector<HTMLCanvasElement>('canvas[aria-label="Little Memories interactive pixel-art bedroom with Tiger"]');
    if(!canvas)return;
    const rect=canvas.getBoundingClientRect(),monitor=canvas.dataset.monitor ? JSON.parse(canvas.dataset.monitor) : computeRoomGeometry().monitor;
    const size=canvas.dataset.perspective==='isometric'?ISO_SIZE:ROOM_SIZE;
    setComputerOrigin(new DOMRect(rect.left+(monitor.x+2)*rect.width/size.width,rect.top+(monitor.y+2)*rect.height/size.height,(monitor.width-4)*rect.width/size.width,(monitor.height-5)*rect.height/size.height));
    setAppRequest(prev=>({id,seq:(prev?.seq||0)+1}));setComputerOpen(true);
  };
  useEffect(()=>{
    if(!new URLSearchParams(location.search).has('spotify'))return;
    const frame=requestAnimationFrame(()=>openApp('music'));
    return()=>cancelAnimationFrame(frame);
    // Open Tigerfy after the OAuth redirect, once the bedroom canvas exists.
  },[]);

  const handleSelectAlbum = (album: Album, rect: DOMRect) => {
    setInspectedNote(null);
    setOriginRect(rect);
    setActiveAlbum(album);
  };

  return (
    <main className="bedroom-shell">
      {/* Subtle top HUD */}
      <header className="room-toolbar">
        <div className="flex items-center gap-3">
          <h1 className="font-pixel text-base sm:text-lg font-bold tracking-wide text-[#F7EFE2]">
            Little Memories
          </h1>
          <span className="room-interaction-hint font-pixel text-xs text-[#D4BEAA]">
            · Click an album on the shelves or pet Tiger
          </span>
        </div>

        <div className="room-controls">
          <select aria-label="Bedroom perspective" className="pixel-box-sm bg-[#F7EFE2] px-1 py-1 font-pixel text-xs" value={perspective} onChange={e=>{const next=e.target.value as Perspective;setPerspective(next);localStorage.setItem("bedroom-perspective",next);}}><option value="front">Front</option><option value="isometric">Isometric</option></select>
          <button
            type="button"
            onClick={() => setShowShelfIndex((v) => !v)}
            className="pixel-box-sm bg-[#F7EFE2]/95 px-2.5 py-1 font-pixel text-[11px] text-[#261A16] hover:bg-[#EADBC8] cursor-pointer"
          >
            {showShelfIndex ? 'Hide Index' : 'Albums'}
          </button>
          <div className="room-time-desktop"><TimeToggle mode={clock.mode==='real'?'auto':effectiveTime} activeTime={effectiveTime} onChange={changeTime}/></div>
          <details className="room-time"><summary>Time</summary><TimeToggle
            mode={clock.mode==='real'?'auto':effectiveTime}
            activeTime={effectiveTime}
            onChange={changeTime}
          /></details>
          <button className="pixel-box-sm bg-[#F7EFE2] px-2 py-1 font-pixel text-xs" onClick={()=>openApp('atmosphere')}>Weather</button>
          <button className="pixel-box-sm bg-[#F7EFE2] min-w-[60px] px-2 py-1 font-pixel text-xs font-bold tabular-nums" onClick={()=>openApp('clock')}>{clockParts(now,clock.timezone).time}</button>
        </div>
      </header>
      <details className="room-about">
        <summary>About</summary>
        <section>
          <h2>Little Memories</h2>
          <p>A cozy personal pixel-art bedroom and digital scrapbook for two authorised users. Explore the room, pet Tiger and enjoy music. Private photographs and videos are streamed from configured Google Drive folders using read-only access. Albums and videos are accessible to visitors.</p>
          <nav aria-label="Legal information"><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a></nav>
          {authenticated && <button type="button" onClick={() => void lock()}>Lock configuration diagnostics</button>}
        </section>
      </details>

      {/* Accessible / Quick-Jump Shelf Index */}
      <AnimatePresence>
        {showShelfIndex && (
          <motion.nav
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            aria-label="Album shelf index"
            className="room-shelf-index pixel-box-sm flex flex-wrap items-center gap-2 bg-[#F7EFE2] px-3 py-2"
          >
            <button disabled={checking} onClick={() => void refresh()}>Refresh library</button>
            {checking && <span>Checking library…</span>}
            {libraryError && <p role="alert">{libraryError}</p>}
            {!checking && !libraryError && !albums.length && <p>No album folders yet.</p>}
            {albums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  handleSelectAlbum(album, rect);
                  setShowShelfIndex(false);
                }}
                className="flex items-center gap-1.5 border border-[#261A16] bg-[#FFF8EC] px-2 py-1 font-pixel text-xs text-[#261A16] hover:bg-[#EADBC8] cursor-pointer"
              >
                <span
                  className="inline-block h-2.5 w-2.5 border border-[#261A16]"
                  style={{ backgroundColor: album.coverColor }}
                />
                <span>{album.title}</span>
                <span className="text-[10px] text-[#7B523B]">{album.dateRange && `(${album.dateRange})`}</span>
              </button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* The Memory Room Canvas */}
      <MemoryRoomCanvas
        perspective={perspective}
        albums={albums.slice(visiblePage * 6, visiblePage * 6 + 6)}
        timeOfDay={effectiveTime}
        hour={hour}
        atmosphere={atmosphere}
        hidden={computerOpen}
        openingAlbumId={activeAlbum?.id ?? null}
        onSelectAlbum={handleSelectAlbum}
        onInspectObject={(hb) => setInspectedNote(hb)}
        onUseComputer={(rect) => { setComputerOrigin(rect); setComputerOpen(true); }}
      />
      {pageCount > 1 && <nav className="shelf-pagination pixel-box-sm" aria-label="Bookshelf pages"><button aria-label="Previous shelf" disabled={visiblePage === 0} onClick={() => setShelfPage(visiblePage - 1)}>←</button><span>Shelf {visiblePage + 1} / {pageCount}</span><button aria-label="Next shelf" disabled={visiblePage === pageCount - 1} onClick={() => setShelfPage(visiblePage + 1)}>→</button></nav>}
      <BedroomMiniPlayer onOpen={()=>openApp('music')}/>

      {computerOrigin && (
        <TigerOS open={computerOpen} origin={computerOrigin} request={appRequest}
          onExit={() => { setComputerOpen(false); document.querySelector<HTMLCanvasElement>('canvas[aria-label="Little Memories interactive pixel-art bedroom with Tiger"]')?.focus(); }} onAlbum={handleSelectAlbum} />
      )}

      {/* Cozy object inspection toast (e.g. Mochi the cat or Vintage Camera) */}
      <AnimatePresence>
        {inspectedNote && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="room-note pixel-box-sm fixed z-30 flex items-center gap-3 bg-[#F7EFE2] px-3.5 py-2"
          >
            <div>
              <p className="font-pixel text-xs font-semibold text-[#261A16]">
                {inspectedNote.label}
              </p>
              {inspectedNote.subtitle && (
                <p className="font-hand text-base leading-none text-[#5A3A29]">
                  {inspectedNote.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspectedNote(null)}
              className="font-pixel text-xs text-[#7B523B] hover:text-[#261A16] cursor-pointer"
              aria-label="Dismiss note"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tactile Scrapbook Modal */}
      <ScrapbookModal
        album={albums.find(album => album.id === activeAlbum?.id) ?? null}
        originRect={originRect}
        onClose={() => setActiveAlbum(null)}
      />
    </main>
  );
}


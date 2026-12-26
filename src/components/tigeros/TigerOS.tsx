'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlbumsApp, OpenAlbum } from './AlbumsApp';
import { PixelIcon, TigerMascot, Wallpaper, IconName } from './PixelArt';
import { TigerNet } from './TigerNet';
import { TigerTube } from './TigerTube';
import { Tigerfy, SpotifyCompactPlayer } from './Tigerfy';
import { AtmosphereApp, DateTimeApp } from './EnvironmentApps';
import { clockParts, useEnvironment } from '../EnvironmentProvider';
import './tigeros.css';

const APPS = {
  browser: { title: 'TigerNet', width: 850, height: 610 },
  tube: { title: 'TigerTube', width: 940, height: 680 },
  albums: { title: 'Photo Albums', width: 660, height: 480 },
  music: { title: 'Tigerfy', width: 610, height: 700 },
  atmosphere: { title: 'Atmosphere Settings', width: 550, height: 700 },
  clock: { title: 'Date and Time', width: 440, height: 520 },
  trash: { title: 'Recycle Bin', width: 440, height: 330 },
} as const;
export type AppId = keyof typeof APPS;
type WindowState = { id: AppId; x: number; y: number; w: number; h: number; z: number; minimized: boolean; maximized: boolean; closed: boolean };
const appIds = Object.keys(APPS) as AppId[];
const TASKBAR = 46;
function fit(w: WindowState, width: number, height: number): WindowState {
  const ww = Math.min(w.w, width), hh = Math.min(w.h, height);
  return { ...w, w: ww, h: hh, x: Math.max(0, Math.min(w.x, width - ww)), y: Math.max(0, Math.min(w.y, height - hh)) };
}

export function TigerOS({ open, origin, onExit, onAlbum, request }: { open: boolean; origin: DOMRect; onExit: () => void; onAlbum: OpenAlbum; request?:{id:AppId;seq:number} }) {
  const reducedMotion = useReducedMotion();
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [selected, setSelected] = useState<IconName | null>(null);
  const [menu, setMenu] = useState(false);
  const [recent, setRecent] = useState<AppId[]>([]);
  const {clock,now}=useEnvironment();
  const [visible, setVisible] = useState(open);
  const [viewport, setViewport] = useState(() => ({ w: typeof window === 'undefined' ? 1 : innerWidth, h: typeof window === 'undefined' ? 1 : Math.max(1, innerHeight - TASKBAR), taskbarHeight: TASKBAR }));
  const desktop = useRef<HTMLDivElement>(null);
  const z = useRef(1);
  useEffect(() => {
    if (open) desktop.current?.focus();
  }, [open]);
  useEffect(() => {
    const resize = () => {
      const w = desktop.current?.clientWidth || innerWidth;
      const taskbar = desktop.current?.querySelector<HTMLElement>(".tos-taskbar");
      const h = Math.max(1, (desktop.current?.clientHeight || innerHeight) - (taskbar?.offsetHeight || TASKBAR));
      setViewport({ w, h, taskbarHeight: taskbar?.offsetHeight || TASKBAR });
      setWindows(prev => prev.map(item => fit(item, w, h)));
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (desktop.current) observer.observe(desktop.current);
    return () => observer.disconnect();
  }, []);
  const launch = (id: AppId) => {
    const layer = ++z.current;
    setWindows(prev => {
      const existing = prev.find(w => w.id === id);
      if (existing) return prev.map(w => w.id === id ? { ...w, z: layer, minimized: false, closed: false } : w);
      const app = APPS[id];
      return [...prev, fit({ id, x: Math.max(0, (viewport.w - app.width)/2 + prev.length*18), y: Math.max(0, (viewport.h-app.height)/2), w: app.width, h: app.height, z: layer, minimized: false, maximized: false, closed: false }, viewport.w, viewport.h)];
    });
    setRecent(prev => [id, ...prev.filter(item => item !== id)].slice(0, 4));
    setMenu(false);
  };
  const change = (id: AppId, patch: Partial<WindowState>) => setWindows(prev => prev.map(w => w.id === id ? { ...w, ...patch } : w));
  const handledRequest=useRef(0);
  useEffect(()=>{
    if(!request||handledRequest.current===request.seq)return;
    const frame=requestAnimationFrame(()=>{handledRequest.current=request.seq;launch(request.id);});
    return()=>cancelAnimationFrame(frame);
  });
  const focus = (id: AppId) => change(id, { z: ++z.current });
  const exit = () => { setMenu(false); onExit(); };
  const active = windows.filter(w => !w.closed && !w.minimized).sort((a,b) => b.z-a.z)[0]?.id;
  const gesture = (e: PointerEvent<HTMLElement>, win: WindowState, resize: boolean) => {
    if (viewport.w < 650 || viewport.h < 420 || win.maximized || e.button !== 0) return;
    e.preventDefault();
    const target = e.currentTarget, startX = e.clientX, startY = e.clientY;
    target.setPointerCapture(e.pointerId);
    const move = (event: globalThis.PointerEvent) => {
      const dx = event.clientX-startX, dy = event.clientY-startY;
      const { x, y, w, h } = fit(resize ? { ...win, w: Math.max(300, win.w+dx), h: Math.max(220, win.h+dy) } : { ...win, x: win.x+dx, y: win.y+dy }, viewport.w, viewport.h);
      change(win.id, { x, y, w, h });
    };
    const end = () => { target.removeEventListener('pointermove', move); target.removeEventListener('lostpointercapture', end); };
    target.addEventListener('pointermove', move);
    target.addEventListener('lostpointercapture', end);
  };
  const screenW = Math.max(1, viewport.w), screenH = viewport.h + viewport.taskbarHeight;
  const collapsed = { x: origin.left, y: origin.top, scaleX: origin.width/screenW, scaleY: origin.height/screenH, opacity: 0.85 };
  return <motion.div ref={desktop} className="tos" role="region" aria-label="TigerOS desktop" tabIndex={-1}
    initial={collapsed} animate={open ? { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 } : collapsed}
    transition={{ duration: reducedMotion ? 0 : .55, ease: [0.22, 1, 0.36, 1] }}
    onAnimationStart={() => { if (open) setVisible(true); }}
    onAnimationComplete={() => setVisible(open)}
    style={{ visibility: open || visible ? 'visible' : 'hidden', pointerEvents: open ? 'auto' : 'none' }}
    inert={!open} onKeyDown={e => {
      if (e.key === 'Escape' && menu) setMenu(false);
      if (e.key === 'Tab') {
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, a[href], video[controls]')].filter(item => item.getClientRects().length > 0);
        if (!items.length) return;
        if (e.shiftKey && (document.activeElement === items[0] || document.activeElement === e.currentTarget)) { e.preventDefault(); items.at(-1)?.focus(); }
        else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
      }
    }}>
    <motion.div className="tos-screen-glow" initial={{ opacity: .65 }} animate={{ opacity: open ? 0 : .45 }} transition={{ duration: reducedMotion ? 0 : .55 }} aria-hidden="true"/>
    <Wallpaper/>
    <div className="tos-wall-mascot"><TigerMascot size={92}/></div>
    <div className="tos-desktop-icons">
      {([...appIds, 'exit'] as IconName[]).map(id => <button key={id} className={selected === id ? 'selected' : ''} onFocus={() => setSelected(id)} onClick={() => { setSelected(id); if (id === 'exit') exit(); else launch(id); }}>
        <PixelIcon name={id}/><span>{id === 'exit' ? 'Return to Bedroom' : APPS[id].title}</span>
      </button>)}
    </div>
    <div className="tos-desktop-mark"><b>TigerOS</b><span>Little Memories · Personal edition</span></div>
    {windows.map(win => <section key={win.id} className={`tos-window ${active === win.id ? 'active' : ''}`} aria-label={APPS[win.id].title}
      onPointerDown={() => focus(win.id)} style={{ display: win.closed || win.minimized ? 'none' : 'flex', zIndex: win.z, left: (viewport.w < 650 || viewport.h < 420 || win.maximized) ? 0 : win.x, top: (viewport.w < 650 || viewport.h < 420 || win.maximized) ? 0 : win.y, width: (viewport.w < 650 || viewport.h < 420 || win.maximized) ? viewport.w : win.w, height: (viewport.w < 650 || viewport.h < 420 || win.maximized) ? viewport.h : win.h }}>
      <header className="tos-titlebar" onPointerDown={e => gesture(e, win, false)} onDoubleClick={() => change(win.id, { maximized: !win.maximized })}>
        <PixelIcon name={win.id} size={20}/><strong>{APPS[win.id].title}</strong><div className="tos-window-controls" onPointerDown={e => e.stopPropagation()}>
          <button aria-label="Minimize" onClick={() => change(win.id, { minimized: true })}>_</button>
          <button aria-label={win.maximized ? 'Restore size' : 'Maximize'} onClick={() => change(win.id, { maximized: !win.maximized })}>{win.maximized ? '▣' : '□'}</button>
          <button aria-label="Close" onClick={() => change(win.id, { closed: true })}>×</button>
        </div>
      </header>
      <div className="tos-window-body">
        {win.id === 'browser' && <TigerNet onAlbum={onAlbum} visible={open && !win.minimized && !win.closed}/>}
        {win.id === 'tube' && <TigerTube visible={open && !win.minimized && !win.closed}/>}
        {win.id === 'albums' && <AlbumsApp onAlbum={onAlbum}/>}
        {win.id === 'music' && <Tigerfy visible={open&&!win.closed&&!win.minimized&&active==='music'}/>}
        {win.id === 'atmosphere' && <AtmosphereApp visible={open&&!win.closed&&!win.minimized}/>}
        {win.id === 'clock' && <DateTimeApp/>}
        {win.id === 'trash' && <div className="tos-empty"><PixelIcon name="trash" size={70}/><h2>The bin is empty</h2><p>All your little memories are safe.</p></div>}
      </div>
      {!win.maximized && <div className="tos-resize" onPointerDown={e => gesture(e, win, true)} aria-hidden="true"/>}
    </section>)}
    {menu && <nav className="tos-start-menu" aria-label="Start menu"><div className="tos-menu-brand"><TigerMascot size={52}/><div><b>TigerOS</b><small>Welcome home</small></div></div>
      <small>Applications</small>{appIds.map(id => <button key={id} onClick={() => launch(id)}><PixelIcon name={id} size={24}/>{APPS[id].title}</button>)}
      {recent.length > 0 && <><small>Recently opened</small>{recent.map(id => <button key={id} onClick={() => launch(id)}>{APPS[id].title}</button>)}</>}
      <button onClick={exit}><PixelIcon name="exit" size={24}/>Return to Bedroom</button>
    </nav>}
    <footer className="tos-taskbar"><button className="tos-start" aria-expanded={menu} onClick={() => setMenu(v => !v)}><TigerMascot size={32}/> Start</button>
      <div className="tos-tasks">{windows.filter(w => !w.closed).map(w => <button key={w.id} className={active === w.id ? 'pressed' : ''} onClick={() => active === w.id ? change(w.id, { minimized: true }) : launch(w.id)}><PixelIcon name={w.id} size={20}/><span>{APPS[w.id].title}</span></button>)}</div>
      <SpotifyCompactPlayer collapsed onOpen={()=>launch('music')}/>
      <div className="tos-tray"><button aria-label="Return to Bedroom" onClick={exit}><PixelIcon name="exit" size={22}/></button><button aria-label="Date and Time settings" onClick={()=>launch('clock')}><time>{clockParts(now,clock.timezone).time}</time></button></div>
    </footer>
  </motion.div>;
}

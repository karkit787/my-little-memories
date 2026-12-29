'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ISO_SIZE, renderIsometric } from '@/engine/isometric';
import { Perspective, projectIso, tigerRoomPoint } from '@/engine/world';
import { characterPlacement, characterNavigationOrigin, commandCharacter, createCharacterState, DEFAULT_AVATAR_PREFERENCES, resumeCharacter, suspendCharacter, updateCharacter, updateTigerWithCharacter, type AvatarCommand, type AvatarPreferences } from '@/engine/avatarCharacter';
import { avatarFloorFromScreen, avatarFrontPoint } from '@/engine/avatarNavigation';
import { avatarArtworkMask } from '@/engine/avatarArtwork';
import { Album } from '@/data/mockAlbums';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialParticles, spawnHearts, updateParticles } from '@/engine/particles';
import {
  buildAlbumVisuals,
  DESKTOP_SIZE,
  renderMemoryRoom,
  renderRoomScenery,
} from '@/engine/roomScene';
import {
  createInitialTigerState,
  DebugTraversal,
  getTigerProjectedPaw,
  setDebugTraversalSnapshot,
  triggerTigerPet,
  triggerDebugTraversal,
  updateTigerState,
} from '@/engine/tigerFsm';
import { InteractiveHitbox, TimeOfDay } from '@/engine/types';
import { PixelTooltip } from './PixelTooltip';
import { AtmosphereController, AtmosphereSettings } from '@/engine/atmosphere';
import { FRONT_ROOM_BACKING_SCALE } from '@/engine/tigerScale';

interface MemoryRoomCanvasProps {
  perspective: Perspective;
  albums: Album[];
  timeOfDay: TimeOfDay;
  hour:number;
  atmosphere:AtmosphereSettings;
  hidden?:boolean;
  openingAlbumId: string | null;
  onSelectAlbum: (album: Album, originRect: DOMRect) => void;
  onInspectObject?: (hitbox: InteractiveHitbox) => void;
  onUseComputer?: (rect: DOMRect) => void;
}

export function MemoryRoomCanvas({
  perspective,
  albums,
  timeOfDay,
  hour,
  atmosphere,
  hidden = false,
  openingAlbumId,
  onSelectAlbum,
  onInspectObject,
  onUseComputer,
}: MemoryRoomCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxesRef = useRef<InteractiveHitbox[]>([]);
  const particlesRef = useRef(createInitialParticles());
  const tigerRef = useRef(createInitialTigerState(computeRoomGeometry()));
  const avatarRef=useRef(createCharacterState());
  const avatarPlacementRef=useRef<ReturnType<typeof characterPlacement>|null>(null);
  const [avatarPrefs,setAvatarPrefs]=useState<AvatarPreferences>(()=>{
    if(typeof window==='undefined')return DEFAULT_AVATAR_PREFERENCES;
    try {
      const saved=JSON.parse(localStorage.getItem('little-memories-avatar')??'null');
      return {visible:typeof saved?.visible==='boolean'?saved.visible:true,mode:['autonomous','manual','hybrid'].includes(saved?.mode)?saved.mode:'hybrid',resumeAfterMs:[15000,30000,60000].includes(saved?.resumeAfterMs)?saved.resumeAfterMs:30000};
    }catch{return DEFAULT_AVATAR_PREFERENCES;}
  });
  const avatarPrefsRef=useRef(avatarPrefs);
  const [avatarMenu,setAvatarMenu]=useState(false);
  const [avatarNotice,setAvatarNotice]=useState('');
  useEffect(()=>{if(!avatarPrefs.visible&&avatarPrefsRef.current.visible)suspendCharacter(avatarRef.current);avatarPrefsRef.current=avatarPrefs;try{localStorage.setItem('little-memories-avatar',JSON.stringify(avatarPrefs));}catch{}},[avatarPrefs]);
  const debugQueryHandledRef = useRef(false);
  const [showDebug, setShowDebug] = useState(
    () => process.env.NODE_ENV !== 'production' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1'
  );

  const viewportRef = useRef<HTMLDivElement>(null);
  const sceneryRef = useRef<HTMLCanvasElement>(null);
  const camera = useRef({ width: 0, height: 0, scale: 1, x: 0, y: 0, targetX: 0, focusX: 125 });
  const drag = useRef<{ id: number; startX: number; targetX: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [following, setFollowing] = useState(false);
  const followRef = useRef(false);
  const [canPan, setCanPan] = useState(false);
  const [isoZoom, setIsoZoom] = useState(false);
  const [showIsoZoom, setShowIsoZoom] = useState(false);
  const [hoveredHitbox, setHoveredHitbox] = useState<InteractiveHitbox | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (process.env.NODE_ENV !== 'production' && new URLSearchParams(window.location.search).has('progress'))
    )
  );

  const baseSize = perspective === "isometric" ? ISO_SIZE : DESKTOP_SIZE;
  const albumVisuals = useMemo(() => buildAlbumVisuals(albums), [albums]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const updateLayout = () => {
      const { width, height } = viewport.getBoundingClientRect();
      if (!width || !height) return;
      const c = camera.current;
      const center = c.width && c.width < baseSize.width * c.scale
        ? (c.width / 2 - c.x) / c.scale : perspective === "isometric" ? baseSize.width / 2 : c.focusX;
      const isoFit = Math.min(width / baseSize.width, Math.max(1, height - 110) / baseSize.height);
      const zoomAvailable = width < 760 && height > width;
      setShowIsoZoom(zoomAvailable);
      const scale = perspective === "isometric" ? (isoZoom && zoomAvailable ? Math.min(isoFit * 1.7, (height - 110) / baseSize.height) : isoFit) : width < height ? height / baseSize.height
        : Math.min(width / baseSize.width, height / baseSize.height);
      const worldWidth = baseSize.width * scale;
      const x = worldWidth > width
        ? Math.max(width - worldWidth, Math.min(0, width / 2 - center * scale))
        : (width - worldWidth) / 2;
      Object.assign(c, { width, height, scale, x, targetX: x, focusX: center, y: (height - baseSize.height * scale) / 2 });
      setCanPan(worldWidth > width + 1);
    };
    const observer = new ResizeObserver(updateLayout);
    observer.observe(viewport);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    motionQuery.addEventListener('change', onMotionChange);

    updateLayout();
    const onKeyDown = (e: KeyboardEvent) => {
      if (process.env.NODE_ENV === 'production') return;
      if (e.key === 'd' || e.key === 'D') {
        setShowDebug((v) => !v);
        return;
      }
      const actions: Record<string, DebugTraversal> = {
        '1': 'floor-to-chair',
        '2': 'chair-to-desktop',
        '3': 'desktop-to-chair',
        '4': 'chair-to-floor',
        '5': 'walk-behind-chair',
      };
      const action = actions[e.key];
      if (action) triggerDebugTraversal(tigerRef.current, action, computeRoomGeometry());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, [baseSize, perspective, isoZoom]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || debugQueryHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action') as DebugTraversal | null;
    const validActions: DebugTraversal[] = [
      'floor-to-chair',
      'chair-to-desktop',
      'desktop-to-chair',
      'chair-to-floor',
      'walk-behind-chair',
    ];
    if (action && validActions.includes(action)) {
      const progress = params.get('progress');
      if (progress === null) {
        triggerDebugTraversal(tigerRef.current, action, computeRoomGeometry());
      } else {
        setDebugTraversalSnapshot(
          tigerRef.current,
          action,
          Number.parseFloat(progress),
          computeRoomGeometry()
        );
      }
    }
    const pose = params.get('pose');
    // A frozen, development-only pose makes support and occlusion inspection repeatable.
    if (params.has('progress') && (pose === 'sit' || pose === 'humanSit' || pose === 'walk' || pose === 'loaf')) {
      tigerRef.current.pose = pose;
    }
    debugQueryHandledRef.current = true;
  }, []);


  const elapsedMsRef = useRef(0);
  const atmosphereRef = useRef(new AtmosphereController());
  const renderStateRef = useRef({
    perspective,
    timeOfDay,
    hour,
    atmosphere,
    hidden,
    albumVisuals,
    hoveredId: hoveredHitbox?.id ?? null,
    openingId: openingAlbumId,
    reducedMotion,
    showDebug,
  });

  useEffect(() => {
    renderStateRef.current = {
      perspective,
    timeOfDay,
      hour,
      atmosphere,
      hidden,
      albumVisuals,
      hoveredId: hoveredHitbox?.id ?? null,
      openingId: openingAlbumId,
      reducedMotion,
      showDebug,
    };
  }, [perspective, timeOfDay, hour, atmosphere, hidden, albumVisuals, hoveredHitbox, openingAlbumId, reducedMotion, showDebug]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(now - lastTime, 100));
      lastTime = now;

      const state = renderStateRef.current;
      const baseSize = state.perspective === "isometric" ? ISO_SIZE : DESKTOP_SIZE;
      if(state.hidden || document.hidden) { rafId=requestAnimationFrame(frame); return; }
      const backing=state.perspective==='front'?FRONT_ROOM_BACKING_SCALE:1;
      ctx.setTransform(backing,0,0,backing,0,0);
      ctx.imageSmoothingEnabled = false;

      const geo = computeRoomGeometry();
      const motionReduced=state.reducedMotion||state.atmosphere.reducedMotion;
      if (!motionReduced) {
        elapsedMsRef.current += dt;
        updateParticles(particlesRef.current, dt, 158);
        const avatar=avatarRef.current, prefs=avatarPrefsRef.current;
        updateTigerWithCharacter(tigerRef.current,avatar,prefs,dt,geo,{hour:state.hour,weather:state.atmosphere.weather});
        updateCharacter(avatar,dt,tigerRef.current,prefs,{hour:state.hour,weather:state.atmosphere.weather});
      } else if(avatarPrefsRef.current.visible && avatarRef.current.manualRemainingMs>0) {
        if(avatarRef.current.request?.command==='lapTiger'&&avatarRef.current.action==='sitTiger')updateTigerState(tigerRef.current,dt,geo);
        updateCharacter(avatarRef.current,dt,tigerRef.current,{...avatarPrefsRef.current,mode:'manual'},{hour:state.hour,weather:state.atmosphere.weather});
      }
      const environment=atmosphereRef.current.update(state.hour,{...state.atmosphere,reducedMotion:motionReduced},dt,elapsedMsRef.current);

      const c = camera.current;
      if (followRef.current && c.width < baseSize.width * c.scale) {
        const cat = tigerRoomPoint(tigerRef.current);
        const focusX = state.perspective === "isometric" ? projectIso(cat.x,cat.depth,cat.elevation).x : tigerRef.current.worldX;
        c.targetX = Math.max(c.width - baseSize.width * c.scale, Math.min(0, c.width / 2 - focusX * c.scale));
      }
      c.x += (c.targetX - c.x) * (motionReduced ? 1 : Math.min(1, dt / 55));
      canvas.style.width = `${baseSize.width * c.scale}px`;
      canvas.style.height = `${baseSize.height * c.scale}px`;
      canvas.style.left = `${c.x}px`;
      canvas.style.top = `${c.y}px`;
      const scenery = sceneryRef.current;
      if (scenery) scenery.style.display = state.perspective === "isometric" ? "none" : "";
      if (scenery && state.perspective === "front" && c.width && c.height && (c.width > baseSize.width * c.scale + 1 || c.height > baseSize.height * c.scale + 1)) {
        const w = Math.ceil(c.width / c.scale);
        const h = Math.ceil(c.height / c.scale);
        scenery.style.width = `${w * c.scale}px`;
        scenery.style.height = `${h * c.scale}px`;
        if (scenery.width !== w) scenery.width = w;
        if (scenery.height !== h) scenery.height = h;
        const background = scenery.getContext('2d');
        if (background) renderRoomScenery(background, w, h, Math.round(c.x / c.scale), Math.round(c.y / c.scale), environment);
      }

      const avatar=avatarRef.current, prefs=avatarPrefsRef.current;
      const artwork=prefs.visible?characterPlacement(avatar,state.perspective,motionReduced):undefined;
      avatarPlacementRef.current=artwork??null;
      hitboxesRef.current = (state.perspective === "isometric" ? renderIsometric : renderMemoryRoom)(ctx, {
        timeOfDay: state.timeOfDay,
        environment,
        albums: state.albumVisuals,
        hoveredId: state.hoveredId,
        openingId: state.openingId,
        particles: particlesRef.current,
        tiger: tigerRef.current,
        elapsedMs: elapsedMsRef.current,
        showDebug: state.showDebug,
        avatarArtwork: artwork,
        showTiger: !prefs.visible||avatar.action!=='lapTiger',
      });

      if(prefs.visible&&avatar.destination&&avatar.request?.manual){
        const target=state.perspective==='isometric'?projectIso(avatar.destination.x,avatar.destination.depth):{x:avatarFrontPoint(avatar.destination).x,y:avatarFrontPoint(avatar.destination).depth};
        ctx.save();ctx.strokeStyle='#e6cf9a';ctx.globalAlpha=.8;ctx.beginPath();ctx.ellipse(target.x,target.y,5,2,0,0,Math.PI*2);ctx.stroke();ctx.restore();
      }
      if(process.env.NODE_ENV!=='production')canvas.dataset.avatar=JSON.stringify({position:avatar.position,action:avatar.action,support:avatar.support,destination:avatar.destination,mode:prefs.mode,visible:prefs.visible,elapsedMs:avatar.elapsedMs,tigerHold:avatar.tigerHold});
      const monitor = hitboxesRef.current.find(h => h.id === "computer-monitor");
      if (monitor) canvas.dataset.monitor = JSON.stringify(state.perspective === "front" ? geo.monitor : monitor);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * baseSize.width;
    const y = ((clientY - rect.top) / rect.height) * baseSize.height;
    return { x, y, rect };
  };

  const findHitboxAt = (cx: number, cy: number): InteractiveHitbox | null => {
    for (const hb of hitboxesRef.current) {
      if (
        cx >= hb.x &&
        cx <= hb.x + hb.width &&
        cy >= hb.y &&
        cy <= hb.y + hb.height
      ) {
        const contains = (points: { x: number; y: number }[]) => points.reduce((inside, a, i) => {
          const b = points[(i + 1) % points.length];
          return ((a.y > cy) !== (b.y > cy)) && cx < (b.x-a.x)*(cy-a.y)/(b.y-a.y)+a.x ? !inside : inside;
        }, false);
        if (hb.polygon && !contains(hb.polygon)) continue;
        if(hb.id==='personal-avatar'){
          const placement=avatarPlacementRef.current;if(!placement)continue;
          const q=perspective==='isometric'?projectIso(placement.roomPosition.x,placement.roomPosition.depth,placement.roomPosition.elevation):{x:placement.frontPosition.x,y:placement.frontPosition.depth-placement.frontPosition.elevation};
          const x=Math.floor(cx-Math.round(q.x-placement.anchor.x)),y=Math.floor(cy-Math.round(q.y-placement.anchor.y));
          if(!avatarArtworkMask(placement.sprite).some(span=>span.y===y&&x>=span.from&&x<span.to))continue;
        }
        if (hb.occludedBy?.some(contains)) continue;
        return hb;
      }
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.id === e.pointerId) {
      const delta = e.clientX - drag.current.startX;
      if (Math.abs(delta) > 6) drag.current.moved = true;
      if (drag.current.moved) {
        const c = camera.current;
        c.targetX = Math.max(c.width - baseSize.width * c.scale, Math.min(0, drag.current.targetX + delta));
        followRef.current = false;
        setFollowing(false);
        handlePointerLeave();
        return;
      }
    }
    const coords = getCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;
    const hit = findHitboxAt(coords.x, coords.y);
    setHoveredHitbox(hit);

    if (hit) {
      const screenX =
        coords.rect.left + ((hit.x + hit.width / 2) / baseSize.width) * coords.rect.width;
      const screenY = coords.rect.top + (hit.y / baseSize.height) * coords.rect.height;
      setTooltipPos({ x: screenX, y: screenY });
    } else {
      setTooltipPos(null);
    }
  };

  const handlePointerLeave = () => {
    setHoveredHitbox(null);
    setTooltipPos(null);
  };

  const activateAt = (clientX: number, clientY: number) => {
    const coords = getCanvasCoords(clientX, clientY);
    if (!coords) return;
    const hit = findHitboxAt(coords.x, coords.y);
    if (!hit) {
      if(avatarPrefsRef.current.mode!=='autonomous'){
        const target=avatarFloorFromScreen(coords.x,coords.y,perspective);
        if(target)commandCharacter(avatarRef.current,'walk',tigerRef.current,avatarPrefsRef.current,target);
      }
      setAvatarMenu(false);return;
    }
    if(hit.id==='personal-avatar'){setAvatarMenu(value=>!value);return;}
    if (hit.id === 'computer-monitor') {
      openComputer();
    } else if (hit.kind === 'album') {
      const album = albums.find((a) => a.id === hit.id);
      if (album) {
        const originRect = new DOMRect(
          coords.rect.left + (hit.x / baseSize.width) * coords.rect.width,
          coords.rect.top + (hit.y / baseSize.height) * coords.rect.height,
          (hit.width / baseSize.width) * coords.rect.width,
          (hit.height / baseSize.height) * coords.rect.height
        );
        setHoveredHitbox(null);
        setTooltipPos(null);
        onSelectAlbum(album, originRect);
      }
    } else if (hit.kind === 'cat') {
      triggerTigerPet(tigerRef.current);
      if (canPan) { followRef.current = true; setFollowing(true); }
      const paw = getTigerProjectedPaw(tigerRef.current);
      spawnHearts(particlesRef.current, paw.x - 3, paw.y - 22);
      if (onInspectObject) {
        onInspectObject({
          ...hit,
          subtitle: 'Purring happily!',
        });
      }
    } else if (onInspectObject) {
      onInspectObject(hit);
    }
  };

  const issueAvatarCommand=(command:AvatarCommand)=>{
    if(commandCharacter(avatarRef.current,command,tigerRef.current,avatarPrefsRef.current)){setAvatarMenu(false);setAvatarNotice('');}
    else setAvatarNotice('No clear route right now. Try again shortly.');
  };
  const openComputer = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const monitor = perspective === "isometric" ? hitboxesRef.current.find(h => h.id === "computer-monitor") ?? computeRoomGeometry().monitor : computeRoomGeometry().monitor;
    setHoveredHitbox(null);
    setTooltipPos(null);
    onUseComputer?.(new DOMRect(
      rect.left + (monitor.x + 2) * rect.width / baseSize.width,
      rect.top + (monitor.y + 2) * rect.height / baseSize.height,
      (monitor.width - 4) * rect.width / baseSize.width,
      (monitor.height - 5) * rect.height / baseSize.height
    ));
  };

  return (
    <div ref={viewportRef} className={`room-viewport room-${perspective}`}>
      <canvas ref={sceneryRef} className="room-scenery pixel-canvas" aria-hidden="true" />
      <div className="absolute inset-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-perspective={perspective}
          data-logical-width={baseSize.width}
          data-logical-height={baseSize.height}
          width={baseSize.width*(perspective==='front'?FRONT_ROOM_BACKING_SCALE:1)}
          height={baseSize.height*(perspective==='front'?FRONT_ROOM_BACKING_SCALE:1)}
          onPointerDown={(e) => {
            suppressClick.current = false;
            if (!canPan || !e.isPrimary || e.button !== 0) return;
            drag.current = { id: e.pointerId, startX: e.clientX, targetX: camera.current.targetX, moved: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const moved = drag.current?.id === e.pointerId && drag.current.moved;
            drag.current = null;
            if (e.pointerType === "touch" && e.isPrimary) {
              suppressClick.current = true;
              if (!moved) activateAt(e.clientX, e.clientY);
            } else {
              suppressClick.current = moved;
            }
          }}
          onPointerCancel={() => { drag.current = null; suppressClick.current = true; }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={(e) => {
            if (suppressClick.current) { suppressClick.current = false; return; }
            activateAt(e.clientX, e.clientY);
          }}
          style={{ touchAction: canPan ? "pan-y pinch-zoom" : "auto" }}
          className={`pixel-canvas absolute block select-none max-w-none ${
            hoveredHitbox ? 'cursor-pointer' : 'cursor-default'
          }`}
          aria-label="Little Memories interactive pixel-art bedroom with Tiger"
          tabIndex={0}
          onKeyDown={(event) => {
            const key=event.key.toLowerCase(),prefs=avatarPrefsRef.current;
            if(prefs.visible&&prefs.mode!=='autonomous'&&['w','a','s','d'].includes(key)){
              event.preventDefault();event.stopPropagation();
              const position=characterNavigationOrigin(avatarRef.current),front=avatarFrontPoint(position);
              const screen=perspective==='isometric'?projectIso(position.x,position.depth):{x:front.x,y:front.depth};
              const target=avatarFloorFromScreen(screen.x+(key==='a'?-18:key==='d'?18:0),screen.y+(key==='w'?-7:key==='s'?7:0),perspective);
              if(target)commandCharacter(avatarRef.current,'walk',tigerRef.current,prefs,target);
              return;
            }
            if (canPan && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              const c = camera.current;
              c.targetX = Math.max(c.width - baseSize.width * c.scale, Math.min(0, c.targetX + (event.key === 'ArrowLeft' ? 100 : -100)));
              followRef.current = false;
              setFollowing(false);
            }
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              openComputer();
            }
          }}
        />
      </div>

      {perspective === "isometric" && showIsoZoom && <button type="button" className="room-zoom" aria-pressed={isoZoom} onClick={()=>{followRef.current=false;setFollowing(false);setIsoZoom(v=>!v);}}>{isoZoom?"Fit room":"Zoom room"}</button>}
      {canPan && <button className="room-pan-hint" onClick={() => { followRef.current = !followRef.current; setFollowing(followRef.current); }}>{following ? "Stop following Tiger" : "Swipe to explore | Follow Tiger"}</button>}
      <div className="avatar-settings">
        <button type="button" className="avatar-settings-toggle" aria-expanded={avatarMenu} onClick={()=>{setAvatarNotice('');setAvatarMenu(value=>!value);}}>Avatar</button>
        {avatarMenu&&<section className="avatar-settings-panel" aria-label="Avatar settings">
          <label><input type="checkbox" checked={avatarPrefs.visible} onChange={event=>setAvatarPrefs(p=>({...p,visible:event.target.checked}))}/> Show avatar</label>
          <label>Control <select value={avatarPrefs.mode} onChange={event=>{const mode=event.target.value as AvatarPreferences['mode'];setAvatarPrefs(p=>({...p,mode}));if(mode==='autonomous')resumeCharacter(avatarRef.current);}}><option value="hybrid">Hybrid</option><option value="autonomous">Autonomous</option><option value="manual">Manual</option></select></label>
          {avatarPrefs.mode==='hybrid'&&<label>Resume after <select value={avatarPrefs.resumeAfterMs} onChange={event=>setAvatarPrefs(p=>({...p,resumeAfterMs:Number(event.target.value)}))}><option value={15000}>15 seconds</option><option value={30000}>30 seconds</option><option value={60000}>1 minute</option></select></label>}
          {avatarPrefs.visible&&<div className="avatar-settings-actions">{([['wave','Wave'],['desk','Sit at desk'],['readAlbum','Read an album'],['relax','Relax'],['listenMusic','Listen to music'],['petTiger','Pet Tiger'],['playTiger','Play with Tiger'],['sitTiger','Sit beside Tiger'],['lapTiger','Tiger on lap']] as [AvatarCommand,string][]).map(([command,label])=><button key={command} type="button" onClick={()=>issueAvatarCommand(command)}>{label}</button>)}<button type="button" onClick={()=>{resumeCharacter(avatarRef.current);setAvatarPrefs(p=>({...p,mode:'hybrid'}));setAvatarMenu(false);}}>Resume autonomous</button></div>}
          {avatarNotice&&<p role="status">{avatarNotice}</p>}
        </section>}
      </div>
      <PixelTooltip hitbox={hoveredHitbox} position={tooltipPos} />
    </div>
  );
}






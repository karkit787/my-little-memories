'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Album } from '@/data/mockAlbums';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialParticles, spawnHearts, updateParticles } from '@/engine/particles';
import {
  buildAlbumVisuals,
  DESKTOP_SIZE,
  MOBILE_SIZE,
  renderMemoryRoom,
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

interface MemoryRoomCanvasProps {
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
  const tigerRef = useRef(createInitialTigerState(computeRoomGeometry(false)));
  const debugQueryHandledRef = useRef(false);
  const [showDebug, setShowDebug] = useState(
    () => process.env.NODE_ENV !== 'production' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1'
  );

  const [isMobile, setIsMobile] = useState(false);
  const [scale, setScale] = useState(3);
  const [hoveredHitbox, setHoveredHitbox] = useState<InteractiveHitbox | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (process.env.NODE_ENV !== 'production' && new URLSearchParams(window.location.search).has('progress'))
    )
  );

  const albumVisuals = useMemo(() => buildAlbumVisuals(albums), [albums]);

  useEffect(() => {
    const updateLayout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 768;
      setIsMobile((prev) => {
        if (prev !== mobile) {
          tigerRef.current = createInitialTigerState(computeRoomGeometry(mobile));
        }
        return mobile;
      });

      const base = mobile ? MOBILE_SIZE : DESKTOP_SIZE;
      const maxW = vw - (mobile ? 16 : 32);
      const maxH = vh - (mobile ? 88 : 72);
      const intScale = Math.max(
        1,
        Math.floor(Math.min(maxW / base.width, maxH / base.height))
      );
      setScale(intScale);
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    motionQuery.addEventListener('change', onMotionChange);

    updateLayout();
    window.addEventListener('resize', updateLayout);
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
      if (action) triggerDebugTraversal(tigerRef.current, action, computeRoomGeometry(window.innerWidth < 768));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', updateLayout);
      window.removeEventListener('keydown', onKeyDown);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || debugQueryHandledRef.current) return;
    if (isMobile !== (window.innerWidth < 768)) return;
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
        triggerDebugTraversal(tigerRef.current, action, computeRoomGeometry(isMobile));
      } else {
        setDebugTraversalSnapshot(
          tigerRef.current,
          action,
          Number.parseFloat(progress),
          computeRoomGeometry(isMobile)
        );
      }
    }
    debugQueryHandledRef.current = true;
  }, [isMobile]);

  const baseSize = isMobile ? MOBILE_SIZE : DESKTOP_SIZE;
  const elapsedMsRef = useRef(0);
  const atmosphereRef = useRef(new AtmosphereController());
  const renderStateRef = useRef({
    isMobile,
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
      isMobile,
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
  }, [isMobile, timeOfDay, hour, atmosphere, hidden, albumVisuals, hoveredHitbox, openingAlbumId, reducedMotion, showDebug]);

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
      if(state.hidden || document.hidden) { rafId=requestAnimationFrame(frame); return; }
      ctx.imageSmoothingEnabled = false;

      const geo = computeRoomGeometry(state.isMobile);
      const motionReduced=state.reducedMotion||state.atmosphere.reducedMotion;
      if (!motionReduced) {
        elapsedMsRef.current += dt;
        updateParticles(particlesRef.current, dt, state.isMobile ? 184 : 158);
        updateTigerState(tigerRef.current, dt, geo, {hour:state.hour,weather:state.atmosphere.weather});
      }
      const environment=atmosphereRef.current.update(state.hour,{...state.atmosphere,reducedMotion:motionReduced},dt,elapsedMsRef.current);

      hitboxesRef.current = renderMemoryRoom(ctx, {
        isMobile: state.isMobile,
        timeOfDay: state.timeOfDay,
        environment,
        albums: state.albumVisuals,
        hoveredId: state.hoveredId,
        openingId: state.openingId,
        particles: particlesRef.current,
        tiger: tigerRef.current,
        elapsedMs: elapsedMsRef.current,
        showDebug: state.showDebug,
      });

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
        return hb;
      }
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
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

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;
    const hit = findHitboxAt(coords.x, coords.y);
    if (!hit) return;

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

  const openComputer = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const monitor = computeRoomGeometry(isMobile).monitor;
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
    <div className="relative flex items-center justify-center">
      <div className="pixel-box relative overflow-hidden bg-[#211B1A]">
        <canvas
          ref={canvasRef}
          width={baseSize.width}
          height={baseSize.height}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={handleClick}
          style={{
            width: `${baseSize.width * scale}px`,
            height: `${baseSize.height * scale}px`,
          }}
          className={`pixel-canvas block select-none ${
            hoveredHitbox ? 'cursor-pointer' : 'cursor-default'
          }`}
          aria-label="Little Memories interactive pixel-art bedroom with Tiger"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              openComputer();
            }
          }}
        />
      </div>

      <PixelTooltip hitbox={hoveredHitbox} position={tooltipPos} />
    </div>
  );
}

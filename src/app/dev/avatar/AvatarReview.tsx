'use client';

import { useEffect, useRef } from 'react';
import { AtmosphereController, DEFAULT_ATMOSPHERE } from '@/engine/atmosphere';
import { AVATAR_ARTWORK_GEOMETRY, type AvatarArtworkPlacement } from '@/engine/avatarArtwork';
import { DESKTOP_SIZE, buildAlbumVisuals, renderMemoryRoom } from '@/engine/roomScene';
import { renderIsometric, ISO_SIZE } from '@/engine/isometric';
import { chairSurface, roomPoint, surfacePoint, worldObjects, type Perspective } from '@/engine/world';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { createInitialParticles } from '@/engine/particles';
import { drawSprite } from '@/engine/renderer';
import { SELECTED_AVATAR, AVATAR_ROOM_HEIGHTS, AVATAR_ROOM_WIDTHS } from '@/engine/sprites/avatar';
import { APPROVED_AVATAR_PROPORTION_ID, APPROVED_AVATAR_STANDING, AVATAR_PROPORTION_VARIANTS, AVATAR_SEAT_STUDY, type AvatarProportionVariant } from '@/engine/sprites/avatarProportions';
import type { PixelSprite } from '@/engine/types';
import { MOCK_ALBUMS } from '@/data/mockAlbums';
import './review.css';

type Location = 'tiger' | 'desk' | 'door' | 'chair' | 'besideChair';
const locations = [
  { id: 'tiger', title: 'Beside Tiger' },
  { id: 'desk', title: 'Beside the desk' },
  { id: 'door', title: 'Beside the door' },
] as const;
const perspectives = ['front', 'isometric'] as const;
const perspectiveTitle = (perspective: Perspective) => perspective === 'front' ? 'Front 2.5D' : 'Isometric';

function createPlacement(sprite: PixelSprite, location: Location, perspective: Perspective): AvatarArtworkPlacement {
  const geo = computeRoomGeometry();
  const tiger = createInitialTigerState(geo);
  const clearance = AVATAR_ARTWORK_GEOMETRY.navigationClearance;
  const anchor = { x: Math.floor(sprite.width / 2), y: sprite.height - 1 };
  if (location === 'chair') {
    return {
      sprite, anchor: AVATAR_SEAT_STUDY.anchors[perspective], support: 'chairSeat',
      frontPosition: { x: geo.chair.centerX, depth: geo.chair.seatDepth, elevation: geo.chair.seatElevation },
      roomPosition: surfacePoint(chairSurface, chairSurface.width / 2, chairSurface.length / 2),
    };
  }
  if (location === 'besideChair') {
    const frontPosition = { x: geo.chair.centerX - 40, depth: geo.floorY + 23, elevation: 0 };
    return { sprite, anchor, support: 'floor', frontPosition, roomPosition: roomPoint('floor', frontPosition) };
  }
  if (location === 'desk') {
    const desk = worldObjects.desk;
    return {
      sprite, anchor, support: 'floor',
      frontPosition: { x: geo.desk.x, depth: geo.floorY + 23, elevation: 0 },
      roomPosition: { x: desk.x + desk.width + clearance + 8, depth: desk.depth + desk.length * .70, elevation: 0 },
    };
  }
  if (location === 'door') {
    const door = worldObjects.door;
    return {
      sprite, anchor, support: 'floor',
      frontPosition: { x: geo.door.x + geo.door.width / 2 - 10, depth: geo.floorY + 19, elevation: 0 },
      roomPosition: { x: door.x + clearance + 12, depth: door.depth + door.length / 2, elevation: 0 },
    };
  }
  const frontPosition = { x: tiger.worldX - 52, depth: tiger.worldDepth - 7, elevation: 0 };
  return { sprite, anchor, support: 'floor', frontPosition, roomPosition: roomPoint('floor', frontPosition) };
}

function Sprite({ sprite, scale, label }: { sprite: PixelSprite; scale: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, sprite.width, sprite.height);
    drawSprite(ctx, sprite, 0, 0);
  }, [sprite]);
  return <canvas ref={ref} width={sprite.width} height={sprite.height} aria-label={label}
    style={{ width: sprite.width * scale, height: sprite.height * scale }} />;
}

function SpritePair({ variant, scale }: { variant: AvatarProportionVariant; scale: number }) {
  return <div className="avatar-pair" data-scale={scale}>
    {perspectives.map(view => <figure key={view}>
      <div className="avatar-sprite-stage"><Sprite sprite={variant[view]} scale={scale}
        label={`${variant.title}, ${perspectiveTitle(view)}, ${scale}x`} /></div>
      <figcaption>{perspectiveTitle(view)} · {variant[view].width} × {variant[view].height}</figcaption>
    </figure>)}
  </div>;
}

export function RoomStudy({ sprite, title, perspective, location, reduction }: { sprite: PixelSprite; title: string; perspective: Perspective; location: Location; reduction?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = perspective === 'front' ? DESKTOP_SIZE : ISO_SIZE;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const geometry = computeRoomGeometry();
    const tiger = createInitialTigerState(geometry);
    const environment = new AtmosphereController().update(12, { ...DEFAULT_ATMOSPHERE, weather: 'Clear', reducedMotion: true }, 0, 0);
    const frame = {
      timeOfDay: 'afternoon' as const, environment, albums: buildAlbumVisuals(MOCK_ALBUMS),
      hoveredId: null, openingId: null, particles: createInitialParticles(), tiger, elapsedMs: 0,
      avatarArtwork: { ...createPlacement(sprite, location, perspective), frontReduction: reduction ?? 0 },
    };
    if (perspective === 'front') renderMemoryRoom(ctx, frame);
    else renderIsometric(ctx, frame);
  }, [sprite, perspective, location, reduction]);
  return <figure className="avatar-room">
    <figcaption>{title}{reduction === undefined ? ` - ${sprite.width} x ${sprite.height} px` : null}</figcaption>
    <canvas ref={ref} width={size.width} height={size.height}
      aria-label={`${title}, ${perspectiveTitle(perspective)}, ${location}, native room resolution`} />
  </figure>;
}

export function AvatarReview() {
  return <main className="avatar-review">
    <header className="avatar-review-header">
      <h1>Concept A · proportion studies</h1>
      <p>Approved 30% study: {APPROVED_AVATAR_STANDING.front.width} x {AVATAR_ROOM_HEIGHTS.front} px front and {APPROVED_AVATAR_STANDING.isometric.width} x {AVATAR_ROOM_HEIGHTS.isometric} px isometric. Other proportion studies are retained for comparison.</p>
      <p><a className="avatar-approval" href="/dev/avatar/animations">Open the approved avatar animation workshop</a></p>
      <details className="avatar-diagnostics">
        <summary>Scaling investigation</summary>
        <p>The previous {SELECTED_AVATAR.front.width} × {SELECTED_AVATAR.front.height} px art occupied its full bounds. Destination dimensions {AVATAR_ROOM_WIDTHS.front} × {AVATAR_ROOM_HEIGHTS.front} and {AVATAR_ROOM_WIDTHS.isometric} × {AVATAR_ROOM_HEIGHTS.isometric} caused horizontal compression. The front scales were 1.44x and 2x, the isometric scales were 1.20x and 1.6875x. Revised artwork is drawn directly on the room grid, with no scaling during room rendering.</p>
        <p>Physical footprint, navigation clearance, and seated hip anchors are independent of the illustrated silhouette. The seated study uses the existing chair component layers and opaque-pixel masks.</p>
      </details>
    </header>
    <section className="avatar-study-section" data-study="sprites">
      <h2>Native artwork and 3x enlargement</h2>
      <p>The baseline reproduces the previous preview. Each new study is a separately redrawn paired sprite at the native room pixel density.</p>
      <div className="avatar-concept-grid">
        {AVATAR_PROPORTION_VARIANTS.map(variant => <article className="avatar-card" key={variant.id} data-approved={variant.id === APPROVED_AVATAR_PROPORTION_ID}>
          <header><h3>{variant.title}{variant.id === APPROVED_AVATAR_PROPORTION_ID && <span className="avatar-approval">Approved</span>}</h3></header>
          <h4>Native room pixels · 1x</h4><SpritePair variant={variant} scale={1} />
          <h4>Enlarged · 3x</h4><SpritePair variant={variant} scale={3} />
        </article>)}
      </div>
    </section>
    {locations.map(location => <section className="avatar-study-section" data-study={location.id} key={location.id}>
      <h2>{location.title}</h2>
      {perspectives.map(perspective => <div className="avatar-view-row" key={perspective}>
        <h3>{perspectiveTitle(perspective)} · native room resolution</h3>
        <div className="avatar-rooms">
          {AVATAR_PROPORTION_VARIANTS.map(variant => <RoomStudy key={variant.id} sprite={variant[perspective]} perspective={perspective} location={location.id} title={variant.id === APPROVED_AVATAR_PROPORTION_ID ? `${variant.title} - Approved` : variant.title} />)}
        </div>
      </div>)}
    </section>)}
    <section className="avatar-study-section" data-study="chair">
      <h2>Seated chair study · 30% proportion reference</h2>
      <p>Dedicated seated art anchored at the hip on the existing seat, with relaxed bent knees. The chair back, armrests and desk retain their original geometry.</p>
      <div className="avatar-seat-grid">
        {perspectives.map(perspective => <div className="avatar-seat-view" key={perspective}>
          <figure className="avatar-room"><figcaption>{perspective === 'front' ? 'Rear seated' : 'Three-quarter'} · 2x</figcaption>
            <div className="avatar-seat-sprite"><Sprite sprite={AVATAR_SEAT_STUDY[perspective]} scale={2} label={`${perspectiveTitle(perspective)} seated artwork`} /></div>
          </figure>
          <RoomStudy sprite={AVATAR_SEAT_STUDY[perspective]} perspective={perspective} location="chair" title={perspectiveTitle(perspective)} />
        </div>)}
      </div>
    </section>
  </main>;
}


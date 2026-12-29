import { computeRoomGeometry, ROOM_SIZE, RoomGeometry, BOOKSHELF, FLOOR_PLANK, WINDOW_GRID } from './geometry';
import { buildNavGraph } from './navigation';
import { PALETTE, TimeTheme } from './palette';
import { AtmosphereFrame } from './atmosphere';
import { drawOutdoor } from './outdoor';
import { ParticleState } from './particles';
import { drawPixelGlow, drawSprite, fillDitherRect, fillPx } from './renderer';
import { AlbumSpriteSpec, buildAlbumSpineSprite } from './sprites/albums';
import {
  CLOSED_LAPTOP,
  DESK_FRAME,
  DESKTOP_PC,
  HEART_SPRITE,
  MECH_KEYBOARD,
  MINI_DUCK,
  MINI_SUCCULENT,
  MINI_TIGER_FIGURINE,
  STANDING_FAN,
  WHITE_MOUSE,
} from './sprites/bedroom';
import { drawChairFront, drawChairRear } from './sprites/chair';
import { FRONT_TIGER_SCALE, FRONT_TIGER_LOGICAL, drawFrontTiger } from './tigerScale';
import { TIGER_SPRITES } from './sprites/tiger';
import { FRONT_STANDING, selectFrontTigerFrame } from './sprites/frontTiger';
import {
  getTigerProjectedPaw,
  getTigerRenderDepth,
  getTigerSubtitle,
  TigerState,
} from './tigerFsm';
import { InteractiveHitbox, PixelSprite, TimeOfDay } from './types';
import { drawAvatarArtwork, shiftedChairGeometry, type AvatarArtworkPlacement } from './avatarArtwork';

export const DESKTOP_SIZE = ROOM_SIZE;

export interface AlbumVisualItem {
  id: string;
  title: string;
  subtitle: string;
  spec: AlbumSpriteSpec;
  sprite: PixelSprite;
  /** 0 = left cream shelf unit, 1 = right cream shelf unit */
  unit: 0 | 1;
  /** 0 = top shelf, 1 = middle shelf */
  shelf: 0 | 1;
  offsetX: number;
}

export function buildAlbumVisuals(
  albums: Array<{
    id: string;
    title: string;
    dateRange: string;
    coverColor: string;
    coverLight: string;
    coverDark: string;
    accentColor: string;
    motif: AlbumSpriteSpec['motif'];
  }>
): AlbumVisualItem[] {
  const widths = [9, 10, 9, 10, 9, 10];
  const heights = [22, 24, 21, 23, 22, 24];
  const units: Array<0 | 1> = [0, 0, 0, 1, 1, 1];
  const shelves: Array<0 | 1> = [0, 0, 1, 0, 0, 1];
  const offsets = [6, 18, 8, 6, 19, 10];

  return albums.slice(0, 6).map((album, idx) => {
    const spec: AlbumSpriteSpec = {
      id: album.id,
      baseColor: album.coverColor,
      lightColor: album.coverLight,
      darkColor: album.coverDark,
      accentColor: album.accentColor,
      width: widths[idx % widths.length],
      height: heights[idx % heights.length],
      motif: album.motif,
    };
    return {
      id: album.id,
      title: album.title,
      subtitle: album.dateRange,
      spec,
      sprite: buildAlbumSpineSprite(spec),
      unit: units[idx % units.length],
      shelf: shelves[idx % shelves.length],
      offsetX: offsets[idx % offsets.length],
    };
  });
}

function getFrameIndex(elapsedMs: number, frameDurationMs: number, frameCount: number): number {
  const safeElapsed = Math.max(0, elapsedMs);
  const idx = Math.floor(safeElapsed / frameDurationMs) % frameCount;
  return (idx + frameCount) % frameCount;
}

function drawWallsAndWalnutFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floorY: number,
  cornerX: number,
  originX = 0
): void {
  // Cream-white walls with subtle ambient occlusion at corner
  fillPx(ctx, 0, 0, cornerX, floorY, PALETTE.wallBase);
  fillPx(ctx, cornerX, 0, w - cornerX, floorY, PALETTE.wallBright);
  fillPx(ctx, cornerX - 1, 0, 2, floorY, PALETTE.wallShadow);
  fillPx(ctx, 0, 0, w, 3, PALETTE.wallShadow);

  // Clean white baseboards
  fillPx(ctx, 0, floorY - 6, w, 1, PALETTE.wallShadow);
  fillPx(ctx, 0, floorY - 5, w, 4, PALETTE.wallBright);
  fillPx(ctx, 0, floorY - 1, w, 1, PALETTE.ink);

  // Dark walnut wooden plank flooring (~25% of scene)
  fillPx(ctx, 0, floorY, w, h - floorY, PALETTE.walnutMid);
  for (let y = floorY; y < h; y += FLOOR_PLANK.depth) {
    fillPx(ctx, 0, y, w, 1, PALETTE.walnutDeep);
    fillPx(ctx, 0, y + 1, w, 1, PALETTE.walnutLight);
    for (let gx = originX === 0 ? 12 : ((originX + 12) % 34 + 34) % 34 - 34; gx < (originX === 0 ? w - 10 : w); gx += 34) {
      fillPx(ctx, gx, y + 4, 14, 1, PALETTE.walnutDark);
      fillPx(ctx, gx + 18, y + 6, 10, 1, PALETTE.walnutHighlight);
    }
    const stagger = FLOOR_PLANK.firstSeam + (((y-floorY)/FLOOR_PLANK.depth)%2===0 ? 0 : FLOOR_PLANK.stagger);
    for (let x = originX === 0 ? stagger : ((originX + stagger) % FLOOR_PLANK.width + FLOOR_PLANK.width) % FLOOR_PLANK.width; x < w; x += FLOOR_PLANK.width) {
      fillPx(ctx, x, y + 1, 1, 8, PALETTE.walnutDeep);
    }
  }
}

function drawGriddedWindow(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  environment: AtmosphereFrame,
  elapsedMs: number
): void {
  fillPx(ctx, wx - 2, wy - 2, ww + 4, wh + 4, PALETTE.ink);
  fillPx(ctx, wx - 1, wy - 1, ww + 2, wh + 2, PALETTE.metalDark);
  drawOutdoor(ctx, wx, wy, ww, wh, environment, elapsedMs);

  const paneW = Math.floor(ww / WINDOW_GRID.majorPanes);
  for (let p = 1; p < WINDOW_GRID.majorPanes; p++) {
    fillPx(ctx, wx + p * paneW - 1, wy, 2, wh, PALETTE.metalDeep);
  }
  const gridStep = WINDOW_GRID.step;
  for (let gx = wx + gridStep; gx < wx + ww; gx += gridStep) {
    fillPx(ctx, gx, wy, 1, wh, PALETTE.metalDark);
  }
  for (let gy = wy + gridStep; gy < wy + wh; gy += gridStep) {
    fillPx(ctx, wx, gy, ww, 1, PALETTE.metalDark);
  }

  fillPx(ctx, wx - 3, wy + wh + 1, ww + 6, 3, PALETTE.wallBright);
  fillPx(ctx, wx - 3, wy + wh + 3, ww + 6, 1, PALETTE.wallShadow);
}

function drawCreamShelfUnit(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  unitIndex: 0 | 1,
  albums: AlbumVisualItem[],
  hoveredId: string | null,
  openingId: string | null,
  hitboxes: InteractiveHitbox[]
): void {
  // Contact shadow
  fillDitherRect(ctx, sx + 1, sy + sh, sw, 2, PALETTE.ink, 0.28);

  // Cream-white unit frame with subtle top/side depth
  fillPx(ctx, sx, sy, sw, sh, PALETTE.ink);
  fillPx(ctx, sx + 1, sy + 1, sw - 2, sh - 2, PALETTE.wallBright);
  fillPx(ctx, sx + 1, sy + 1, sw - 2, 2, PALETTE.wallBase);

  const innerW = sw - 2*BOOKSHELF.side;
  const shelfHeights = [BOOKSHELF.compartmentHeight,BOOKSHELF.compartmentHeight];
  let curY = sy + BOOKSHELF.topInset;
  const shelfBottoms: number[] = [];

  for (let s = 0; s < 2; s++) {
    const h = shelfHeights[s];
    fillPx(ctx, sx + 3, curY, innerW, h, PALETTE.wallShadow);
    fillPx(ctx, sx + 3, curY, innerW, 2, PALETTE.wallDeep);
    fillPx(ctx, sx + 2, curY + h, sw - 4, 3, PALETTE.wallBright);
    fillPx(ctx, sx + 2, curY + h + 2, sw - 4, 1, PALETTE.wallDeep);
    shelfBottoms.push(curY + h);
    curY += h + BOOKSHELF.compartmentGap;
  }

  // Grounded decorative trinkets on shelves
  if (unitIndex === 0) {
    drawSprite(ctx, MINI_SUCCULENT, sx + 34, shelfBottoms[1] - 9);
  } else {
    drawSprite(ctx, MINI_DUCK, sx + 34, shelfBottoms[1] - 7);
    fillPx(ctx, sx + 20, shelfBottoms[1] - 5, 12, 5, PALETTE.ink);
    fillPx(ctx, sx + 21, shelfBottoms[1] - 4, 10, 3, PALETTE.albumBlueLight);
  }

  // Interactive Photo Albums
  for (const album of albums) {
    if (album.unit !== unitIndex || openingId === album.id) continue;
    const isHovered = hoveredId === album.id;
    const ax = sx + 3 + album.offsetX;
    const baseAy = shelfBottoms[album.shelf] - album.sprite.height;
    const ay = isHovered ? baseAy - 3 : baseAy;

    drawSprite(ctx, album.sprite, ax, ay, {
      highlightColor: isHovered ? PALETTE.goldBright : undefined,
    });

    hitboxes.push({
      id: album.id,
      kind: 'album',
      x: ax - 1,
      y: baseAy - 4,
      width: album.sprite.width + 2,
      height: album.sprite.height + 5,
      label: album.title,
      subtitle: album.subtitle,
    });
  }
}

function drawWalnutDeskSetup(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry,
  theme: TimeTheme,
  elapsedMs: number,
  hoveredId: string | null,
  hitboxes: InteractiveHitbox[]
): void {

  const { x: dx, y: dy, width: dw, floorAnchorY, shelfX, shelfY, shelfW, keyboard, mouse } = geo.desk;
  const { x: monX, y: monY, width: monW, height: monH } = geo.monitor;

  // Contact shadow stays attached to the room floor as the desktop moves.
  fillDitherRect(ctx, dx + 4, floorAnchorY, dw - 8, 3, PALETTE.ink, 0.25);

  // Shortened black metal T-legs retain their original floor contacts.
  const legTopY = dy + 6;
  const legHeight = Math.max(8, floorAnchorY - legTopY - 1);
  fillPx(ctx, dx + 8, legTopY, 4, legHeight, PALETTE.metalDeep);
  fillPx(ctx, dx + 9, legTopY, 2, legHeight - 1, PALETTE.metalDark);
  fillPx(ctx, dx + 3, floorAnchorY - 2, 14, 3, PALETTE.metalDeep);

  fillPx(ctx, dx + dw - 14, legTopY, 4, legHeight, PALETTE.metalDeep);
  fillPx(ctx, dx + dw - 13, legTopY, 2, legHeight - 1, PALETTE.metalDark);
  fillPx(ctx, dx + dw - 19, floorAnchorY - 2, 14, 3, PALETTE.metalDeep);

  // Black desktop PC underneath right side of desk + turquoise RGB glow
  const pcX = dx + dw - 42;
  const pcY = floorAnchorY - DESKTOP_PC.height;
  drawPixelGlow(ctx, pcX + 10, pcY + 6, 18, PALETTE.rgbCyan, theme.pcRgbGlow);
  drawSprite(ctx, DESKTOP_PC, pcX, pcY);

  // Standing desk control panel on front-left edge
  fillPx(ctx, dx + 14, dy + 6, 14, 4, PALETTE.metalDeep);
  fillPx(ctx, dx + 16, dy + 7, 2, 1, PALETTE.rgbCyan);

  // Large walnut tabletop with visible top surface depth
  fillPx(ctx, dx, dy, dw, 10, PALETTE.ink);
  fillPx(ctx, dx + 1, dy + 1, dw - 2, 5, PALETTE.walnutHighlight);
  fillPx(ctx, dx + 1, dy + 6, dw - 2, 3, PALETTE.walnutMid);

  // Raised walnut monitor shelf along back
  fillPx(ctx, shelfX + 4, shelfY + 4, 3, 8, PALETTE.metalDeep);
  fillPx(ctx, shelfX + shelfW - 7, shelfY + 4, 3, 8, PALETTE.metalDeep);
  fillPx(ctx, shelfX, shelfY, shelfW, 5, PALETTE.ink);
  fillPx(ctx, shelfX + 1, shelfY + 1, shelfW - 2, 2, PALETTE.walnutLight);
  fillPx(ctx, shelfX + 1, shelfY + 3, shelfW - 2, 1, PALETTE.walnutDark);

  // Grounded trinkets resting directly on monitor shelf (y = shelfY)
  drawSprite(ctx, MINI_TIGER_FIGURINE, shelfX + 4, shelfY - 8);
  drawSprite(ctx, MINI_DUCK, shelfX + 15, shelfY - 7);
  drawSprite(ctx, MINI_SUCCULENT, shelfX + shelfW - 14, shelfY - 9);

  // Framed photo resting on left of desk
  drawSprite(ctx, DESK_FRAME, dx + 5, dy - 10);

  // Prominent Black Widescreen Monitor + Webcam (interactive!)
  const monHovered = hoveredId === 'computer-monitor';

  fillPx(ctx, monX + 26, monY + monH, 8, 4, PALETTE.metalDark);
  fillPx(ctx, monX + 21, monY + monH + 3, 18, 2, PALETTE.metalDeep);

  drawPixelGlow(ctx, monX + monW / 2, monY + monH / 2, 36, '#94B8D8', theme.monitorGlow);

  if (monHovered) {
    fillPx(ctx, monX - 1, monY - 1, monW + 2, monH + 2, PALETTE.goldBright);
  }
  fillPx(ctx, monX, monY, monW, monH, PALETTE.ink);
  fillPx(ctx, monX + 1, monY + 1, monW - 2, monH - 2, PALETTE.metalDeep);
  fillPx(ctx, monX + 2, monY + 2, monW - 4, monH - 5, '#252936');
  fillPx(ctx, monX + 4, monY + 4, 14, 2, '#3D4459');
  fillPx(ctx, monX + 4, monY + 8, 24, 1, '#586380');
  fillPx(ctx, monX + 4, monY + 11, 20, 1, '#4C5670');
  fillPx(ctx, monX + 4, monY + 14, 28, 1, '#586380');
  if (Math.floor(elapsedMs / 650) % 2 === 0) {
    fillPx(ctx, monX + 33, monY + 14, 2, 2, PALETTE.tealLight);
  }

  // Webcam on top of monitor
  fillPx(ctx, monX + 27, monY - 3, 6, 3, PALETTE.metalDark);
  fillPx(ctx, monX + 29, monY - 2, 2, 1, PALETTE.rgbCyanSoft);

  hitboxes.push({
    id: 'computer-monitor',
    kind: 'object',
    x: monX - 2,
    y: monY - 3,
    width: monW + 4,
    height: monH + 4,
    label: 'Use computer',
    subtitle: 'Open TigerOS',
  });

  // Slim black desk lamp arching over right of monitor
  const lampX = monX + monW + 3;
  const lampY = shelfY - 34;
  fillPx(ctx, lampX + 4, shelfY - 2, 6, 2, PALETTE.metalDeep);
  fillPx(ctx, lampX + 6, lampY + 4, 2, 30, PALETTE.metalDark);
  fillPx(ctx, lampX - 8, lampY + 2, 16, 2, PALETTE.metalDark);
  fillPx(ctx, lampX - 8, lampY + 4, 10, 1, PALETTE.goldLight);
  drawPixelGlow(ctx, lampX - 3, lampY + 8, 30, PALETTE.goldLight, theme.lampGlow);

  // Thin mechanical keyboard & slim white mouse resting flat on walnut desk
  drawSprite(ctx, MECH_KEYBOARD, keyboard.x, keyboard.y);
  drawSprite(ctx, WHITE_MOUSE, mouse.x, mouse.y);

  // Closed grey laptop on right end of desk
  drawSprite(ctx, CLOSED_LAPTOP, dx + 114, dy);
}

/** A one-pixel bevel reads as an inset panel without a heavy outline. */
function drawRecessedPanel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, width: number, height: number
): void {
  fillPx(ctx, x, y, width, height, PALETTE.wallShadow);
  fillPx(ctx, x, y, width, 1, PALETTE.wallDeep);
  fillPx(ctx, x, y + 1, 1, height - 2, PALETTE.wallDeep);
  fillPx(ctx, x + 1, y + height - 1, width - 1, 1, PALETTE.wallBright);
  fillPx(ctx, x + width - 1, y + 1, 1, height - 2, PALETTE.wallBright);
  fillPx(ctx, x + 2, y + 2, width - 4, height - 4, PALETTE.wallBase);
}

function drawDoor(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry
): void {
  const { door, floorY } = geo;
  const trimShade = '#A99B87';

  // Closed front-facing bedroom door. The casing meets the floor and
  // interrupts the baseboard, with equal jambs and a matching top trim.
  const dx = door.x;
  const dy = door.y;
  const dw = door.width;
  const dh = door.height;
  fillPx(ctx, dx, dy, dw, dh, trimShade);
  fillPx(ctx, dx + 1, dy + 1, dw - 2, dh - 1, PALETTE.wallBright);
  fillPx(ctx, dx + 2, dy + 2, dw - 4, dh - 2, PALETTE.wallBase);
  fillPx(ctx, dx + 3, dy + 3, dw - 6, dh - 3, PALETTE.wallDeep);
  fillPx(ctx, dx + 4, dy + 4, dw - 8, dh - 5, PALETTE.wallBright);
  fillPx(ctx, dx + 5, dy + 5, dw - 10, dh - 7, PALETTE.wallBase);
  // Recessed upper and lower panels leave a solid lock rail in the middle.
  drawRecessedPanel(ctx, dx + 9, dy + 11, dw - 18, 40);
  drawRecessedPanel(ctx, dx + 9, dy + 65, dw - 18, dh - 75);
  // A warm-metal lever and escutcheon sit at roughly half door height.
  const handleX = dx + dw - 11;
  const handleY = dy + 58;
  fillPx(ctx, handleX, handleY - 2, 3, 6, '#A18C70');
  fillPx(ctx, handleX - 5, handleY, 7, 2, '#A18C70');
  fillPx(ctx, handleX - 5, handleY, 6, 1, '#DEC9A8');
  fillPx(ctx, handleX + 1, handleY + 2, 1, 1, PALETTE.inkSoft);
  // Narrow door clearance at the threshold, with no raised floor block.
  fillPx(ctx, dx + 4, floorY - 1, dw - 8, 1, trimShade);
}

function drawTiger(
  ctx: CanvasRenderingContext2D,
  tiger: TigerState,
  particles: ParticleState,
  hoveredId: string | null,
  elapsedMs: number,
  hitboxes: InteractiveHitbox[], scale = FRONT_TIGER_SCALE
): void {
  const standing=tiger.behavior==='recovering'&&tiger.elapsedInStateMs<180;
  const sprite=standing?FRONT_STANDING:selectFrontTigerFrame(tiger.pose,tiger,elapsedMs);
  const projectedPaw = getTigerProjectedPaw(tiger);
  const projectedSurface = tiger.worldDepth - tiger.elevation;
  // Paw contact anchor is projected from independent depth and elevation values.
  const ratio=scale/FRONT_TIGER_SCALE;
  const shadowX = Math.round(tiger.worldX - FRONT_TIGER_LOGICAL.anchor.x * ratio);
  const shadowY = Math.round(projectedSurface - 1);
  const tx = shadowX;
  const ty = Math.round(projectedPaw.y - FRONT_TIGER_LOGICAL.anchor.y * ratio);
  const isHovered = hoveredId === 'tiger';

  // Ground-projected contact shadow (stays on surface even while airborne)
  fillDitherRect(ctx, shadowX + Math.round(4*1.35*ratio), shadowY, Math.round(16*1.35*ratio), 2, PALETTE.ink, 0.28);

  const shouldFlip =
    standing || tiger.pose === 'walk' ||
    tiger.pose === 'crouch' ||
    tiger.pose === 'jumpUp' ||
    tiger.pose === 'jumpDown' ||
    tiger.pose === 'land'
      ? tiger.facingRight
      : false;

  drawFrontTiger(ctx, sprite, tiger.worldX, projectedPaw.y, {
    flipX: shouldFlip,
    highlightColor: isHovered ? PALETTE.goldBright : undefined,
  },scale);

  for (const h of particles.hearts) {
    const alpha = Math.sin((h.life / h.maxLife) * Math.PI);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    drawSprite(ctx, HEART_SPRITE, h.x, h.y);
    ctx.restore();
  }

  hitboxes.push({
    id: 'tiger',
    kind: 'cat',
    x: tx + 1,
    y: ty + 1,
    width: Math.round(FRONT_TIGER_LOGICAL.width*ratio) - 2,
    height: Math.round(FRONT_TIGER_LOGICAL.height*ratio) - 2,
    label: 'Tiger',
    subtitle: getTigerSubtitle(tiger),
  });
}

function drawGeometryDebugOverlay(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry,
  tiger: TigerState
): void {
  const graph = buildNavGraph(geo);
  const paw = getTigerProjectedPaw(tiger);
  ctx.save();
  ctx.lineWidth = 1;

  // Fixed furniture anchors
  ctx.strokeStyle = '#FF5555';
  ctx.beginPath();
  ctx.moveTo(0, geo.chair.floorY);
  ctx.lineTo(geo.width, geo.chair.floorY);
  ctx.stroke();
  ctx.fillStyle = '#FF5555';
  ctx.fillRect(geo.chair.centerX - 1, geo.chair.floorY - 1, 3, 3);
  ctx.fillRect(geo.desk.x + 9, geo.desk.floorAnchorY - 1, 3, 3);
  ctx.fillRect(geo.desk.x + geo.desk.width - 13, geo.desk.floorAnchorY - 1, 3, 3);

  // Monitor midpoint & target headrest line
  ctx.strokeStyle = '#55FF55';
  ctx.beginPath();
  ctx.moveTo(geo.chair.centerX - 30, geo.monitor.midY);
  ctx.lineTo(geo.monitor.x + geo.monitor.width, geo.monitor.midY);
  ctx.stroke();

  // Chair bounding box
  ctx.strokeStyle = '#FFD700';
  ctx.strokeRect(
    geo.chair.bounds.x,
    geo.chair.bounds.y,
    geo.chair.bounds.width,
    geo.chair.bounds.height
  );

  // Column length, seat, desktop, and chair occlusion envelope.
  ctx.strokeStyle = '#FF9F43';
  ctx.beginPath();
  ctx.moveTo(geo.chair.centerX, geo.chair.columnTopY);
  ctx.lineTo(geo.chair.centerX, geo.chair.columnBottomY);
  ctx.stroke();
  ctx.strokeRect(
    geo.chair.seatBounds.x,
    geo.chair.seatBounds.y,
    geo.chair.seatBounds.width,
    geo.chair.seatBounds.height
  );
  ctx.strokeRect(geo.desk.x, geo.desk.surfaceY, geo.desk.width, 2);
  ctx.setLineDash([2, 2]);
  ctx.strokeStyle = '#FF4FD8';
  ctx.strokeRect(
    geo.chair.occlusionBounds.x,
    geo.chair.occlusionBounds.y,
    geo.chair.occlusionBounds.width,
    geo.chair.occlusionBounds.height
  );
  ctx.setLineDash([]);

  // Explicit valid/invalid desktop landing regions.
  for (const region of geo.desk.landingRegions) {
    ctx.fillStyle = 'rgba(70,255,120,0.55)';
    ctx.fillRect(region.x, region.y - 2, region.width, 4);
  }
  for (const region of geo.desk.obstructedRegions) {
    ctx.fillStyle = 'rgba(255,70,70,0.35)';
    ctx.fillRect(region.x, region.y - 1, region.width, 2);
  }

  // Navigable surfaces
  ctx.strokeStyle = '#00E5FF';
  for (const surface of Object.values(graph.surfaces)) {
    const b = surface.walkBounds;
    ctx.strokeRect(b.x, b.y, b.width, b.height);
    for (const conn of surface.connections) {
      ctx.beginPath();
      const startY = conn.takeoffPoint.depth - conn.takeoffPoint.elevation;
      const endY = conn.landingPoint.depth - conn.landingPoint.elevation;
      for (let step = 0; step <= 12; step++) {
        const t = step / 12;
        const x = conn.takeoffPoint.x + (conn.landingPoint.x - conn.takeoffPoint.x) * t;
        const y = startY + (endY - startY) * t - Math.sin(t * Math.PI) * 18;
        if (step === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Tiger paw anchor
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(Math.round(paw.x) - 1, Math.round(paw.y) - 1, 3, 3);

  ctx.font = '5px monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  const info = [
    `world ${tiger.worldX.toFixed(1)},${tiger.worldDepth.toFixed(1)}`,
    `elev ${(tiger.elevation + tiger.jumpElevation).toFixed(1)}`,
    `surface ${tiger.surface}`,
    `depth ${getTigerRenderDepth(tiger).toFixed(1)}`,
    'keys 1-5 traversal',
  ];
  info.forEach((line, index) => ctx.fillText(line, 3, 3 + index * 6));
  ctx.restore();
}

/** Extend the wall and floor behind the canonical room when the viewport is wider or taller. */
export function renderRoomScenery(ctx: CanvasRenderingContext2D, width: number, height: number, offsetX: number, offsetY: number, environment: AtmosphereFrame) {
  const top = Math.min(0, offsetY);
  const floor = offsetY + 168 - top;
  ctx.save();
  ctx.translate(0, top);
  drawWallsAndWalnutFloor(ctx, width, height - top, floor, Math.max(0, Math.min(width, offsetX + 184)), offsetX);
  const theme = environment.theme;
  if (theme.sunbeamAlpha > 0) {
    const beamTop = offsetY + 14 - top;
    const beamBottom = height - top;
    const length = (beamBottom - beamTop) / (225 - 14);
    ctx.globalAlpha = theme.sunbeamAlpha;
    ctx.fillStyle = theme.sunbeamColor;
    ctx.beginPath();
    ctx.moveTo(offsetX + 18, beamTop);
    ctx.lineTo(offsetX + 170, beamTop);
    ctx.lineTo(offsetX + 170 + 42 * length, beamBottom);
    ctx.lineTo(offsetX + 18 + 12 * length, beamBottom);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = theme.roomTintAlpha;
  ctx.fillStyle = theme.roomTint;
  ctx.fillRect(0, 0, width, height - top);
  ctx.restore();
}

export function renderMemoryRoom(
  ctx: CanvasRenderingContext2D,
  options: {
    timeOfDay: TimeOfDay;
    environment: AtmosphereFrame;
    albums: AlbumVisualItem[];
    hoveredId: string | null;
    openingId: string | null;
    particles: ParticleState;
    tiger: TigerState;
    elapsedMs: number;
    showDebug?: boolean;
    avatarArtwork?: AvatarArtworkPlacement;
    showTiger?: boolean;
    frontTigerScale?: number;
  }
): InteractiveHitbox[] {
  const {
    timeOfDay,
    environment,
    albums,
    hoveredId,
    openingId,
    particles,
    tiger,
    elapsedMs,
    showDebug = false,
    avatarArtwork,
    showTiger = true,
    frontTigerScale = FRONT_TIGER_SCALE,
  } = options;
  const theme = environment.theme;
  const hitboxes: InteractiveHitbox[] = [];
  const geo = shiftedChairGeometry(computeRoomGeometry(),avatarArtwork?.chairOffset);

  {
    const { width: w, height: h, floorY } = geo;
    ctx.clearRect(0, 0, w, h);

    drawWallsAndWalnutFloor(ctx, w, h, floorY, 184);

    // Large dark-framed rectangular gridded windows
    drawGriddedWindow(ctx, 18, 14, 152, 62, environment, elapsedMs);

    // Two prominent cream shelving units beneath the windows
    drawCreamShelfUnit(ctx, 22, 96, BOOKSHELF.width, BOOKSHELF.height, 0, albums, hoveredId, openingId, hitboxes);
    drawCreamShelfUnit(ctx, 78, 96, BOOKSHELF.width, BOOKSHELF.height, 1, albums, hoveredId, openingId, hitboxes);

    // Standing fan near the window at realistic height
    const fanFrame = getFrameIndex(
      elapsedMs,
      STANDING_FAN.frameDurationMs,
      STANDING_FAN.frames.length
    );
    drawSprite(ctx, STANDING_FAN.frames[fanFrame], 144, 118);

    // White panelled door on far right
    drawDoor(ctx, geo);

    // Walnut standing desk + full PC/keyboard/mouse/monitor setup
    drawWalnutDeskSetup(
      ctx,
      geo,
      theme,
      elapsedMs,
      hoveredId,
      hitboxes
    );

    const drawAvatar = () => {
      if (!avatarArtwork) return;
      const origin=drawAvatarArtwork(ctx,avatarArtwork,'front');
      hitboxes.push({id:'personal-avatar',kind:'object',label:'Avatar',x:origin.x,y:origin.y,width:avatarArtwork.sprite.width,height:avatarArtwork.sprite.height});
    };
    if (avatarArtwork?.support === 'chairSeat') drawAvatar();
    const actors=[
      ...(showTiger?[{id:'tiger',depth:getTigerRenderDepth(tiger),draw:()=>drawTiger(ctx,tiger,particles,hoveredId,elapsedMs,hitboxes,frontTigerScale)}]:[]),
      ...(avatarArtwork?.support==='floor'?[{id:'avatar',depth:avatarArtwork.frontPosition.depth,draw:drawAvatar}]:[]),
    ].sort((a,b)=>a.depth-b.depth);
    for(const actor of actors)if(actor.depth<geo.chair.depth)actor.draw();
    drawChairRear(ctx,geo);
    // A person in front of the chair must cover its armrests and backrest.
    // Keep Tiger's established ordering unless it is farther forward than that person.
    const foregroundDepth=avatarArtwork?.support==='floor'&&avatarArtwork.frontPosition.depth>=geo.chair.floorY?avatarArtwork.frontPosition.depth:Infinity;
    const inForeground=(actor:typeof actors[number])=>actor.depth>=foregroundDepth&&(actor.id==='avatar'||tiger.surface==='floor');
    for(const actor of actors)if(actor.depth>=geo.chair.depth&&!inForeground(actor))actor.draw();
    drawChairFront(ctx,geo);
    for(const actor of actors)if(inForeground(actor))actor.draw();

    if (theme.sunbeamAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = theme.sunbeamAlpha;
      ctx.fillStyle = theme.sunbeamColor;
      ctx.beginPath();
      ctx.moveTo(18, 14);
      ctx.lineTo(170, 14);
      ctx.lineTo(212, 225);
      ctx.lineTo(30, 225);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const d of particles.dust) {
      ctx.save();
      ctx.globalAlpha = d.alpha * (timeOfDay === 'night' ? 0.3 : 0.85);
      fillPx(ctx, d.x, d.y, 1, 1, PALETTE.goldBright);
      ctx.restore();
    }
  }

  if (theme.roomTintAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = theme.roomTintAlpha;
    ctx.fillStyle = theme.roomTint;
    const rw = DESKTOP_SIZE.width;
    const rh = DESKTOP_SIZE.height;
    ctx.fillRect(0, 0, rw, rh);
    ctx.restore();
  }

  // Local warm illumination remains visible after the global night tint.
  if(theme.lampGlow>.5){
    drawPixelGlow(ctx,geo.monitor.x+geo.monitor.width,geo.desk.shelfY-26,27,PALETTE.goldLight,theme.lampGlow*.43);
    drawPixelGlow(ctx,geo.monitor.x+geo.monitor.width/2,geo.monitor.midY,24,'#94B8D8',theme.monitorGlow*.18);
  }

  if (showDebug) {
    drawGeometryDebugOverlay(ctx, geo, tiger);
  }

  return hitboxes;
}
/** Isolated original artwork for the development-only comparison gallery. */
export function renderFrontArtworkPreview(
  ctx:CanvasRenderingContext2D,
  frame:Parameters<typeof renderMemoryRoom>[1],
  asset:'desk'|'chair'|'shelf'|'album'|'tiger'|'floor',
):void {
  const geo=computeRoomGeometry();
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  const theme={...frame.environment.theme,lampGlow:0,monitorGlow:0,pcRgbGlow:0};
  switch(asset){
    case 'desk': drawWalnutDeskSetup(ctx,geo,theme,0,null,[]);break;
    case 'chair': drawChairRear(ctx,geo);drawChairFront(ctx,geo);break;
    case 'shelf': drawCreamShelfUnit(ctx,22,96,BOOKSHELF.width,BOOKSHELF.height,0,frame.albums,null,null,[]);break;
    case 'album': if(frame.albums[0])drawSprite(ctx,frame.albums[0].sprite,20,20);break;
    case 'tiger': drawSprite(ctx,TIGER_SPRITES.humanSit.frames[0],20,20);break;
    case 'floor': drawWallsAndWalnutFloor(ctx,104,45,0,0);break;
  }
}

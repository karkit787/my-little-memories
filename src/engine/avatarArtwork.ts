import { deskInteraction } from './deskInteraction';
import { AVATAR_STANDING_WORLD_HEIGHT, rasterAvatar } from './avatarScale';
import { projectWorldPoint, type RoomGeometry } from './geometry';
import type { WorldPoint } from './navigation';
import type { PixelPoint, PixelSpan } from './pixelArt';
import { pixelEllipse } from './pixelArt';
import { PALETTE } from './palette';
import { drawSprite } from './renderer';
import { drawFrontTiger, FRONT_ROOM_BACKING_SCALE } from './tigerScale';
import type { PixelSprite } from './types';
import { projectIso, type Perspective, type WorldBounds, type SupportSurface } from './world';

/** Static review geometry. Navigation and collision can use this physical
 * profile independently of the illustrative bounds of a standing sprite. */
export const AVATAR_ARTWORK_GEOMETRY = {
  floorFootprint: { width: 18, length: 12 },
  navigationClearance: 12,
  seatedFootprint: { width: 24, length: 28 },
  standingWorldHeight: AVATAR_STANDING_WORLD_HEIGHT,
  seatedWorldHeight: 80,
} as const;

export interface AvatarChairOffset { frontX: number; roomX: number; roomDepth: number }

export interface AvatarArtworkPlacement {
  sprite: PixelSprite;
  anchor: PixelPoint;
  frontPosition: WorldPoint;
  roomPosition: WorldPoint;
  support: 'floor' | 'chairSeat';
  /** Optional interaction placement of the original adjustable chair. */
  chairOffset?: AvatarChairOffset;
  frontReduction?: number;
  alreadyRasterized?: boolean;
}

interface LapArtwork {
  avatar:PixelSprite;
  tiger:PixelSprite;
  support:PixelPoint;
}
const lapArtwork=new WeakMap<PixelSprite,LapArtwork>();
export function registerFrontLapArtwork(composite:PixelSprite,artwork:LapArtwork) {
  lapArtwork.set(composite,artwork);
}

/** The same original chair, translated to a desk interaction anchor. */
export function shiftedChairGeometry(geometry: RoomGeometry, offset?: AvatarChairOffset): RoomGeometry {
  if (!offset) return geometry;
  const chair = geometry.chair;
  const dx = offset.frontX;
  return { ...geometry, chair: { ...chair, centerX: chair.centerX + dx,
    seatBounds: { ...chair.seatBounds, x: chair.seatBounds.x + dx },
    bounds: { ...chair.bounds, x: chair.bounds.x + dx },
    occlusionBounds: { ...chair.occlusionBounds, x: chair.occlusionBounds.x + dx },
  } };
}
export function shiftedChairSurface(surface: SupportSurface, offset?: AvatarChairOffset): SupportSurface {
  if (!offset) return surface;
  const rotation = surface.rotation;
  return { ...surface, origin: { ...surface.origin, x: surface.origin.x + offset.roomX, depth: surface.origin.depth + offset.roomDepth },
    rotation: rotation && { ...rotation, radians: Math.atan2(-deskInteraction.heading.depth,-deskInteraction.heading.x), pivotX: rotation.pivotX + offset.roomX, pivotDepth: rotation.pivotDepth + offset.roomDepth },
  };
}

export function avatarArtworkBounds(avatar: AvatarArtworkPlacement): WorldBounds {
  const seated = avatar.support === 'chairSeat';
  const footprint = seated ? AVATAR_ARTWORK_GEOMETRY.seatedFootprint : AVATAR_ARTWORK_GEOMETRY.floorFootprint;
  const position = avatar.roomPosition;
  return {
    x: position.x - footprint.width / 2,
    depth: position.depth - footprint.length / 2,
    elevation: seated ? 0 : position.elevation,
    ...footprint,
    height: seated ? AVATAR_ARTWORK_GEOMETRY.seatedWorldHeight : AVATAR_ARTWORK_GEOMETRY.standingWorldHeight,
  };
}

export function drawAvatarArtwork(ctx: CanvasRenderingContext2D, avatar: AvatarArtworkPlacement, perspective: Perspective, rows?: { from: number; to: number }): PixelPoint {
  const raster = avatar.alreadyRasterized ? avatar : rasterAvatar(avatar, perspective, avatar.frontReduction);
  const position = avatar.roomPosition;
  const support = perspective === 'front' ? projectWorldPoint(avatar.frontPosition) : projectIso(position.x, position.depth, position.elevation);
  const origin = { x: Math.round(support.x - raster.anchor.x), y: Math.round(support.y - raster.anchor.y) };
  if (avatar.support === 'floor') {
    ctx.save();
    ctx.globalAlpha = .23;
    pixelEllipse(ctx, support.x, support.y, AVATAR_ARTWORK_GEOMETRY.floorFootprint.width / 2, 2, PALETTE.ink);
    ctx.restore();
  }
  if (rows) {
    ctx.save();ctx.beginPath();ctx.rect(origin.x,origin.y+rows.from,raster.sprite.width,rows.to-rows.from);ctx.clip();
  }
  const lap=perspective==='front'&&ctx.getTransform().a>=FRONT_ROOM_BACKING_SCALE?lapArtwork.get(raster.sprite):undefined;
  if(lap){
    drawSprite(ctx,lap.avatar,origin.x,origin.y);
    ctx.save();ctx.beginPath();ctx.rect(origin.x,origin.y,lap.avatar.width,lap.avatar.height);ctx.clip();
    drawFrontTiger(ctx,lap.tiger,origin.x+lap.support.x,origin.y+lap.support.y);
    // The original foreground hand pixels cradle the native-resolution cat.
    const hands=new Set(['l','m','n','s','b']);
    lap.avatar.rows.forEach((row,y)=>{
      if(y<=lap.avatar.height*.78)return;
      [...row].forEach((key,x)=>{
        if(hands.has(key)&&lap.avatar.palette[key]){
          ctx.fillStyle=lap.avatar.palette[key]!;
          ctx.fillRect(origin.x+x,origin.y+y,1,1);
        }
      });
    });
    ctx.restore();
  }else drawSprite(ctx, raster.sprite, origin.x, origin.y);
  if(rows)ctx.restore();
  return origin;
}

const maskCache = new WeakMap<PixelSprite, PixelSpan[]>();
/** Occlusion follows the actual opaque pixels, never the collision envelope. */
export function avatarArtworkMask(sprite: PixelSprite): PixelSpan[] {
  const cached = maskCache.get(sprite);
  if (cached) return cached;
  const spans: PixelSpan[] = [];
  sprite.rows.forEach((row, y) => {
    let from = -1;
    for (let x = 0; x <= sprite.width; x++) {
      if (sprite.palette[row[x]]) {
        if (from < 0) from = x;
      } else if (from >= 0) {
        spans.push({ y, from, to: x });
        from = -1;
      }
    }
  });
  maskCache.set(sprite, spans);
  return spans;
}

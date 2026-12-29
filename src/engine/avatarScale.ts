import type { AvatarAnimationFrame } from './avatarAnimationTypes';
import type { PixelSprite } from './types';
import { ISO_SCALE, type Perspective } from './world';

export const FRONT_AVATAR_REDUCTION = 15;
export const AVATAR_STANDING_WORLD_HEIGHT = 104;
const NATIVE_HEIGHT = { front: 128, isometric: 108 };
// The direct front projection has an authored sprite-to-world height ratio.
const FRONT_VERTICAL_PROJECTION = NATIVE_HEIGHT.front / AVATAR_STANDING_WORLD_HEIGHT;
export function avatarScale(view: Perspective, reduction = FRONT_AVATAR_REDUCTION) {
  const projectedHeight = view === 'front' ? AVATAR_STANDING_WORLD_HEIGHT * FRONT_VERTICAL_PROJECTION * (1 - reduction / 100) : Math.round(AVATAR_STANDING_WORLD_HEIGHT * ISO_SCALE);
  return projectedHeight / NATIVE_HEIGHT[view];
}
export const AVATAR_LOGICAL_FRAME = { width: 144, height: 180, anchor: { x: 72, y: 140 } };
const cache = new WeakMap<PixelSprite, Map<string, AvatarAnimationFrame>>();
/** Sample in support-relative coordinates. Every frame uses the same projection
 * factor, including trimmed frames and chair-supported poses. */
export function rasterAvatar(frame: AvatarAnimationFrame, view: Perspective, reduction = FRONT_AVATAR_REDUCTION): AvatarAnimationFrame {
  const scale = avatarScale(view, reduction);
  if (scale === 1) return frame;
  const { sprite, anchor } = frame;
  const key = `${scale}:${anchor.x}:${anchor.y}:${frame.support}`;
  let variants = cache.get(sprite);
  if (!variants) { variants = new Map(); cache.set(sprite, variants); }
  const cached = variants.get(key);
  if (cached) return cached;
  const left = Math.round(-anchor.x * scale), top = Math.round(-anchor.y * scale);
  const right = Math.round((sprite.width - 1 - anchor.x) * scale), bottom = Math.round((sprite.height - 1 - anchor.y) * scale);
  const rows = Array.from({ length: bottom - top + 1 }, (_, y) => {
    const sy = Math.min(sprite.height - 1, Math.max(0, Math.round((y + top) / scale + anchor.y)));
    return Array.from({ length: right - left + 1 }, (_, x) => {
      const sx = Math.min(sprite.width - 1, Math.max(0, Math.round((x + left) / scale + anchor.x)));
      return sprite.rows[sy][sx];
    }).join('');
  });
  const result = { ...frame, anchor: { x: -left, y: -top }, sprite: { ...sprite, width: rows[0].length, height: rows.length, rows } };
  variants.set(key, result);
  return result;
}
export function avatarFrameMetrics(frame: AvatarAnimationFrame) {
  const { sprite, anchor } = frame;
  let left = sprite.width, right = -1, top = sprite.height, bottom = -1;
  sprite.rows.forEach((row, y) => [...row].forEach((key, x) => {
    if (!sprite.palette[key]) return;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }));
  // The lowest opaque runs preserve the actual contact pixels independently of
  // the central support anchor. On a chair the support is at the hip instead.
  const contacts: { x: number; y: number }[] = [];
  if (bottom >= 0) {
    let start = -1;
    for (let x = 0; x <= sprite.width; x++) {
      if (sprite.palette[sprite.rows[bottom][x]]) { if (start < 0) start = x; }
      else if (start >= 0) { contacts.push({ x: Math.round((start + x - 1) / 2), y: bottom }); start = -1; }
    }
  }
  return { contacts, trimOffset: { x: AVATAR_LOGICAL_FRAME.anchor.x - anchor.x, y: AVATAR_LOGICAL_FRAME.anchor.y - anchor.y }, occupied: { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }, anchor };
}

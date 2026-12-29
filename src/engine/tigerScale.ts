import type { PixelSprite } from './types';

export const FRONT_TIGER_SCALE = 1.35;
export const FRONT_TIGER_ANCHOR = { x: 12, y: 17 };
const cache = new WeakMap<PixelSprite, Map<number, PixelSprite>>();

/** A fixed support-relative raster for every frame, including fully transparent rows. */
export function rasterFrontTiger(sprite: PixelSprite, scale = FRONT_TIGER_SCALE): PixelSprite {
  if (scale === 1) return sprite;
  let variants = cache.get(sprite);
  if (!variants) { variants = new Map(); cache.set(sprite, variants); }
  const cached = variants.get(scale);
  if (cached) return cached;
  const width = Math.round(sprite.width * scale), height = Math.round(sprite.height * scale);
  const rows = Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>sprite.rows[Math.min(sprite.height-1,Math.floor(y/scale))][Math.min(sprite.width-1,Math.floor(x/scale))]).join(''));
  const result = {...sprite,width,height,rows};
  variants.set(scale,result);
  return result;
}

import type { PixelSprite } from './types';
import { drawSprite } from './renderer';
import { IDENTITY_ANCHOR, IDENTITY_SCALE } from './sprites/frontTigerDesign';

export const FRONT_TIGER_SCALE = IDENTITY_SCALE;
export const FRONT_TIGER_ANCHOR = IDENTITY_ANCHOR;
export const FRONT_ROOM_BACKING_SCALE = 4;
// The interaction envelope and contact shadow retain their original room
// dimensions independently of the newly authored artwork.
export const FRONT_TIGER_LOGICAL = {width:32,height:27,anchor:{x:12*1.35,y:17*1.35}};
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

/** Paint the native grid at the support point. The live front canvas has
 * four backing cells per room unit, so each artwork cell is exactly 3 Ã— 3.
 * Logical-resolution review canvases use the existing nearest-cell raster. */
export function drawFrontTiger(ctx:CanvasRenderingContext2D,sprite:PixelSprite,x:number,y:number,
  options?:{flipX?:boolean;highlightColor?:string},scale=FRONT_TIGER_SCALE):void {
  const transform=ctx.getTransform();
  const backing=transform.a;
  if(backing>=FRONT_ROOM_BACKING_SCALE&&Number.isInteger(backing*scale)&&transform.a===transform.d&&transform.b===0&&transform.c===0){
    ctx.save();
    ctx.translate(Math.round(x*backing)/backing,Math.round(y*backing)/backing);
    ctx.scale(scale,scale);
    drawSprite(ctx,sprite,-FRONT_TIGER_ANCHOR.x,-FRONT_TIGER_ANCHOR.y,options);
    ctx.restore();
  }else{
    drawSprite(ctx,rasterFrontTiger(sprite,scale),Math.round(x)-Math.round(FRONT_TIGER_ANCHOR.x*scale),
      Math.round(y)-Math.round(FRONT_TIGER_ANCHOR.y*scale),options);
  }
}

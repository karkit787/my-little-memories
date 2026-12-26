import { PixelSprite } from './types';

/**
 * Draws a palette-indexed PixelSprite onto a 2D canvas context at integer coordinates.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  x: number,
  y: number,
  options?: {
    flipX?: boolean;
    highlightColor?: string;
  }
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const flipX = options?.flipX ?? false;

  if (options?.highlightColor) {
    ctx.fillStyle = options.highlightColor;
    for (let row = 0; row < sprite.rows.length; row++) {
      const line = sprite.rows[row];
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (sprite.palette[ch]) {
          const px = flipX ? ix + (sprite.width - 1 - col) : ix + col;
          const py = iy + row;
          ctx.fillRect(px - 1, py, 1, 1);
          ctx.fillRect(px + 1, py, 1, 1);
          ctx.fillRect(px, py - 1, 1, 1);
          ctx.fillRect(px, py + 1, 1, 1);
        }
      }
    }
  }

  for (let row = 0; row < sprite.rows.length; row++) {
    const line = sprite.rows[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const color = sprite.palette[ch];
      if (!color) continue;
      const px = flipX ? ix + (sprite.width - 1 - col) : ix + col;
      ctx.fillStyle = color;
      ctx.fillRect(px, iy + row, 1, 1);
    }
  }
}

/**
 * Helper to fill a pixel-aligned rectangle.
 */
export function fillPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draws a 1px dithered checkerboard rectangle for soft pixel shadows or textures.
 */
export function fillDitherRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 0.25
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const ix = Math.round(x);
  const iy = Math.round(y);
  for (let py = 0; py < h; py++) {
    for (let px = (py % 2); px < w; px += 2) {
      ctx.fillRect(ix + px, iy + py, 1, 1);
    }
  }
  ctx.restore();
}

/**
 * Draws a stepped pixel-art radial glow (concentric dithered rings) so lighting
 * stays authentic to the low-resolution pixel grid.
 */
export function drawPixelGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  intensity: number
): void {
  if (intensity <= 0.02) return;
  const r2 = radius * radius;
  const innerR2 = (radius * 0.45) * (radius * 0.45);
  const ix = Math.round(cx);
  const iy = Math.round(cy);

  ctx.save();
  ctx.fillStyle = color;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      if (d2 <= innerR2) {
        ctx.globalAlpha = 0.26 * intensity;
        ctx.fillRect(ix + dx, iy + dy, 1, 1);
      } else if ((dx + dy) % 2 === 0) {
        const falloff = 1 - Math.sqrt(d2) / radius;
        ctx.globalAlpha = 0.22 * falloff * intensity;
        ctx.fillRect(ix + dx, iy + dy, 1, 1);
      }
    }
  }
  ctx.restore();
}

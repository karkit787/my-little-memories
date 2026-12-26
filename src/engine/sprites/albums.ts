import { PALETTE } from '../palette';
import { PixelSprite } from '../types';

export interface AlbumSpriteSpec {
  id: string;
  baseColor: string;
  lightColor: string;
  darkColor: string;
  accentColor: string;
  width: number;
  height: number;
  motif: 'heart' | 'leaf' | 'sun' | 'star' | 'wave' | 'camera';
}

/**
 * Generates a detailed pixel-art book spine sprite with top highlight,
 * side shading, decorative spine bands, and a central pixel motif.
 */
export function buildAlbumSpineSprite(spec: AlbumSpriteSpec): PixelSprite {
  const { width, height, baseColor, lightColor, darkColor, accentColor, motif } = spec;
  const rows: string[] = [];

  for (let y = 0; y < height; y++) {
    let row = '';
    for (let x = 0; x < width; x++) {
      // Outer outline
      if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
        row += 'k';
        continue;
      }
      // Top bevel highlight
      if (y === 1) {
        row += 'L';
        continue;
      }
      // Left highlight edge & right shadow edge
      if (x === 1) {
        row += 'L';
        continue;
      }
      if (x === width - 2) {
        row += 'D';
        continue;
      }
      // Decorative spine bands near top and bottom
      if (y === 4 || y === height - 5) {
        row += 'A';
        continue;
      }
      row += 'B';
    }
    rows.push(row);
  }

  // Stamp a tiny 3x3 or 3x4 pixel motif in the center of the spine
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const setPx = (px: number, py: number, ch: string) => {
    if (py > 1 && py < height - 2 && px > 1 && px < width - 2) {
      const line = rows[py];
      rows[py] = line.slice(0, px) + ch + line.slice(px + 1);
    }
  };

  if (motif === 'heart') {
    setPx(cx - 1, cy - 1, 'A');
    setPx(cx + 1, cy - 1, 'A');
    setPx(cx - 1, cy, 'A');
    setPx(cx, cy, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx, cy + 1, 'A');
  } else if (motif === 'star') {
    setPx(cx, cy - 1, 'A');
    setPx(cx - 1, cy, 'A');
    setPx(cx, cy, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx, cy + 1, 'A');
  } else if (motif === 'leaf') {
    setPx(cx + 1, cy - 1, 'A');
    setPx(cx, cy, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx - 1, cy + 1, 'A');
    setPx(cx, cy + 1, 'A');
  } else if (motif === 'sun') {
    setPx(cx, cy - 1, 'A');
    setPx(cx, cy, 'A');
    setPx(cx - 1, cy, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx, cy + 1, 'A');
  } else if (motif === 'wave') {
    setPx(cx - 1, cy, 'A');
    setPx(cx, cy - 1, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx - 1, cy + 1, 'A');
    setPx(cx + 1, cy + 1, 'A');
  } else if (motif === 'camera') {
    setPx(cx - 1, cy - 1, 'A');
    setPx(cx, cy - 1, 'A');
    setPx(cx + 1, cy - 1, 'A');
    setPx(cx - 1, cy, 'A');
    setPx(cx + 1, cy, 'A');
    setPx(cx - 1, cy + 1, 'A');
    setPx(cx, cy + 1, 'A');
    setPx(cx + 1, cy + 1, 'A');
  }

  return {
    width,
    height,
    rows,
    palette: {
      '.': null,
      k: PALETTE.ink,
      B: baseColor,
      L: lightColor,
      D: darkColor,
      A: accentColor,
    },
  };
}

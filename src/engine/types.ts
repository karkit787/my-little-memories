export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';

export type PaletteMap = Record<string, string | null>;

export interface PixelSprite {
  width: number;
  height: number;
  rows: string[];
  palette: PaletteMap;
}

export interface AnimatedSprite {
  frames: PixelSprite[];
  frameDurationMs: number;
}

export interface InteractiveHitbox {
  id: string;
  kind: 'album' | 'cat' | 'object';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  subtitle?: string;
  polygon?: { x: number; y: number }[];
  occludedBy?: { x: number; y: number }[][];
}

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export interface CloudParticle {
  x: number;
  y: number;
  speed: number;
}

export interface HeartParticle {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
}



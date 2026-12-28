import type { PixelPoint } from './pixelArt';
import type { PixelSprite } from './types';

export interface AvatarAnimationFrame {
  sprite: PixelSprite;
  anchor: PixelPoint;
  support: 'floor' | 'chairSeat';
}

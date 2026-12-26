import type { Album } from './mockAlbums';
import { PALETTE } from '@/engine/palette';

const covers = [
  [PALETTE.albumPink, PALETTE.albumPinkLight, PALETTE.albumPinkDark, PALETTE.wallBright, 'heart'],
  [PALETTE.albumBlue, PALETTE.albumBlueLight, PALETTE.albumBlueDark, PALETTE.goldBright, 'wave'],
  [PALETTE.albumSage, PALETTE.albumSageLight, PALETTE.albumSageDark, PALETTE.wallBright, 'leaf'],
  [PALETTE.albumOchre, PALETTE.albumOchreLight, PALETTE.albumOchreDark, PALETTE.ink, 'sun'],
  [PALETTE.albumTerracotta, PALETTE.albumTerracottaLight, PALETTE.albumTerracottaDark, PALETTE.goldBright, 'star'],
  [PALETTE.albumPlum, PALETTE.albumPlumLight, PALETTE.albumPlumDark, PALETTE.wallBright, 'camera'],
] as const;

export const SHELF_ALBUMS: Album[] = covers.map(([coverColor, coverLight, coverDark, accentColor, motif], index) => ({
  id: 'shelf-' + index,
  title: 'Memory album ' + (index + 1),
  dateRange: '',
  description: '',
  coverColor, coverLight, coverDark, accentColor, motif,
  photos: [],
}));

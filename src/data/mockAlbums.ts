import { PALETTE } from '@/engine/palette';
import { AlbumSpriteSpec } from '@/engine/sprites/albums';

export interface PhotoMemory {
  id: string;
  src: string;
  previewSrc?: string;
  caption: string;
  date: string;
  location?: string;
  note?: string;
  rotation: number;
  sticker?: 'tape' | 'heart' | 'leaf' | 'star';
}

export interface Album {
  id: string;
  title: string;
  dateRange: string;
  description: string;
  coverColor: string;
  coverLight: string;
  coverDark: string;
  accentColor: string;
  motif: AlbumSpriteSpec['motif'];
  photos: PhotoMemory[];
  parentId?: string | null;
  children?: Album[];
  coverPhoto?: PhotoMemory;
  directPhotoCount?: number;
  recursivePhotoCount?: number;
  createdTime?: string;
  modifiedTime?: string;
}

export const MOCK_ALBUMS: Album[] = [
  {
    id: 'kyoto-autumn',
    title: 'Autumn in Kyoto',
    dateRange: 'Nov 2024',
    description:
      'Quiet temple gardens, red maple leaves along stone paths, and warm matcha after light rain.',
    coverColor: PALETTE.albumPink,
    coverLight: PALETTE.albumPinkLight,
    coverDark: PALETTE.albumPinkDark,
    accentColor: PALETTE.wallBright,
    motif: 'heart',
    photos: [
      {
        id: 'kyoto-1',
        src: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=85',
        caption: 'Morning mist over the pagoda',
        date: 'Nov 12, 2024',
        location: 'Higashiyama, Kyoto',
        note: 'We woke up at 6am to walk the stone streets before the shops opened.',
        rotation: -2,
        sticker: 'tape',
      },
      {
        id: 'kyoto-2',
        src: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1200&q=85',
        caption: 'Lanterns glowing at dusk',
        date: 'Nov 13, 2024',
        location: 'Gion District',
        note: 'The paper lanterns warmed the whole alley as rain began to fall.',
        rotation: 1.5,
        sticker: 'star',
      },
      {
        id: 'kyoto-3',
        src: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1200&q=85',
        caption: 'Red maples by the wooden bridge',
        date: 'Nov 14, 2024',
        location: 'Arashiyama',
        note: 'Saved two pressed maple leaves inside the back cover of this book.',
        rotation: -1.5,
        sticker: 'leaf',
      },
      {
        id: 'kyoto-4',
        src: 'https://images.unsplash.com/photo-1504198453319-5ce911bafcde?auto=format&fit=crop&w=1200&q=85',
        caption: 'Quiet afternoon tea house',
        date: 'Nov 15, 2024',
        location: 'Uji',
        note: 'Sweet chestnuts and roasted green tea by the window.',
        rotation: 2,
        sticker: 'heart',
      },
    ],
  },
  {
    id: 'summer-coast',
    title: 'Sea Glass & Salt Air',
    dateRange: 'Jul 2024',
    description:
      'Long bicycle rides along the coast, tide pools at low water, and peach sunsets.',
    coverColor: PALETTE.albumBlue,
    coverLight: PALETTE.albumBlueLight,
    coverDark: PALETTE.albumBlueDark,
    accentColor: PALETTE.goldBright,
    motif: 'wave',
    photos: [
      {
        id: 'coast-1',
        src: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85',
        caption: 'First glimpse of the bay',
        date: 'Jul 04, 2024',
        location: 'Point Reyes',
        note: 'Found three pieces of frosted green sea glass near the rocks.',
        rotation: 1.5,
        sticker: 'tape',
      },
      {
        id: 'coast-2',
        src: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=85',
        caption: 'Golden hour across the water',
        date: 'Jul 05, 2024',
        location: 'Big Sur',
        note: 'The air smelled like wild sage and cedarwood.',
        rotation: -2,
        sticker: 'star',
      },
      {
        id: 'coast-3',
        src: 'https://images.unsplash.com/photo-1473116763249-2faaef81ccda?auto=format&fit=crop&w=1200&q=85',
        caption: 'Footprints before the tide came in',
        date: 'Jul 06, 2024',
        location: 'Carmel',
        rotation: 1,
        sticker: 'tape',
      },
    ],
  },
  {
    id: 'botanical-garden',
    title: 'Greenhouse Afternoons',
    dateRange: 'May 2024',
    description:
      'Glasshouses filled with ferns, warm humidity on camera lenses, and slow Sunday sketches.',
    coverColor: PALETTE.albumSage,
    coverLight: PALETTE.albumSageLight,
    coverDark: PALETTE.albumSageDark,
    accentColor: PALETTE.wallBright,
    motif: 'leaf',
    photos: [
      {
        id: 'garden-1',
        src: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=1200&q=85',
        caption: 'Sunlit fern corner',
        date: 'May 11, 2024',
        location: 'Conservatory of Flowers',
        note: 'Brought the 35mm rangefinder and a small notebook.',
        rotation: -1.5,
        sticker: 'leaf',
      },
      {
        id: 'garden-2',
        src: 'https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?auto=format&fit=crop&w=1200&q=85',
        caption: 'Terracotta pots on the bench',
        date: 'May 12, 2024',
        location: 'Botanical Gardens',
        rotation: 2,
        sticker: 'tape',
      },
    ],
  },
  {
    id: 'sunday-mornings',
    title: 'Sunday Mornings',
    dateRange: 'Feb 2024',
    description:
      'Homemade cinnamon toast, Tiger sleeping in sunbeams, and old records spinning.',
    coverColor: PALETTE.albumOchre,
    coverLight: PALETTE.albumOchreLight,
    coverDark: PALETTE.albumOchreDark,
    accentColor: PALETTE.ink,
    motif: 'sun',
    photos: [
      {
        id: 'sunday-1',
        src: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85',
        caption: 'Pour-over coffee at 9am',
        date: 'Feb 18, 2024',
        location: 'Home Kitchen',
        note: 'Rain tapped against the kitchen window all morning.',
        rotation: 1,
        sticker: 'heart',
      },
      {
        id: 'sunday-2',
        src: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1200&q=85',
        caption: 'Afternoon nap by the window',
        date: 'Feb 25, 2024',
        location: 'Living Room',
        rotation: -2,
        sticker: 'tape',
      },
    ],
  },
  {
    id: 'cabin-winter',
    title: 'Cedar Cabin',
    dateRange: 'Dec 2023',
    description:
      'Woodsmoke, wool blankets, board games by lamplight, and frost on pine needles.',
    coverColor: PALETTE.albumTerracotta,
    coverLight: PALETTE.albumTerracottaLight,
    coverDark: PALETTE.albumTerracottaDark,
    accentColor: PALETTE.goldBright,
    motif: 'star',
    photos: [
      {
        id: 'cabin-1',
        src: 'https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1200&q=85',
        caption: 'The cabin among the pines',
        date: 'Dec 22, 2023',
        location: 'Lake Tahoe',
        note: 'First snow started right after we lit the fireplace.',
        rotation: -1.5,
        sticker: 'star',
      },
      {
        id: 'cabin-2',
        src: 'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=85',
        caption: 'Warm light through frosted glass',
        date: 'Dec 23, 2023',
        location: 'Lake Tahoe',
        rotation: 2,
        sticker: 'tape',
      },
    ],
  },
  {
    id: 'film-roll-04',
    title: '35mm Roll #04',
    dateRange: 'Sep 2023',
    description:
      'Unplanned snapshots from a single roll of Portra 400—bookstores, trains, and late light.',
    coverColor: PALETTE.albumPlum,
    coverLight: PALETTE.albumPlumLight,
    coverDark: PALETTE.albumPlumDark,
    accentColor: PALETTE.wallBright,
    motif: 'camera',
    photos: [
      {
        id: 'film-1',
        src: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1200&q=85',
        caption: 'Corner used bookshop',
        date: 'Sep 09, 2023',
        location: 'Portland',
        note: 'Found a 1978 field guide to wildflowers.',
        rotation: 1.5,
        sticker: 'tape',
      },
      {
        id: 'film-2',
        src: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=1200&q=85',
        caption: 'Late afternoon train window',
        date: 'Sep 14, 2023',
        location: 'Coast Starlight',
        rotation: -1.5,
        sticker: 'star',
      },
    ],
  },
];

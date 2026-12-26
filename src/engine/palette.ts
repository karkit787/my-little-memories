import { TimeOfDay } from './types';

/**
 * Cohesive warm & muted pixel-art palette tailored to the user's bedroom & Tiger.
 * Hue-shifted shadows and highlights for depth without harsh pure-black outlines.
 */
export const PALETTE = {
  // Deep warm charcoal-ink (never pure #000000)
  ink: '#211B1A',
  inkSoft: '#352C29',

  // Cream-white walls & shelving units
  wallBright: '#FAF6EE',
  wallBase: '#F2ECE1',
  wallShadow: '#DFD6C7',
  wallDeep: '#C7BCA9',

  // Dark walnut wood (desk & plank flooring)
  walnutHighlight: '#A36B43',
  walnutLight: '#855331',
  walnutMid: '#683E23',
  walnutDark: '#4B2B17',
  walnutDeep: '#311B0E',

  // Blacks & dark greys (monitor, chair, desk legs, PC, window frames)
  metalLight: '#6E7178',
  metalMid: '#4A4D54',
  metalDark: '#303238',
  metalDeep: '#1D1E23',

  // Cool greys (laptop, bed frame, fan)
  greyLight: '#B8BDC4',
  greyMid: '#8B919A',
  greyDark: '#60656E',

  // Setup accents (teal keyboard, red mic/mat, turquoise PC RGB)
  tealLight: '#8CBDB4',
  tealDark: '#52857D',
  redBright: '#E8534A',
  redMid: '#B83430',
  redDark: '#732122',
  rgbCyan: '#4CE0D2',
  rgbCyanSoft: '#2D9E96',

  // Soft warm gold (lamp light, morning/dusk sun)
  goldBright: '#FFF2C6',
  goldLight: '#F5D27F',
  goldMid: '#DFAA4E',

  // Muted pastel album covers
  albumPink: '#D9A39E',
  albumPinkLight: '#EFC6C2',
  albumPinkDark: '#A86F6B',
  albumBlue: '#8FA8BD',
  albumBlueLight: '#B2C6D6',
  albumBlueDark: '#5F778C',
  albumSage: '#8AA387',
  albumSageLight: '#B0C7AD',
  albumSageDark: '#5B7358',
  albumOchre: '#DFB16E',
  albumOchreLight: '#F2CE96',
  albumOchreDark: '#AD8040',
  albumTerracotta: '#CC836A',
  albumTerracottaLight: '#E3A48E',
  albumTerracottaDark: '#995843',
  albumPlum: '#A68596',
  albumPlumLight: '#C4A7B6',
  albumPlumDark: '#755767',

  // Tiger's distinctive plush grey-taupe & cream fur + olive-green eyes
  tigerFurDark: '#57504A',
  tigerFurMid: '#7D756D',
  tigerFurLight: '#A2998F',
  tigerTaupe: '#B5A897',
  tigerCream: '#E8DCC8',
  tigerCreamBright: '#F4ECE0',
  tigerEye: '#8C9E54',
  tigerEyeLight: '#B2C478',
  tigerNose: '#C98A82',
  heartPink: '#E87A82',
  heartLight: '#F7B5BA',
} as const;

export interface TimeTheme {
  skyTop: string;
  skyBottom: string;
  sunOrMoonColor: string;
  treeSilhouette: string;
  roomTint: string;
  roomTintAlpha: number;
  sunbeamColor: string;
  sunbeamAlpha: number;
  lampGlow: number;
  monitorGlow: number;
  pcRgbGlow: number;
  micGlow: number;
  showStars: boolean;
  label: string;
}

export const TIME_THEMES: Record<TimeOfDay, TimeTheme> = {
  morning: {
    skyTop: '#B8D4E8',
    skyBottom: '#F5EAD6',
    sunOrMoonColor: '#FFF3CC',
    treeSilhouette: '#7E9982',
    roomTint: '#FFF6E3',
    roomTintAlpha: 0.04,
    sunbeamColor: '#FFF3CC',
    sunbeamAlpha: 0.16,
    lampGlow: 0.15,
    monitorGlow: 0.25,
    pcRgbGlow: 0.35,
    micGlow: 0.55,
    showStars: false,
    label: 'Morning',
  },
  afternoon: {
    skyTop: '#96C2E0',
    skyBottom: '#ECE3D3',
    sunOrMoonColor: '#FFE8A3',
    treeSilhouette: '#6B8A6E',
    roomTint: '#FFF8EC',
    roomTintAlpha: 0.02,
    sunbeamColor: '#FFEBA8',
    sunbeamAlpha: 0.14,
    lampGlow: 0.2,
    monitorGlow: 0.3,
    pcRgbGlow: 0.45,
    micGlow: 0.65,
    showStars: false,
    label: 'Afternoon',
  },
  sunset: {
    skyTop: '#6C5E85',
    skyBottom: '#E69A75',
    sunOrMoonColor: '#F5B576',
    treeSilhouette: '#4E4457',
    roomTint: '#D97B54',
    roomTintAlpha: 0.14,
    sunbeamColor: '#F5AD6E',
    sunbeamAlpha: 0.22,
    lampGlow: 0.72,
    monitorGlow: 0.65,
    pcRgbGlow: 0.75,
    micGlow: 0.85,
    showStars: false,
    label: 'Sunset',
  },
  night: {
    skyTop: '#1A2138',
    skyBottom: '#2B3659',
    sunOrMoonColor: '#F4ECE0',
    treeSilhouette: '#161C2E',
    roomTint: '#182038',
    roomTintAlpha: 0.42,
    sunbeamColor: '#8FA8D6',
    sunbeamAlpha: 0.06,
    lampGlow: 1.0,
    monitorGlow: 0.9,
    pcRgbGlow: 1.0,
    micGlow: 1.0,
    showStars: true,
    label: 'Night',
  },
};

export function getTimeOfDayFromHour(hour: number): TimeOfDay {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

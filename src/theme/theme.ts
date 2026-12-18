import type { Status } from '../nutrition/targets.ts';
import type { NutrientGroup } from '../nutrition/nutrients.ts';

/** Night-sky palette: Icelandic aurora over snow-capped mountains. */
export const C = {
  skyTop: '#03060F',
  skyMid: '#081329',
  skyLow: '#0E2442',
  horizon: '#16395A',

  aurora: '#5CFFB0',
  auroraTeal: '#2FE3D2',
  auroraViolet: '#9B7BFF',
  auroraPink: '#F07BE8',

  text: '#EEF4FF',
  textDim: '#A9B8D6',
  textFaint: '#6E7FA3',

  glass: 'rgba(14, 24, 48, 0.62)',
  glassStrong: 'rgba(10, 18, 38, 0.86)',
  glassBorder: 'rgba(160, 200, 255, 0.12)',
  hairline: 'rgba(160, 200, 255, 0.08)',
  track: 'rgba(160, 200, 255, 0.10)',

  low: '#FF7B8F',
  below: '#FFC56E',
  good: '#5CFFB0',
  high: '#FFB45E',
  over: '#FF5470',
  info: '#8FB4FF',
};

export const STATUS_COLOR: Record<Status, string> = {
  none: C.info,
  low: C.low,
  below: C.below,
  good: C.good,
  high: C.high,
  over: C.over,
};

export const STATUS_LABEL: Record<Status, string> = {
  none: 'Tracked',
  low: 'Low',
  below: 'Getting there',
  good: 'On track',
  high: 'Near limit',
  over: 'Over limit',
};

/** Each group gets its own band of aurora colour, used for bar fills and accents. */
export const GROUP_GRADIENT: Record<NutrientGroup, [string, string]> = {
  energy: ['#5CFFB0', '#2FE3D2'],
  macros: ['#2FE3D2', '#5CC8FF'],
  fats: ['#FFD27A', '#FF9F6B'],
  vitamins: ['#5CFFB0', '#B7FF6B'],
  minerals: ['#7FA8FF', '#9B7BFF'],
  amino: ['#C77BFF', '#F07BE8'],
  other: ['#5CC8FF', '#8FB4FF'],
  trace: ['#8FA3C7', '#A9B8D6'],
};

export const R = { sm: 10, md: 16, lg: 22, xl: 28 };
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const F = {
  hero: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.8, color: C.text },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.4, color: C.text },
  heading: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2, color: C.text },
  body: { fontSize: 15, fontWeight: '400' as const, color: C.text, lineHeight: 21 },
  small: { fontSize: 13, fontWeight: '400' as const, color: C.textDim, lineHeight: 18 },
  tiny: { fontSize: 11, fontWeight: '600' as const, color: C.textFaint, letterSpacing: 0.6, textTransform: 'uppercase' as const },
  num: { fontVariant: ['tabular-nums' as const] },
};

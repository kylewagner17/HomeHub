/**
 * Quiet paper palette: warm background, one green accent for the main action,
 * and muted text for everything secondary. One accent keeps taps obvious.
 */
export const colors = {
  bg: '#F6F5F2',
  surface: '#FFFFFF',
  ink: '#1C1B19',
  muted: '#6E6A64',
  placeholder: '#9A958C',
  line: '#E6E3DC',
  accent: '#1B6B4A',
  accentSoft: '#E7F3EC',
  danger: '#A33B32',
  dangerSoft: '#F8E8E6',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  pill: 999,
} as const;

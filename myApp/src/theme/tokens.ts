/**
 * HairMaxxing Studio Design System Tokens
 *
 * Refined neutral dark palette for a clinical, modern grooming & trichology product.
 * Intentionally avoids green-tinted backgrounds, neon glows, and excessive rounding.
 */

import { Platform } from 'react-native';

export const STUDIO = {
  // Surfaces
  bg: '#0B0C0E',
  bgSubtle: '#0E1013',
  surface: '#121418',
  surfaceElevated: '#181B21',
  surfaceInset: '#0F1115',
  sidebar: '#0E0F12',

  // Borders
  border: '#23262E',
  borderSubtle: '#1B1E24',
  borderStrong: '#343946',

  // Typography colors
  text: '#F3F4F6',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  textInverse: '#0B0C0E',

  // Brand & Accents
  accent: '#F3F4F6',       // Monochrome alabaster primary CTA
  brand: '#C9A96E',        // Restrained brushed champagne
  brandSoft: 'rgba(201, 169, 110, 0.12)',
  brandBorder: 'rgba(201, 169, 110, 0.30)',

  // Semantic data colors (muted, clinical)
  positive: '#3E9B78',
  positiveSoft: 'rgba(62, 155, 120, 0.12)',
  positiveBorder: 'rgba(62, 155, 120, 0.28)',

  warning: '#D49A45',
  warningSoft: 'rgba(212, 154, 69, 0.12)',
  warningBorder: 'rgba(212, 154, 69, 0.28)',

  danger: '#D45B5B',
  dangerSoft: 'rgba(212, 91, 91, 0.12)',
  dangerBorder: 'rgba(212, 91, 91, 0.28)',

  info: '#6E8FBD',
  infoSoft: 'rgba(110, 143, 189, 0.12)',

  // Radii (disciplined, architectural)
  radius: {
    xs: 4,
    sm: 6,
    md: 8,
    lg: 12,
    xl: 14,
    pill: 999,
  },

  // Spacing scale (4pt base)
  space: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  // Layout breakpoints & sizing
  layout: {
    sidebarWidth: 236,
    desktopBreakpoint: 900,
    tabletBreakpoint: 680,
    maxContentWidth: 1020,
  },

  // Tabular numerals helper for scores, stats, dates & prices
  tabular: {
    fontVariant: ['tabular-nums' as const],
  },

  // Subtle web-only polish
  webOutlineNone: Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {},
  webPointer: Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {},
};

export function getScoreTone(score: number): { color: string; soft: string; label: string } {
  if (score >= 7.0) {
    return { color: STUDIO.positive, soft: STUDIO.positiveSoft, label: 'Strong' };
  }
  if (score >= 5.2) {
    return { color: STUDIO.brand, soft: STUDIO.brandSoft, label: 'Moderate' };
  }
  return { color: STUDIO.warning, soft: STUDIO.warningSoft, label: 'Focus' };
}

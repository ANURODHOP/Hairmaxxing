/**
 * Hairmaxxing — Warm Atelier Design System
 *
 * Rich espresso-charcoal surfaces, warm ivory typography, editorial Fraunces serif
 * headings paired with Plus Jakarta Sans UI type, burnished copper brand accent,
 * and muted eucalyptus teal for positive progress states.
 */

import { Platform } from 'react-native';

export const FONTS = {
  serif: Platform.select({
    web: "'Fraunces', Georgia, 'Times New Roman', serif",
    ios: 'Georgia',
    android: 'serif',
    default: 'serif',
  }),
  sans: Platform.select({
    web: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    default: undefined,
  }),
  mono: Platform.select({
    web: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
};

export const STUDIO = {
  // Rich Warm Espresso-Charcoal Surfaces
  bg: '#0F0E0D',
  bgSubtle: '#141210',
  sidebar: '#141210',
  surface: '#1B1815',
  surfaceElevated: '#231F1B',
  surfaceHover: '#29241F',
  surfaceInset: '#13110F',

  // Signature High-Contrast Warm Editorial Linen Surface
  cream: '#F4EDE2',
  creamSubtle: '#EAE0D0',
  creamBorder: 'rgba(25, 22, 19, 0.12)',
  inkOnCream: '#1A1613',
  mutedOnCream: '#5F554B',

  // Borders (warm translucent hairlines)
  border: 'rgba(244, 237, 226, 0.09)',
  borderSubtle: 'rgba(244, 237, 226, 0.06)',
  borderStrong: 'rgba(244, 237, 226, 0.18)',

  // Typography colors
  text: '#F6F1E9',
  textSecondary: '#BCB2A5',
  textMuted: '#847A6E',
  textInverse: '#181411',

  // Signature Brand Accent — Burnished Copper / Terracotta Gold
  brand: '#D48A5A',
  brandBright: '#E5A67A',
  brandDeep: '#A86238',
  brandSoft: 'rgba(212, 138, 90, 0.15)',
  brandBorder: 'rgba(212, 138, 90, 0.36)',

  // Primary CTA — Warm Ivory (or Copper)
  accent: '#F4EDE2',
  accentText: '#1A1613',

  // Secondary Luxury Accent — Champagne Sand
  sand: '#C9B596',
  sandSoft: 'rgba(201, 181, 150, 0.14)',

  // Semantic Data Colors (Botanical & Earthy — zero neon)
  positive: '#6BA596',
  positiveSoft: 'rgba(107, 165, 150, 0.15)',
  positiveBorder: 'rgba(107, 165, 150, 0.34)',

  warning: '#DCA24E',
  warningSoft: 'rgba(220, 162, 78, 0.14)',
  warningBorder: 'rgba(220, 162, 78, 0.34)',

  danger: '#D96B6B',
  dangerSoft: 'rgba(217, 107, 107, 0.14)',
  dangerBorder: 'rgba(217, 107, 107, 0.32)',

  info: '#7E9BB8',
  infoSoft: 'rgba(126, 155, 184, 0.14)',

  // Radii (tactile, refined — not bubbly, not sterile)
  radius: {
    xs: 5,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    pill: 999,
  },

  // Spacing scale (4pt grid)
  space: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  // Responsive Breakpoints
  layout: {
    sidebarWidth: 248,
    compactBreakpoint: 380,    // 320px / 360px / 375px extra-careful sizing
    tabletBreakpoint: 700,
    desktopBreakpoint: 980,
    maxContentWidth: 1080,
  },

  // Tabular numerals helper
  tabular: {
    fontVariant: ['tabular-nums' as const],
  },

  // Subtle depth shadows
  shadowSoft: Platform.select({
    web: { boxShadow: '0 8px 26px rgba(0, 0, 0, 0.28)' } as any,
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.24,
      shadowRadius: 14,
    },
    android: { elevation: 4 },
    default: {},
  }),
  shadowLift: Platform.select({
    web: { boxShadow: '0 14px 36px rgba(0, 0, 0, 0.38)' } as any,
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.34,
      shadowRadius: 20,
    },
    android: { elevation: 8 },
    default: {},
  }),

  // Web helpers
  webOutlineNone: Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {},
  webPointer: Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {},
};

export function getScoreTone(score: number): { color: string; soft: string; border: string; label: string } {
  if (score >= 7.0) {
    return {
      color: STUDIO.positive,
      soft: STUDIO.positiveSoft,
      border: STUDIO.positiveBorder,
      label: 'Strong',
    };
  }
  if (score >= 5.2) {
    return {
      color: STUDIO.brand,
      soft: STUDIO.brandSoft,
      border: STUDIO.brandBorder,
      label: 'Balanced',
    };
  }
  return {
    color: STUDIO.warning,
    soft: STUDIO.warningSoft,
    border: STUDIO.warningBorder,
    label: 'Priority',
  };
}

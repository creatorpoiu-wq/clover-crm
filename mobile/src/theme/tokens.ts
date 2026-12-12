/**
 * Clover Mobile Design Tokens
 * Light, airy editorial palette with generous whitespace, soft mint/teal accents,
 * deep charcoal ink, and 44pt+ thumb-friendly touch targets.
 */
export const colors = {
  canvas: '#FAF9F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F4F2EC',
  border: '#E6E3DC',
  borderStrong: '#D5D0C6',

  ink: '#1C1D22',
  inkSecondary: '#4B4E57',
  muted: '#6B6E76',
  subtle: '#8B8E97',

  mint: '#0F766E',
  mintDark: '#0B5D56',
  mintSoft: '#EAF5F1',
  mintBorder: '#C3E3D8',

  // Clover signature brand mint palette (Splash Screen & Primary Auth CTAs)
  brandMint: '#35885B',
  brandMintDark: '#2A704A',
  brandMintSoft: '#EBF5EF',
  brandMintBorder: '#C3DFCE',
  splashBg: '#35885B',

  amber: '#B45309',
  amberSoft: '#FEF3C7',
  amberBorder: '#FDE68A',

  violet: '#6D28D9',
  violetSoft: '#F3EEFF',

  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  white: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const touchTarget = {
  minHeight: 46,
  minWidth: 46,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: colors.ink,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: colors.ink,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  microLabel: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
    color: colors.subtle,
  },
};

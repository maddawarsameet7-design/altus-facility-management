/**
 * Altsan Shared Design Tokens (Strict 4-Hue Palette)
 * Can be imported by marketing-site and mobile-app.
 */

export const PALETTE = {
  blackstone: '#212529',
  cream: '#F3EEE3',
  dimGrey: '#4A4A4A',
  plum: '#48252F',
};

export const TOKENS = {
  dark: {
    bgCanvas: PALETTE.blackstone,
    bgGradient: 'radial-gradient(circle at 18% 18%, rgba(74, 74, 74, 0.16) 0%, transparent 48%), radial-gradient(circle at 82% 82%, rgba(72, 37, 47, 0.08) 0%, transparent 46%), #212529',
    surfaceGlass: 'rgba(243, 238, 227, 0.06)',
    surfaceStat: 'rgba(243, 238, 227, 0.06)', // Translucent fill WITHOUT blur
    surfaceSolid: '#262b30',
    surfaceSolidHover: '#2e343a',
    borderGlass: 'rgba(243, 238, 227, 0.14)',
    borderSubtle: 'rgba(243, 238, 227, 0.08)',
    borderControl: 'rgba(243, 238, 227, 0.45)', // >= 3:1 boundary contrast
    borderControlFocus: PALETTE.cream,
    borderSolid: PALETTE.dimGrey,
    textPrimary: PALETTE.cream,
    textMuted: 'rgba(243, 238, 227, 0.70)', // Cream at ~70%
    textDim: 'rgba(243, 238, 227, 0.48)',
    btnPrimaryBg: PALETTE.cream,
    btnPrimaryText: PALETTE.blackstone,
    btnSecondaryBg: 'rgba(243, 238, 227, 0.06)',
    btnSecondaryBorder: 'rgba(243, 238, 227, 0.45)',
    btnSecondaryText: PALETTE.cream,
    accentIndicator: PALETTE.plum,
    accentChipBg: PALETTE.plum,
    accentChipText: PALETTE.cream,
    destructiveBg: 'rgba(72, 37, 47, 0.35)',
    destructiveBorder: 'rgba(72, 37, 47, 0.70)',
    destructiveText: PALETTE.cream,
  },
  light: {
    bgCanvas: PALETTE.cream,
    bgGradient: 'radial-gradient(circle at 12% 16%, rgba(74, 74, 74, 0.06) 0%, transparent 45%), radial-gradient(circle at 88% 84%, rgba(72, 37, 47, 0.04) 0%, transparent 42%), #F3EEE3',
    surfaceGlass: 'rgba(33, 37, 41, 0.05)',
    surfaceStat: 'rgba(33, 37, 41, 0.05)',
    surfaceSolid: '#FFFFFF',
    surfaceSolidHover: '#F7F4EE',
    borderGlass: 'rgba(33, 37, 41, 0.12)',
    borderSubtle: 'rgba(33, 37, 41, 0.08)',
    borderControl: PALETTE.dimGrey, // >= 3:1 boundary contrast
    borderControlFocus: PALETTE.blackstone,
    borderSolid: PALETTE.dimGrey,
    textPrimary: PALETTE.blackstone,
    textMuted: PALETTE.dimGrey, // Dim grey text on light theme
    textDim: 'rgba(33, 37, 41, 0.52)',
    btnPrimaryBg: PALETTE.blackstone,
    btnPrimaryText: PALETTE.cream,
    btnSecondaryBg: 'rgba(33, 37, 41, 0.05)',
    btnSecondaryBorder: PALETTE.dimGrey,
    btnSecondaryText: PALETTE.blackstone,
    accentIndicator: PALETTE.plum,
    accentChipBg: PALETTE.plum,
    accentChipText: PALETTE.cream,
    destructiveBg: 'rgba(72, 37, 47, 0.12)',
    destructiveBorder: PALETTE.plum,
    destructiveText: PALETTE.plum,
  },
  layout: {
    radiusTile: 22,
    radiusControl: 12,
    radiusPill: 9999,
    gap: 14,
    padTile: 20,
    padScreen: 24,
    blurGlass: 12,
    textSm: 14,
    textBase: 16,
    touchMin: 44,
  }
};

export default TOKENS;


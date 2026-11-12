/**
 * Altsan Shared Design Tokens (Strict 4-Hue Palette)
 * Can be imported by marketing-site and mobile-app.
 */

export const PALETTE = {
  blackstone: '#212529',
  cream: '#F3EEE3',
  creamDay: '#FAF3E1',       // 60% Warm Cream Day Canvas
  dimGrey: '#4A4A4A',        // 25% Dim Grey Structure & Text
  plum: '#48252F',           // Night Micro-accent
  orangeDay: '#FF6D1F',      // 15% Vibrant Orange Day Accent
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
    bgCanvas: PALETTE.creamDay, // #FAF3E1 (60%)
    bgGradient: 'radial-gradient(circle at 14% 18%, rgba(74, 74, 74, 0.05) 0%, transparent 45%), radial-gradient(circle at 86% 82%, rgba(255, 109, 31, 0.06) 0%, transparent 40%), #FAF3E1',
    surfaceGlass: 'rgba(74, 74, 74, 0.05)',
    surfaceStat: 'rgba(74, 74, 74, 0.04)',
    surfaceSolid: '#FFFFFF',
    surfaceSolidHover: '#FFFDF8',
    borderGlass: 'rgba(74, 74, 74, 0.16)',
    borderSubtle: 'rgba(74, 74, 74, 0.12)',
    borderControl: PALETTE.dimGrey, // #4A4A4A (25%, 8.02:1 contrast)
    borderControlFocus: PALETTE.orangeDay,
    borderSolid: PALETTE.dimGrey,
    textPrimary: PALETTE.blackstone, // 13.97:1 contrast on #FAF3E1
    textMuted: PALETTE.dimGrey, // #4A4A4A (25%, 8.02:1 contrast)
    textDim: 'rgba(74, 74, 74, 0.65)',
    btnPrimaryBg: PALETTE.orangeDay, // #FF6D1F (15%)
    btnPrimaryText: PALETTE.blackstone, // 5.50:1 contrast on orange
    btnSecondaryBg: 'rgba(74, 74, 74, 0.06)',
    btnSecondaryBorder: PALETTE.dimGrey,
    btnSecondaryText: PALETTE.blackstone,
    accentIndicator: PALETTE.orangeDay,
    accentChipBg: PALETTE.orangeDay,
    accentChipText: PALETTE.blackstone,
    destructiveBg: 'rgba(72, 37, 47, 0.14)',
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


import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function composite(fg, bg, alpha) {
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
  };
}

function relativeLuminance(rgb) {
  const srgb = [rgb.r, rgb.g, rgb.b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// Palette primitives
const OCEAN_950 = hexToRgb('#061B22');
const OCEAN_900 = hexToRgb('#072229');
const OCEAN_800 = hexToRgb('#0A2F3A');
const OCEAN_700 = hexToRgb('#0F3B48');
const DEEP_TEAL = hexToRgb('#145A6B');

const SAND_50  = hexToRgb('#F8F3E9');
const SAND_100 = hexToRgb('#EFE6D5');
const MUTED_SAND = hexToRgb('#2F5560');

const CORAL = hexToRgb('#E8694A');
const CORAL_HOVER = hexToRgb('#ED7B5F');
const CORAL_300 = hexToRgb('#F2866A');
const CORAL_700 = hexToRgb('#A93E26');
const SEAFOAM = hexToRgb('#7FB7A8');

// Worst-case dark hero light pool backgrounds (over ocean-950 and ocean-800)
const DARK_WORST_TEAL = composite(DEEP_TEAL, OCEAN_950, 0.30);
const DARK_WORST_CORAL = composite(CORAL, OCEAN_950, 0.16);
const DARK_WORST_SEAFOAM = composite(SEAFOAM, OCEAN_950, 0.14);
const DARK_MUTED_TEXT = composite(SAND_100, OCEAN_700, 0.70);

// Control & focus tokens
const DARK_BORDER_CONTROL = hexToRgb('#528C9B');
const DARK_SECONDARY_BORDER = hexToRgb('#6DA4B3');

// Semantic tones
const DARK_SUCCESS = hexToRgb('#7FB7A8');
const DARK_WARNING = hexToRgb('#F0C06A');
const DARK_DANGER = hexToRgb('#F0959F');

const LIGHT_SUCCESS = hexToRgb('#1F6B58');
const LIGHT_WARNING = hexToRgb('#8A5A24');
const LIGHT_DANGER = hexToRgb('#9B2F3B');

describe('Ocean and Coral — WCAG 2.1 AA Contrast Verification', () => {
  it('Deep Ocean (Dark): all text/background pairs >= 4.5:1 including hero light pools', () => {
    const pairs = [
      ['Sand text on ocean-950', SAND_100, OCEAN_950],
      ['Sand text on ocean-800', SAND_100, OCEAN_800],
      ['Sand text on ocean-700', SAND_100, OCEAN_700],
      ['Sand text on worst teal pool', SAND_100, DARK_WORST_TEAL],
      ['Sand text on worst coral pool', SAND_100, DARK_WORST_CORAL],
      ['Sand text on worst seafoam pool', SAND_100, DARK_WORST_SEAFOAM],
      ['Muted sand (70%) on ocean-800', DARK_MUTED_TEXT, OCEAN_800],
      ['Muted sand (70%) on ocean-700', DARK_MUTED_TEXT, OCEAN_700],
      ['Muted sand (70%) on worst teal pool', DARK_MUTED_TEXT, DARK_WORST_TEAL],
      ['Coral-300 text on ocean-950', CORAL_300, OCEAN_950],
      ['Coral-300 text on ocean-800', CORAL_300, OCEAN_800],
      ['Seafoam link on ocean-800', SEAFOAM, OCEAN_800],
      ['Selected Sand text on Deep Teal', SAND_100, DEEP_TEAL],
      ['Ocean-900 text on Coral button', OCEAN_900, CORAL],
      ['Ocean-900 text on Coral hover', OCEAN_900, CORAL_HOVER],
      ['Dark success on ocean-800', DARK_SUCCESS, OCEAN_800],
      ['Dark warning on ocean-800', DARK_WARNING, OCEAN_800],
      ['Dark danger on ocean-800', DARK_DANGER, OCEAN_800],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Deep Ocean (Dark): UI borders, icons & focus rings >= 3.0:1', () => {
    const pairs = [
      ['Control border on ocean-800', DARK_BORDER_CONTROL, OCEAN_800],
      ['Control border on ocean-700', DARK_BORDER_CONTROL, OCEAN_700],
      ['Secondary outline on ocean-800', DARK_SECONDARY_BORDER, OCEAN_800],
      ['Coral-300 focus ring on ocean-950', CORAL_300, OCEAN_950],
      ['Coral-300 focus ring on ocean-800', CORAL_300, OCEAN_800],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });

  it('Sand (Light): all text/background pairs >= 4.5:1', () => {
    const pairs = [
      ['Ocean text on sand-100', OCEAN_800, SAND_100],
      ['Ocean text on sand-50', OCEAN_800, SAND_50],
      ['Muted #2F5560 on sand-100', MUTED_SAND, SAND_100],
      ['Muted #2F5560 on sand-50', MUTED_SAND, SAND_50],
      ['Coral-700 text on sand-100', CORAL_700, SAND_100],
      ['Coral-700 text on sand-50', CORAL_700, SAND_50],
      ['Deep Teal link on sand-50', DEEP_TEAL, SAND_50],
      ['Sand-50 text on Deep Teal selected', SAND_50, DEEP_TEAL],
      ['Ocean-900 text on Coral button', OCEAN_900, CORAL],
      ['Ocean-900 text on Coral hover', OCEAN_900, CORAL_HOVER],
      ['Light success on sand-50', LIGHT_SUCCESS, SAND_50],
      ['Light warning on sand-50', LIGHT_WARNING, SAND_50],
      ['Light danger on sand-50', LIGHT_DANGER, SAND_50],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Sand (Light): UI borders, icons & focus rings >= 3.0:1', () => {
    const pairs = [
      ['Control border (#2F5560) on sand-50', MUTED_SAND, SAND_50],
      ['Control border (#2F5560) on sand-100', MUTED_SAND, SAND_100],
      ['Ocean outline on sand-100', OCEAN_800, SAND_100],
      ['Deep Teal focus ring on sand-100', DEEP_TEAL, SAND_100],
      ['Deep Teal focus ring on sand-50', DEEP_TEAL, SAND_50],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });
});

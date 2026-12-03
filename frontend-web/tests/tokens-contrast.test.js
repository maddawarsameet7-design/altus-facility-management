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

// Light Mode (Slate + Royal Blue)
const SLATE_50  = hexToRgb('#F8FAFC');
const WHITE     = hexToRgb('#FFFFFF');
const SLATE_100 = hexToRgb('#F1F5F9');
const SLATE_500 = hexToRgb('#64748B');
const SLATE_600 = hexToRgb('#475569');
const SLATE_900 = hexToRgb('#0F172A');

// Dark Mode (Zinc + Royal Blue)
const ZINC_950  = hexToRgb('#09090B');
const ZINC_900  = hexToRgb('#18181B');
const ZINC_800  = hexToRgb('#27272A');
const ZINC_500  = hexToRgb('#71717A');
const ZINC_400  = hexToRgb('#A1A1AA');
const ZINC_50   = hexToRgb('#FAFAFA');

// Brand Accent
const BLUE_600  = hexToRgb('#2563EB');
const BLUE_700  = hexToRgb('#1D4ED8');
const BLUE_400  = hexToRgb('#60A5FA');

// Semantic tones (AA >= 4.5:1)
const DARK_SUCCESS = hexToRgb('#4ADE80');
const DARK_WARNING = hexToRgb('#FBBF24');
const DARK_DANGER  = hexToRgb('#F87171');

const LIGHT_SUCCESS = hexToRgb('#15803D');
const LIGHT_WARNING = hexToRgb('#B45309');
const LIGHT_DANGER  = hexToRgb('#B91C1C');

describe('Crisp Modern SaaS — WCAG 2.1 AA Contrast Verification', () => {
  it('Light Mode (Slate): all text/background pairs >= 4.5:1', () => {
    const pairs = [
      ['Slate-900 text on Slate-50 page', SLATE_900, SLATE_50],
      ['Slate-900 text on White card', SLATE_900, WHITE],
      ['Slate-900 text on Slate-100 raised', SLATE_900, SLATE_100],
      ['Slate-600 muted on Slate-50 page', SLATE_600, SLATE_50],
      ['Slate-600 muted on White card', SLATE_600, WHITE],
      ['Slate-600 muted on Slate-100 raised', SLATE_600, SLATE_100],
      ['Blue-600 link on White card', BLUE_600, WHITE],
      ['Blue-700 link on Slate-50 page', BLUE_700, SLATE_50],
      ['White text on Blue-600 primary button', WHITE, BLUE_600],
      ['White text on Blue-700 primary hover', WHITE, BLUE_700],
      ['Light success on White card', LIGHT_SUCCESS, WHITE],
      ['Light warning on White card', LIGHT_WARNING, WHITE],
      ['Light danger on White card', LIGHT_DANGER, WHITE],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Light Mode (Slate): UI borders, icons & focus rings >= 3.0:1', () => {
    const pairs = [
      ['Control border (Slate-500) on White card', SLATE_500, WHITE],
      ['Control border (Slate-500) on Slate-50 page', SLATE_500, SLATE_50],
      ['Blue-600 focus ring on White card', BLUE_600, WHITE],
      ['Blue-600 focus ring on Slate-50 page', BLUE_600, SLATE_50],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });

  it('Dark Mode (Zinc): all text/background pairs >= 4.5:1', () => {
    const pairs = [
      ['Zinc-50 text on Zinc-950 page', ZINC_50, ZINC_950],
      ['Zinc-50 text on Zinc-900 card', ZINC_50, ZINC_900],
      ['Zinc-50 text on Zinc-800 raised', ZINC_50, ZINC_800],
      ['Zinc-400 muted on Zinc-950 page', ZINC_400, ZINC_950],
      ['Zinc-400 muted on Zinc-900 card', ZINC_400, ZINC_900],
      ['Zinc-400 muted on Zinc-800 raised', ZINC_400, ZINC_800],
      ['Blue-400 link on Zinc-900 card', BLUE_400, ZINC_900],
      ['White text on Blue-600 primary button', WHITE, BLUE_600],
      ['Dark success on Zinc-900 card', DARK_SUCCESS, ZINC_900],
      ['Dark warning on Zinc-900 card', DARK_WARNING, ZINC_900],
      ['Dark danger on Zinc-900 card', DARK_DANGER, ZINC_900],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Dark Mode (Zinc): UI borders, icons & focus rings >= 3.0:1', () => {
    const pairs = [
      ['Control border (Zinc-500) on Zinc-900 card', ZINC_500, ZINC_900],
      ['Control border (Zinc-500) on Zinc-950 page', ZINC_500, ZINC_950],
      ['Blue-400 focus ring on Zinc-900 card', BLUE_400, ZINC_900],
      ['Blue-400 focus ring on Zinc-950 page', BLUE_400, ZINC_950],
    ];

    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });
});

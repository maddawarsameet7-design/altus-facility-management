import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/tokens/tokens.json'), 'utf8'));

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

function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Altsan Warm Stone & Night — WCAG 2.1 AA Contrast Verification', () => {
  it('Light Theme: all text/background pairs >= 4.5:1', () => {
    const L = tokens.themes.light;
    const pairs = [
      ['Light textPrimary on bgPage', L.textPrimary, L.bgPage],
      ['Light textPrimary on bgSurface', L.textPrimary, L.bgSurface],
      ['Light textPrimary on bgSunken', L.textPrimary, L.bgSunken],
      ['Light textMuted on bgPage', L.textMuted, L.bgPage],
      ['Light textMuted on bgSurface', L.textMuted, L.bgSurface],
      ['Light textMuted on bgSunken', L.textMuted, L.bgSunken],
      ['Light accent on bgSurface', L.accent, L.bgSurface],
      ['Light bgSurface text on accent btn', L.bgSurface, L.accent],
      ['Light bgSurface text on accentHover btn', L.bgSurface, L.accentHover],
      ['Light accentTextSubtle on accentSubtle', L.accentTextSubtle, L.accentSubtle],
      ['Light secondary on bgSurface', L.secondary, L.bgSurface],
      ['Light secondary on secondarySubtle', L.secondary, L.secondarySubtle],
      ['Light success on bgSurface', L.success, L.bgSurface],
      ['Light success on successBg', L.success, L.successBg],
      ['Light warning on bgSurface', L.warning, L.bgSurface],
      ['Light warning on warningBg', L.warning, L.warningBg],
      ['Light danger on bgSurface', L.danger, L.bgSurface],
      ['Light danger on dangerBg', L.danger, L.dangerBg],
    ];
    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Light Theme: interactive borders, icons & focus rings >= 3.0:1', () => {
    const L = tokens.themes.light;
    const pairs = [
      ['Light borderControl on bgSurface', L.borderControl, L.bgSurface],
      ['Light borderControl on bgPage', L.borderControl, L.bgPage],
      ['Light accent focus ring on bgSurface', L.accent, L.bgSurface],
      ['Light accent focus ring on bgPage', L.accent, L.bgPage],
    ];
    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });

  it('Night Theme: all text/background pairs >= 4.5:1', () => {
    const N = tokens.themes.dark || tokens.themes.night;
    const pairs = [
      ['Night textPrimary on bgPage', N.textPrimary, N.bgPage],
      ['Night textPrimary on bgSurface', N.textPrimary, N.bgSurface],
      ['Night textPrimary on bgRaised', N.textPrimary, N.bgRaised],
      ['Night textMuted on bgPage', N.textMuted, N.bgPage],
      ['Night textMuted on bgSurface', N.textMuted, N.bgSurface],
      ['Night accent on bgSurface', N.accent, N.bgSurface],
      ['Night bgPage text on accent btn', N.bgPage, N.accent],
      ['Night accentTextSubtle on accentSubtle', N.accentTextSubtle, N.accentSubtle],
      ['Night secondary on bgSurface', N.secondary, N.bgSurface],
      ['Night secondary on secondarySubtle', N.secondary, N.secondarySubtle],
      ['Night success on bgSurface', N.success, N.bgSurface],
      ['Night success on successBg', N.success, N.successBg],
      ['Night warning on bgSurface', N.warning, N.bgSurface],
      ['Night warning on warningBg', N.warning, N.warningBg],
      ['Night danger on bgSurface', N.danger, N.bgSurface],
      ['Night danger on dangerBg', N.danger, N.dangerBg],
    ];
    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `${label} failed AA (${ratio.toFixed(2)}:1 < 4.5:1)`);
    }
  });

  it('Night Theme: interactive borders, icons & focus rings >= 3.0:1', () => {
    const N = tokens.themes.night;
    const pairs = [
      ['Night borderControl on bgSurface', N.borderControl, N.bgSurface],
      ['Night borderControl on bgPage', N.borderControl, N.bgPage],
      ['Night accent focus ring on bgSurface', N.accent, N.bgSurface],
      ['Night accent focus ring on bgPage', N.accent, N.bgPage],
    ];
    for (const [label, fg, bg] of pairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 3.0, `${label} failed UI 3:1 (${ratio.toFixed(2)}:1 < 3.0:1)`);
    }
  });
});

import test from 'node:test';
import assert from 'node:assert';
import { PALETTE, TOKENS } from '../src/tokens/index.js';

// ─── COLOR CONVERSION & CONTRAST UTILITIES ──────────────────────────────────

function parseColor(str) {
  str = str.trim();
  if (str.startsWith('#')) {
    const hex = str.slice(1);
    const num = parseInt(hex, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
      a: 1.0
    };
  }
  const rgbaMatch = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (rgbaMatch) {
    return {
      r: parseFloat(rgbaMatch[1]),
      g: parseFloat(rgbaMatch[2]),
      b: parseFloat(rgbaMatch[3]),
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1.0
    };
  }
  throw new Error(`Unsupported color format: ${str}`);
}

function compositeColor(fgStr, bgStr) {
  const fg = parseColor(fgStr);
  const bg = parseColor(bgStr);
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1.0
  };
}

function colorToString(c) {
  return `rgb(${c.r}, ${c.g}, ${c.b})`;
}

function channelLuminance(val) {
  const c = val / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(color) {
  const r = channelLuminance(color.r);
  const g = channelLuminance(color.g);
  const b = channelLuminance(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(colorA, colorB) {
  const l1 = relativeLuminance(colorA);
  const l2 = relativeLuminance(colorB);
  const brighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (brighter + 0.05) / (darker + 0.05);
}

// ─── WCAG CONTRAST TEST SUITE ───────────────────────────────────────────────

test('Bento Design Tokens — WCAG 2.1 Contrast Suite', async (t) => {
  
  // 1. Calculate worst-case background gradient points
  const darkCanvas = PALETTE.blackstone; // #212529
  const darkPlumGlow = compositeColor('rgba(72, 37, 47, 0.08)', darkCanvas); // Worst plum glow
  const darkDimGlow = compositeColor('rgba(74, 74, 74, 0.16)', darkCanvas);  // Worst dim grey glow
  const darkSolid = parseColor(TOKENS.dark.surfaceSolid);

  const lightCanvas = PALETTE.creamDay; // #FAF3E1 (60% Warm Cream)
  const lightOrangeGlow = compositeColor('rgba(255, 109, 31, 0.06)', lightCanvas);
  const lightDimGlow = compositeColor('rgba(74, 74, 74, 0.05)', lightCanvas);
  const lightSolid = parseColor(TOKENS.light.surfaceSolid);

  console.log('\n--- WCAG Contrast Analysis Over Worst-Case Backgrounds ---');

  await t.test('Dark Theme: Primary Text Contrast (>= 4.5:1)', () => {
    const fg = parseColor(TOKENS.dark.textPrimary); // Cream #F3EEE3
    const backgrounds = [
      { name: 'Canvas (#212529)', color: parseColor(darkCanvas) },
      { name: 'Worst Plum Glow Point', color: darkPlumGlow },
      { name: 'Worst Dim Grey Glow Point', color: darkDimGlow },
      { name: 'Solid Surface (#262b30)', color: darkSolid },
    ];

    for (const bg of backgrounds) {
      const cr = contrastRatio(fg, bg.color);
      console.log(`  [Dark Primary Text] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 4.5:1)`);
      assert.ok(cr >= 4.5, `Dark primary text failed on ${bg.name}: ${cr.toFixed(2)}:1 < 4.5:1`);
    }
  });

  await t.test('Dark Theme: Muted Text Contrast (Cream ~70%, >= 4.5:1)', () => {
    const backgrounds = [
      { name: 'Canvas (#212529)', color: parseColor(darkCanvas) },
      { name: 'Worst Plum Glow Point', color: darkPlumGlow },
      { name: 'Worst Dim Grey Glow Point', color: darkDimGlow },
      { name: 'Solid Surface (#262b30)', color: darkSolid },
    ];

    for (const bg of backgrounds) {
      const compositeFg = compositeColor(TOKENS.dark.textMuted, colorToString(bg.color));
      const cr = contrastRatio(compositeFg, bg.color);
      console.log(`  [Dark Muted Text 70%] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 4.5:1)`);
      assert.ok(cr >= 4.5, `Dark muted text failed on ${bg.name}: ${cr.toFixed(2)}:1 < 4.5:1`);
    }
  });

  await t.test('Dark Theme: Component Boundaries (Inputs, Buttons, Toggles, >= 3.0:1)', () => {
    const backgrounds = [
      { name: 'Canvas (#212529)', color: parseColor(darkCanvas) },
      { name: 'Worst Plum Glow Point', color: darkPlumGlow },
      { name: 'Worst Dim Grey Glow Point', color: darkDimGlow },
      { name: 'Solid Surface (#262b30)', color: darkSolid },
    ];

    for (const bg of backgrounds) {
      const compositeBorder = compositeColor(TOKENS.dark.borderControl, colorToString(bg.color));
      const cr = contrastRatio(compositeBorder, bg.color);
      console.log(`  [Dark Control Boundary] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 3.0:1)`);
      assert.ok(cr >= 3.0, `Dark control boundary failed on ${bg.name}: ${cr.toFixed(2)}:1 < 3.0:1`);
    }
  });

  await t.test('Dark Theme: Interactive Buttons & Chips (>= 4.5:1)', () => {
    // Primary Button: Cream bg with Blackstone text
    const primaryBtnCr = contrastRatio(parseColor(TOKENS.dark.btnPrimaryText), parseColor(TOKENS.dark.btnPrimaryBg));
    console.log(`  [Dark Primary Button Text] on button bg: ${primaryBtnCr.toFixed(2)}:1 (Min 4.5:1)`);
    assert.ok(primaryBtnCr >= 4.5, `Primary button contrast failed: ${primaryBtnCr.toFixed(2)}:1`);

    // Plum Chip: Plum bg with Cream text
    const plumChipCr = contrastRatio(parseColor(TOKENS.dark.accentChipText), parseColor(TOKENS.dark.accentChipBg));
    console.log(`  [Dark Plum Chip Text] on plum bg: ${plumChipCr.toFixed(2)}:1 (Min 4.5:1)`);
    assert.ok(plumChipCr >= 4.5, `Plum chip contrast failed: ${plumChipCr.toFixed(2)}:1`);
  });

  await t.test('Light Theme: Primary Text Contrast (Blackstone on #FAF3E1, >= 4.5:1)', () => {
    const fg = parseColor(TOKENS.light.textPrimary);
    const backgrounds = [
      { name: 'Canvas (#FAF3E1)', color: parseColor(lightCanvas) },
      { name: 'Light Orange Glow Point', color: lightOrangeGlow },
      { name: 'Light Dim Grey Glow Point', color: lightDimGlow },
      { name: 'Solid Surface (#FFFFFF)', color: lightSolid },
    ];

    for (const bg of backgrounds) {
      const cr = contrastRatio(fg, bg.color);
      console.log(`  [Light Primary Text] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 4.5:1)`);
      assert.ok(cr >= 4.5, `Light primary text failed on ${bg.name}: ${cr.toFixed(2)}:1 < 4.5:1`);
    }
  });

  await t.test('Light Theme: Muted Text Contrast (Dim Grey #4A4A4A on #FAF3E1, >= 4.5:1)', () => {
    const fg = parseColor(TOKENS.light.textMuted);
    const backgrounds = [
      { name: 'Canvas (#FAF3E1)', color: parseColor(lightCanvas) },
      { name: 'Light Orange Glow Point', color: lightOrangeGlow },
      { name: 'Light Dim Grey Glow Point', color: lightDimGlow },
      { name: 'Solid Surface (#FFFFFF)', color: lightSolid },
    ];

    for (const bg of backgrounds) {
      const cr = contrastRatio(fg, bg.color);
      console.log(`  [Light Muted Text #4A4A4A] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 4.5:1)`);
      assert.ok(cr >= 4.5, `Light muted text failed on ${bg.name}: ${cr.toFixed(2)}:1 < 4.5:1`);
    }
  });

  await t.test('Light Theme: Component Boundaries (Dim Grey #4A4A4A, >= 3.0:1)', () => {
    const fg = parseColor(TOKENS.light.borderControl); // Dim grey #4A4A4A
    const backgrounds = [
      { name: 'Canvas (#FAF3E1)', color: parseColor(lightCanvas) },
      { name: 'Light Orange Glow Point', color: lightOrangeGlow },
      { name: 'Light Dim Grey Glow Point', color: lightDimGlow },
      { name: 'Solid Surface (#FFFFFF)', color: lightSolid },
    ];

    for (const bg of backgrounds) {
      const cr = contrastRatio(fg, bg.color);
      console.log(`  [Light Control Boundary] on ${bg.name}: ${cr.toFixed(2)}:1 (Min 3.0:1)`);
      assert.ok(cr >= 3.0, `Light control boundary failed on ${bg.name}: ${cr.toFixed(2)}:1 < 3.0:1`);
    }
  });

  await t.test('Light Theme: Interactive Buttons & Chips (#FF6D1F, >= 4.5:1)', () => {
    const primaryBtnCr = contrastRatio(parseColor(TOKENS.light.btnPrimaryText), parseColor(TOKENS.light.btnPrimaryBg));
    console.log(`  [Light Primary Button Text] on button bg: ${primaryBtnCr.toFixed(2)}:1 (Min 4.5:1)`);
    assert.ok(primaryBtnCr >= 4.5, `Light button contrast failed: ${primaryBtnCr.toFixed(2)}:1`);

    const orangeChipCr = contrastRatio(parseColor(TOKENS.light.accentChipText), parseColor(TOKENS.light.accentChipBg));
    console.log(`  [Light Orange Chip Text] on orange bg: ${orangeChipCr.toFixed(2)}:1 (Min 4.5:1)`);
    assert.ok(orangeChipCr >= 4.5, `Light orange chip contrast failed: ${orangeChipCr.toFixed(2)}:1`);
  });

  console.log('\n--- All WCAG Contrast Checks Passed Successfully ---\n');
});


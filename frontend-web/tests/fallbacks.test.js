import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tokensCssPath = path.resolve(__dirname, '../src/tokens/tokens.css');
const oceanCssPath = path.resolve(__dirname, '../src/components/ocean/Ocean.css');

test('Fallback and Accessibility Rules Suite', async (t) => {
  const tokensCss = fs.readFileSync(tokensCssPath, 'utf8');
  const oceanCss = fs.readFileSync(oceanCssPath, 'utf8');

  await t.test('@supports not (backdrop-filter) fallback exists', () => {
    assert.ok(
      oceanCss.includes('@supports not (backdrop-filter: blur(1px))'),
      'Missing @supports not (backdrop-filter) fallback in Ocean.css'
    );
    assert.ok(
      oceanCss.includes('backdrop-filter: none'),
      'Fallback should explicitly set backdrop-filter to none'
    );
  });

  await t.test('prefers-reduced-transparency media query exists', () => {
    assert.ok(
      oceanCss.includes('@media (prefers-reduced-transparency: reduce)'),
      'Missing prefers-reduced-transparency query in Ocean.css'
    );
    assert.ok(
      oceanCss.includes('background: var(--bg-surface)'),
      'Fallback should provide solid surface background'
    );
  });

  await t.test('prefers-reduced-motion media query exists', () => {
    assert.ok(
      oceanCss.includes('@media (prefers-reduced-motion: reduce)'),
      'Missing prefers-reduced-motion query in Ocean.css'
    );
    assert.ok(
      oceanCss.includes('animation: none'),
      'prefers-reduced-motion should suppress entry animation'
    );
  });

  await t.test('Hero blur cap is strictly <= 12px', () => {
    const blurMatch = tokensCss.match(/--blur-hero:\s*(\d+)px/);
    assert.ok(blurMatch, 'Found --blur-hero token');
    const blurVal = parseInt(blurMatch[1], 10);
    assert.ok(blurVal <= 12, `Hero blur exceeds 12px constraint: ${blurVal}px > 12px`);
  });
});

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tokensCssPath = path.resolve(__dirname, '../src/tokens/tokens.css');

test('Fallback and Accessibility Rules Suite', async (t) => {
  const cssContent = fs.readFileSync(tokensCssPath, 'utf8');

  await t.test('@supports not (backdrop-filter) fallback exists', () => {
    assert.ok(
      cssContent.includes('@supports not (backdrop-filter: blur(1px))'),
      'Missing @supports not (backdrop-filter) fallback in tokens.css'
    );
    assert.ok(
      cssContent.includes('backdrop-filter: none'),
      'Fallback should explicitly set backdrop-filter to none'
    );
  });

  await t.test('prefers-reduced-transparency media query exists', () => {
    assert.ok(
      cssContent.includes('@media (prefers-reduced-transparency: reduce)'),
      'Missing prefers-reduced-transparency query in tokens.css'
    );
    assert.ok(
      cssContent.includes('--bento-surface-glass-fallback'),
      'Fallback should provide solid semi-opaque background'
    );
  });

  await t.test('prefers-reduced-motion media query exists', () => {
    assert.ok(
      cssContent.includes('@media (prefers-reduced-motion: reduce)'),
      'Missing prefers-reduced-motion query in tokens.css'
    );
    assert.ok(
      cssContent.includes('animation-duration: 0.01ms'),
      'prefers-reduced-motion should suppress animation duration'
    );
  });

  await t.test('Glass blur cap is strictly <= 12px', () => {
    const blurMatch = cssContent.match(/--bento-blur-glass:\s*(\d+)px/);
    assert.ok(blurMatch, 'Found --bento-blur-glass token');
    const blurVal = parseInt(blurMatch[1], 10);
    assert.ok(blurVal <= 12, `Glass blur exceeds 12px constraint: ${blurVal}px > 12px`);
  });
});


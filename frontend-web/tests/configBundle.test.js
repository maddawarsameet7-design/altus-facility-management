import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBundleToDocument,
  applyConfigBundle,
  fetchAndApplyConfigBundle,
  isValidSignedBundleShape,
} from '../src/utils/configBundle.js';

function makeLocalStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
}

test('rejects unsigned or tampered bundle and reports error', async () => {
  globalThis.localStorage = makeLocalStorageMock();
  const validBundle = {
    version: 2,
    payload: { 'theme.tokens': { accent: '#1D4ED8', font_family: 'Inter' } },
    payload_hash: 'a'.repeat(64),
    signature: 'b'.repeat(64),
    verified: true,
  };
  assert.equal(isValidSignedBundleShape(validBundle), true);
  applyConfigBundle(validBundle);

  // Tampered/unverified bundle falls back to v2 and triggers error report
  const calls = [];
  const res = await fetchAndApplyConfigBundle({
    apiBaseUrl: 'https://api.altsan.com/api',
    fetchImpl: async (url, opts) => {
      calls.push({ url, opts });
      if (url.includes('/config/bundle/')) {
        return {
          ok: true,
          json: async () => ({ version: 3, payload: {}, payload_hash: '', signature: '', verified: false }),
        };
      }
      return { ok: true, json: async () => ({ recorded: true }) };
    },
  });
  assert.equal(res.bundle.version, 2);
  assert.equal(calls.some((c) => c.url.endsWith('/config/error/')), true);
});

test('applies valid hex colors and approved fonts to document style', () => {
  const setProps = {};
  const mockDoc = {
    documentElement: {
      style: {
        setProperty: (k, v) => {
          setProps[k] = v;
        },
      },
    },
  };
  const out = applyBundleToDocument(
    {
      version: 1,
      payload: {
        'theme.tokens': { accent: '#1D4ED8', font_family: 'Inter', bg_page: 'javascript:alert(1)' },
        'banners.announcements': { title_en: 'Update', markdown_en: 'Hello', active: true },
      },
    },
    mockDoc
  );
  assert.equal(setProps['--accent'], '#1D4ED8');
  assert.equal(setProps['--font-sans'], 'Inter');
  assert.equal(setProps['--bg-page'], undefined);
  assert.equal(out.banner.title_en, 'Update');
});


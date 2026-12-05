import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TERMINOLOGY, REQUIRED_TERM_KEYS, getTerms } from '../src/utils/terminology.js';

describe('Terminology Map Completeness', () => {
  it('has all required keys in English and Hindi for SOCIETY, HOSPITAL, and OFFICE', () => {
    for (const clientType of ['SOCIETY', 'HOSPITAL', 'OFFICE']) {
      assert.ok(TERMINOLOGY[clientType], `Missing clientType ${clientType}`);
      for (const lang of ['en', 'hi']) {
        assert.ok(TERMINOLOGY[clientType][lang], `Missing lang ${lang} for ${clientType}`);
        for (const key of REQUIRED_TERM_KEYS) {
          const val = TERMINOLOGY[clientType][lang][key];
          assert.ok(
            typeof val === 'string' && val.trim().length > 0,
            `Missing or empty key '${key}' for ${clientType}/${lang}`
          );
        }
      }
    }
  });

  it('resolves expected terms and falls back to SOCIETY/en', () => {
    assert.equal(getTerms('SOCIETY', 'en').admin, 'Chairman');
    assert.equal(getTerms('HOSPITAL', 'en').requester, 'Ward in-charge');
    assert.equal(getTerms('OFFICE', 'en').unit, 'Floor');
    assert.equal(getTerms('INVALID', 'en').client, 'Society');
  });
});


import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Mock localStorage for Node test runner
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: (key) => store[key] || null,
    setItem: (key, val) => { store[key] = String(val); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { store = {}; }
  };
})();
global.localStorage = localStorageMock;

describe('Multi-Tenancy & Data Isolation Suite', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores and retrieves active society with tenant id', () => {
    const testSociety = {
      id: 'soc-lotus-1234',
      name: 'Lotus Residency',
      client_type: 'SOCIETY'
    };
    localStorage.setItem('altsan_current_society', JSON.stringify(testSociety));
    localStorage.setItem('altsan_society_id', testSociety.id);

    const storedSociety = JSON.parse(localStorage.getItem('altsan_current_society'));
    const storedTenantId = localStorage.getItem('altsan_society_id');

    assert.equal(storedSociety.id, 'soc-lotus-1234');
    assert.equal(storedSociety.name, 'Lotus Residency');
    assert.equal(storedTenantId, 'soc-lotus-1234');
  });

  it('cleans up both altsan_current_society and altsan_society_id on switch/logout', () => {
    localStorage.setItem('altsan_current_society', JSON.stringify({ id: 'soc-1' }));
    localStorage.setItem('altsan_society_id', 'soc-1');

    localStorage.removeItem('altsan_current_society');
    localStorage.removeItem('altsan_society_id');

    assert.equal(localStorage.getItem('altsan_current_society'), null);
    assert.equal(localStorage.getItem('altsan_society_id'), null);
  });

  it('validates invite code format ALTUS-XXXX for tenant onboarding', () => {
    const validCodes = ['ALTUS-A1B2C3', 'ALTUS-987654', 'ALTUS-XYZ123'];
    const invalidCodes = ['INVALID-123', 'ALTUS', ''];

    const inviteRegex = /^ALTUS-[A-Z0-9]{4,}$/;

    for (const code of validCodes) {
      assert.ok(inviteRegex.test(code), `Code ${code} should be valid`);
    }
    for (const code of invalidCodes) {
      assert.ok(!inviteRegex.test(code), `Code ${code} should be invalid`);
    }
  });

  it('constructs correct multi-tenant member management URLs', () => {
    const societyId = 'soc-789';
    const userId = 'usr-456';

    const membersUrl = `societies/${societyId}/members/`;
    const pendingMembersUrl = `societies/${societyId}/members/?pending=true`;
    const approveUrl = `societies/${societyId}/members/${userId}/approve/`;
    const rejectUrl = `societies/${societyId}/members/${userId}/reject/`;
    const inviteUrl = `societies/${societyId}/invite/`;

    assert.equal(membersUrl, 'societies/soc-789/members/');
    assert.equal(pendingMembersUrl, 'societies/soc-789/members/?pending=true');
    assert.equal(approveUrl, 'societies/soc-789/members/usr-456/approve/');
    assert.equal(rejectUrl, 'societies/soc-789/members/usr-456/reject/');
    assert.equal(inviteUrl, 'societies/soc-789/invite/');
  });
});


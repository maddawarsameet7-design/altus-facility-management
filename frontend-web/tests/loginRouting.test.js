import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isRouteAllowed,
  resolvePostLoginRoute,
  sanitizeNextUrl,
} from '../src/utils/loginRouting.js';

test('single, multiple, and zero membership post-login routing', () => {
  assert.equal(resolvePostLoginRoute({ memberships: [] }), '/no-access');

  const single = {
    default_client_id: 'c1',
    memberships: [
      {
        client_id: 'c1',
        name: 'Oak Society',
        client_type: 'SOCIETY',
        roles: ['CHAIRMAN'],
        home_route: '/chairman',
        allowed_routes: ['/', '/chairman', '/billing'],
      },
    ],
  };
  assert.equal(resolvePostLoginRoute(single), '/chairman');
  assert.equal(resolvePostLoginRoute(single, '/billing'), '/billing');

  const multi = {
    default_client_id: 'c1',
    memberships: [
      single.memberships[0],
      {
        client_id: 'c2',
        name: 'Spice Hotel',
        client_type: 'HOTEL',
        roles: ['KITCHEN'],
        home_route: '/pos/kds',
        allowed_routes: ['/pos/kds'],
      },
    ],
  };
  assert.equal(resolvePostLoginRoute(multi), '/choose-workspace');
});

test('deep link sanitization blocks open redirects and disallowed routes', () => {
  const allowed = ['/pos', '/pos/kds'];
  assert.equal(sanitizeNextUrl('/pos/kds', allowed), '/pos/kds');
  assert.equal(sanitizeNextUrl('https://evil.example/phish', allowed), null);
  assert.equal(sanitizeNextUrl('//evil.example/phish', allowed), null);
  assert.equal(sanitizeNextUrl('javascript:alert(1)', allowed), null);
  assert.equal(sanitizeNextUrl('/billing', allowed), null);
});

test('route guards enforce active membership allowed_routes', () => {
  const kitchen = { client_id: 'c2', home_route: '/pos/kds', allowed_routes: ['/pos/kds', '/not-available'] };
  assert.equal(isRouteAllowed('/pos/kds', kitchen), true);
  assert.equal(isRouteAllowed('/pos', kitchen), false);
  assert.equal(isRouteAllowed('/billing', kitchen), false);
  assert.equal(isRouteAllowed('/not-available', kitchen), true);
});

test('login page and AppShell no longer contain Target Portal View or role switcher', () => {
  const loginSrc = fs.readFileSync(path.resolve('src/components/LoginRegistration.jsx'), 'utf8');
  const shellSrc = fs.readFileSync(path.resolve('src/components/ocean/AppShell.jsx'), 'utf8');
  assert.equal(loginSrc.includes('Target Portal View'), false);
  assert.equal(shellSrc.includes('Switch Portal View'), false);
  assert.equal(shellSrc.includes('onRoleChange'), false);
});

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { base, shutdown } from './helpers.js';

after(shutdown);
const site = base.replace('/api', '');

test('security headers are set', async () => {
  const res = await fetch(base + '/products');
  const csp = res.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self' https:\/\/js\.stripe\.com/);
  assert.match(csp, /frame-ancestors 'self'/); // nobody can embed the site in their page
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('changes from another website are blocked; from this site they work', async () => {
  const body = JSON.stringify({ email: 'x@y.z', password: 'whatever-123' });
  const evil = await fetch(base + '/auth/login', {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
  });
  assert.equal(evil.status, 403);
  const own = await fetch(base + '/auth/login', {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', origin: site },
  });
  assert.equal(own.status, 401); // reached the login check (wrong password), not blocked
});

test('the database, .env and source files are not downloadable', async () => {
  for (const path of [
    '/.env',
    '/prisma/app.db',
    '/server/.env',
    '/app.js',
    '/uploads/originals/x.wav',
    '/../server/.env',
  ]) {
    const res = await fetch(site + path);
    const text = await res.text();
    assert.ok(!/STRIPE_|SQLite format|import express/.test(text), `${path} leaked something`);
  }
});

test('admin data needs a login', async () => {
  for (const path of [
    '/admin/orders',
    '/admin/subscribers',
    '/admin/subscribers.csv',
    '/admin/releases',
    '/admin/tracks',
  ]) {
    assert.equal((await fetch(base + path)).status, 401, path);
  }
});

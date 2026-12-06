// max 8 logins in here, rate limit is 10/15min
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { call, prisma, shutdown } from './helpers.js';

after(shutdown);

const timed = async (body) => {
  const t = performance.now();
  const r = await call('POST', '/auth/login', body);
  return { r, ms: performance.now() - t };
};

test('login timing is the same for fake emails', async () => {
  const known = await timed({ email: 'admin@test.local', password: 'nope-nope-nope' });
  const unknown = await timed({ email: 'nobody@test.local', password: 'nope-nope-nope' });
  assert.equal(known.r.status, 401);
  assert.equal(unknown.r.status, 401);
  assert.equal(known.r.json.error, unknown.r.json.error); // same message too
  assert.ok(unknown.ms > known.ms * 0.5, `unknown ${unknown.ms.toFixed(0)}ms vs known ${known.ms.toFixed(0)}ms`);
  await prisma.user.update({ where: { email: 'admin@test.local' }, data: { failedLogins: 0 } });
});

test('5 wrong passwords lock the account for 15 minutes, even for the right password', async () => {
  for (let i = 0; i < 5; i++) await call('POST', '/auth/login', { email: 'admin@test.local', password: `wrong-${i}` });
  const u = await prisma.user.findUnique({ where: { email: 'admin@test.local' } });
  assert.ok(u.lockedUntil > new Date(Date.now() + 14 * 60_000));
  const r = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  assert.equal(r.status, 401);
  const log = await prisma.securityEvent.findMany();
  assert.ok(log.some((e) => e.type === 'account-locked'));
  assert.ok(log.some((e) => e.type === 'login-blocked'));
  await prisma.user.update({ where: { email: 'admin@test.local' }, data: { lockedUntil: null } });
});

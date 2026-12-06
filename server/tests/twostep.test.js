import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { call, prisma, shutdown } from './helpers.js';
import { codeAt, base32Decode, base32Encode } from '../lib/totp.js';

after(shutdown);

const cookieOf = (r) => r.headers.get('set-cookie').split(';')[0];
let cookie;

test('TOTP codes match the RFC 6238 test vector', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(base32Decode(secret).toString(), '12345678901234567890');
  assert.equal(codeAt(secret, 59_000), '287082');
  assert.equal(codeAt(secret, 1111111109_000), '081804');
});

test('turn on two-step login; after that a code is needed', async () => {
  cookie = cookieOf(
    await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' }),
  );
  const setup = await call('POST', '/auth/two-step/setup', {}, cookie);
  assert.equal(setup.status, 200);
  assert.match(setup.json.qr, /^data:image\/png;base64,/);
  assert.equal((await call('POST', '/auth/two-step/enable', { code: '000000' }, cookie)).status, 400);
  assert.equal((await call('POST', '/auth/two-step/enable', { code: codeAt(setup.json.secret) }, cookie)).status, 200);

  const noCode = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  assert.equal(noCode.status, 401);
  assert.equal(noCode.json.needCode, true);
  const withCode = await call('POST', '/auth/login', {
    email: 'admin@test.local',
    password: 'correct horse battery',
    code: codeAt(setup.json.secret),
  });
  assert.equal(withCode.status, 200);
  cookie = cookieOf(withCode);

  // turning it off needs the password and a code
  assert.equal(
    (await call('POST', '/auth/two-step/disable', { password: 'wrong', code: codeAt(setup.json.secret) }, cookie))
      .status,
    400,
  );
  assert.equal(
    (
      await call(
        'POST',
        '/auth/two-step/disable',
        { password: 'correct horse battery', code: codeAt(setup.json.secret) },
        cookie,
      )
    ).status,
    200,
  );
  const u = await prisma.user.findUnique({ where: { email: 'admin@test.local' } });
  assert.equal(u.totpEnabled, false);
});

test('a session idle for over 30 minutes is logged out', async () => {
  assert.equal((await call('GET', '/admin/stats', undefined, cookie)).status, 200);
  const token = cookie.split('=')[1];
  await prisma.session.update({ where: { token }, data: { lastSeen: new Date(Date.now() - 31 * 60_000) } });
  assert.equal((await call('GET', '/admin/stats', undefined, cookie)).status, 401);
  cookie = cookieOf(
    await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' }),
  );
});

test('subscribers: CSV export defuses formulas; admin can delete one', async () => {
  await call('POST', '/subscribe', { email: '=cmd|calc@evil.co' });
  const csv = await call('GET', '/admin/subscribers.csv', undefined, cookie);
  assert.match(csv.text, /\n'=cmd\|calc@evil\.co,/);
  const sub = await prisma.subscriber.findUnique({ where: { email: '=cmd|calc@evil.co' } });
  assert.equal((await call('DELETE', `/admin/subscribers/${sub.id}`, undefined, cookie)).status, 204);
  assert.equal(await prisma.subscriber.count({ where: { id: sub.id } }), 0);
});

test('the security log records logins, two-step changes and deletes (admin only)', async () => {
  assert.equal((await call('GET', '/admin/security-log')).status, 401);
  const log = await call('GET', '/admin/security-log', undefined, cookie);
  const types = new Set(log.json.map((e) => e.type));
  for (const t of ['login', 'two-step-on', 'two-step-off', 'deleted']) assert.ok(types.has(t), t);
});

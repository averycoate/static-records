import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { call, prisma, shutdown } from './helpers.js';

after(shutdown);

const cookieOf = (r) => r.headers.get('set-cookie').split(';')[0];
const admin = async () =>
  cookieOf(await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' }));

test('order lookup ignores spaces, a leading # and capitals', async () => {
  const { json: order } = await call('POST', '/orders', {
    name: 'Sam',
    email: 'sam@example.com',
    items: [{ productId: 'cd', qty: 1 }],
  });
  const r = await call('POST', '/orders/lookup', { id: ` #${order.id.toLowerCase()} `, email: '  SAM@example.com ' });
  assert.equal(r.status, 200);
  assert.equal(r.json.id, order.id);
});

test('admin input validation (links, dates, names)', async () => {
  const cookie = await admin();
  const r = await call(
    'POST',
    '/admin/releases',
    {
      title: 'Test EP',
      type: 'EP',
      releaseDate: '2026-12-05',
      links: { spotify: 'javascript:alert(1)', apple: 'https://music.apple.com/x', soundcloud: '' },
    },
    cookie,
  );
  assert.equal(r.status, 201);
  assert.equal(r.json.links.spotify, '#');
  assert.equal(r.json.links.apple, 'https://music.apple.com/x');
  assert.equal(r.json.releaseDate, '2026-12-05T12:00:00.000Z');

  const noLetters = await call('POST', '/admin/tracks', { title: '!!!' }, cookie);
  assert.equal(noLetters.status, 400);
  const track = await call('POST', '/admin/tracks', { title: 'New Song', releaseId: r.json.id }, cookie);
  assert.equal(track.status, 201);
  assert.equal(track.json.release.id, r.json.id);
});

test('plays only count for songs that are out', async () => {
  const future = await prisma.release.create({
    data: { id: 'later', title: 'Later', releaseDate: new Date(Date.now() + 864e5 * 30) },
  });
  await prisma.track.create({
    data: { id: 'later-song', title: 'Later', snippet: '', year: 2027, releaseId: future.id },
  });
  assert.equal((await call('POST', '/tracks/later-song/play')).status, 404);
});

test('unknown API addresses get a JSON 404', async () => {
  const r = await call('GET', '/nope');
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'Not found');
});

test('editing a navy product keeps it navy', async () => {
  const cookie = await admin();
  const r = await call(
    'PUT',
    '/admin/products/dial-cap',
    { name: 'Dial Cap', type: 'beanie', price: 30, color: 'navy', stock: '' },
    cookie,
  );
  assert.equal(r.status, 200);
  assert.equal((await prisma.product.findUnique({ where: { id: 'dial-cap' } })).color, 'navy');
});

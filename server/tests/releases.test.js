import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { call, shutdown } from './helpers.js';

after(shutdown);
let cookie;

test('starter songs are singles; latest is the newest by release date', async () => {
  const latest = (await call('GET', '/releases/latest')).json;
  assert.equal(latest.id, 'project-4');
  assert.equal(latest.type, 'Single');
  assert.equal(latest.tracks.length, 1);
  assert.equal((await call('GET', '/tracks/project-4')).json.release.id, 'project-4');
  assert.equal((await call('GET', '/tracks/project-4')).json.lyrics, '');
});

test('an album with songs becomes the latest release; tracks come in order', async () => {
  const login = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const album = await call(
    'POST',
    '/admin/releases',
    { title: 'After Hours', type: 'Album', releaseDate: new Date(Date.now() - 864e5).toISOString() },
    cookie,
  );
  assert.equal(album.status, 201);
  for (const [title, n] of [
    ['Second Song', 2],
    ['First Song', 1],
  ]) {
    const t = await call('POST', '/admin/tracks', { title, releaseId: 'after-hours', trackNumber: n }, cookie);
    assert.equal(t.status, 201);
  }
  const latest = (await call('GET', '/releases/latest')).json;
  assert.equal(latest.id, 'after-hours');
  assert.equal(latest.type, 'Album');
  assert.deepEqual(
    latest.tracks.map((t) => t.title),
    ['First Song', 'Second Song'],
  );
  assert.equal((await call('GET', '/releases/after-hours')).status, 200);
});

test('future releases stay hidden until their date', async () => {
  await call('POST', '/admin/releases', { title: 'Coming Soon', type: 'EP', releaseDate: '2099-01-01' }, cookie);
  await call('POST', '/admin/tracks', { title: 'Future Song', releaseId: 'coming-soon' }, cookie);
  assert.notEqual((await call('GET', '/releases/latest')).json.id, 'coming-soon');
  assert.equal((await call('GET', '/releases/coming-soon')).status, 404);
  assert.equal((await call('GET', '/tracks/future-song')).status, 404);
  assert.ok(!(await call('GET', '/tracks')).json.some((t) => t.id === 'future-song'));
  // admin still sees it
  assert.ok((await call('GET', '/admin/releases', undefined, cookie)).json.some((r) => r.id === 'coming-soon'));
});

test('a new song without a release becomes its own single, out today', async () => {
  const t = (await call('POST', '/admin/tracks', { title: 'Loose Song' }, cookie)).json;
  assert.equal(t.release.type, 'Single');
  assert.equal((await call('GET', '/releases/latest')).json.id, 'loose-song');
});

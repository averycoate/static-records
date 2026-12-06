import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { base, call, dir, shutdown } from './helpers.js';

after(shutdown);

const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a52fd0e50000000049454e44ae426082',
  'hex',
);
const wav = path.join(dir, 'tone.wav');
execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=220:d=75', '-ac', '2', wav]);

let cookie;
async function login() {
  const res = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  cookie = res.headers.get('set-cookie').split(';')[0];
}

async function upload(url, bytes, filename, fields = {}, withCookie = true) {
  const form = new FormData();
  form.append('file', new Blob([bytes]), filename);
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
  const res = await fetch(base + url, { method: 'POST', body: form, headers: withCookie ? { cookie } : {} });
  return { status: res.status, json: await res.json() };
}

test('uploads need a login', async () => {
  assert.equal((await upload('/admin/profile-image', PNG, 'a.png', {}, false)).status, 401);
});

test('product photos are served publicly; fake images are refused', async () => {
  await login();
  const form = new FormData();
  form.append('files', new Blob([PNG]), 'photo.png');
  const ok = await (
    await fetch(base + '/admin/products/logo-tee-black/images', { method: 'POST', body: form, headers: { cookie } })
  ).json();
  const added = ok.image;
  assert.match(added, /^\/uploads\/images\/logo-tee-black-photo-[a-f0-9]+\.png$/);
  assert.ok((await call('GET', '/products/logo-tee-black')).json.images.includes(added));
  assert.equal((await fetch(base.replace('/api', '') + added)).status, 200);

  const bad = new FormData();
  bad.append('files', new Blob([Buffer.from('<script>alert(1)</script>')]), 'evil.png');
  const res = await (
    await fetch(base + '/admin/products/logo-tee-black/images', { method: 'POST', body: bad, headers: { cookie } })
  ).json();
  assert.deepEqual(res.skipped, ['evil.png']);
  assert.equal(res.images.length, 1);
});

test('WAV upload -> 30s mp3 snippet, original stays private', async () => {
  const res = await upload('/admin/tracks/project-1/audio', readFileSync(wav), 'song.wav', { start: 20 });
  assert.equal(res.status, 200);
  assert.match(res.json.snippet, /^\/uploads\/audio\/project-1-[a-f0-9]+\.mp3$/);
  assert.equal(res.json.snippetStart, 20);
  assert.equal(res.json.duration, 75);
  assert.equal(res.json.hasOriginal, true);

  const mp3 = await fetch(base.replace('/api', '') + res.json.snippet);
  assert.equal(mp3.status, 200);
  assert.equal(mp3.headers.get('content-type'), 'audio/mpeg');

  // re-cut near the end: clamped so the snippet still has audio in it
  const recut = await call('POST', '/admin/tracks/project-1/recut', { start: 9999 }, cookie);
  assert.equal(recut.status, 200);
  assert.equal(recut.json.snippetStart, 70);

  const notAudio = await upload('/admin/tracks/project-1/audio', PNG, 'song.wav');
  assert.equal(notAudio.status, 400);
  assert.match(notAudio.json.error, /Only WAV, FLAC or MP3/);

  const originals = await fetch(base.replace('/api', '') + '/uploads/originals/anything.wav');
  assert.equal(originals.status, 404);
});

test('profile picture shows up in public settings and can be removed', async () => {
  const res = await upload('/admin/profile-image', PNG, 'me.png');
  assert.equal(res.status, 200);
  assert.equal((await call('GET', '/settings/profile-image')).json.url, res.json.url);
  await call('DELETE', '/admin/profile-image', undefined, cookie);
  assert.equal((await call('GET', '/settings/profile-image')).json.url, null);
});

test('product gallery: upload several photos at once, reorder, remove', async () => {
  const form = new FormData();
  for (const n of ['a', 'b', 'c']) form.append('files', new Blob([PNG]), `${n}.png`);
  form.append('files', new Blob([Buffer.from('not an image')]), 'evil.png');
  const res = await fetch(base + '/admin/products/beanie/images', {
    method: 'POST',
    body: form,
    headers: { cookie },
  });
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.images.length, 3);
  assert.deepEqual(json.skipped, ['evil.png']);
  assert.equal(json.image, json.images[0]); // first photo is the main one

  const reordered = [json.images[2], json.images[0]]; // drop the middle one, move the last to the front
  const put = await call('PUT', '/admin/products/beanie/images', { images: reordered }, cookie);
  assert.deepEqual(put.json.images, reordered);
  assert.equal(
    (await call('PUT', '/admin/products/beanie/images', { images: ['/uploads/images/not-mine.png'] }, cookie)).status,
    400,
  );
});

test("a single's cover is shared: uploading on the song sets the release cover too", async () => {
  const res = await upload('/admin/tracks/project-2/cover', PNG, 'cover.png');
  assert.equal(res.status, 200);
  assert.equal(res.json.ownCoverImage, null);
  const release = await call('GET', '/releases/project-2');
  assert.equal(release.json.coverImage, res.json.coverImage);
  assert.match(release.json.coverImage, /^\/uploads\/images\//);
  // and the other way round: the song page shows the release's new cover
  const r2 = await upload('/admin/releases/project-2/cover', PNG, 'cover2.png');
  assert.equal((await call('GET', '/tracks/project-2')).json.coverImage, r2.json.coverImage);
});

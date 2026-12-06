import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripJpeg, stripPng, stripWebp } from '../lib/strip.js';

const seg = (marker, body) => {
  const h = Buffer.from([0xff, marker, 0, 0]);
  h.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([h, body]);
};

// EXIF with Orientation = 6 and a fake GPS entry
function exif() {
  const t = Buffer.alloc(8 + 2 + 24 + 4 + 16);
  t.write('MM', 0, 'ascii');
  t.writeUInt16BE(42, 2);
  t.writeUInt32BE(8, 4);
  t.writeUInt16BE(2, 8);
  t.writeUInt16BE(0x0112, 10);
  t.writeUInt16BE(3, 12);
  t.writeUInt32BE(1, 14);
  t.writeUInt16BE(6, 18);
  t.writeUInt16BE(0x8825, 22);
  t.writeUInt16BE(4, 24);
  t.writeUInt32BE(1, 26);
  t.writeUInt32BE(38, 30);
  t.write('GPS 40.7128 -74.0', 38, 'ascii');
  return Buffer.concat([Buffer.from('Exif\0\0', 'binary'), t]);
}

test('JPEG: EXIF/GPS, XMP and comments removed; rotation kept', () => {
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'binary')),
    seg(0xe1, exif()),
    seg(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>Home</x:xmpmeta>', 'binary')),
    seg(0xfe, Buffer.from('shot at home', 'ascii')),
    seg(0xda, Buffer.from([0, 1, 2, 3])),
    Buffer.from([9, 9, 9, 0xff, 0xd9]),
  ]);
  const out = stripJpeg(jpeg);
  const s = out.toString('binary');
  assert.ok(!s.includes('GPS'));
  assert.ok(!s.includes('xmpmeta'));
  assert.ok(!s.includes('shot at home'));
  assert.ok(s.includes('JFIF'));
  assert.ok(s.includes('Exif'));
  const i = s.indexOf('Exif') + 6; // orientation is the only tag left
  assert.equal(out.readUInt16BE(i + 8), 1);
  assert.equal(out.readUInt16BE(i + 10), 0x0112);
  assert.equal(out.readUInt16BE(i + 18), 6);
  assert.ok(out.subarray(-5).equals(Buffer.from([9, 9, 9, 0xff, 0xd9])));
});

const chunk = (type, data) => {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, 'ascii');
  data.copy(b, 8);
  return b;
};

test('PNG: text and EXIF chunks removed, image chunks kept', () => {
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', Buffer.alloc(13)),
    chunk('tEXt', Buffer.from('Location\0home')),
    chunk('eXIf', Buffer.from('GPS')),
    chunk('IDAT', Buffer.from([1, 2, 3])),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  const s = stripPng(png).toString('binary');
  assert.ok(!s.includes('Location') && !s.includes('eXIf'));
  assert.ok(s.includes('IHDR') && s.includes('IDAT') && s.includes('IEND'));
});

test('WebP: EXIF and XMP chunks removed and their flags cleared', () => {
  const c = (type, data) => {
    const b = Buffer.alloc(8 + data.length + (data.length & 1));
    b.write(type, 0, 'ascii');
    b.writeUInt32LE(data.length, 4);
    data.copy(b, 8);
    return b;
  };
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x0c;
  const body = Buffer.concat([
    c('VP8X', vp8x),
    c('VP8 ', Buffer.from([1, 2, 3, 4])),
    c('EXIF', Buffer.from('GPS!')),
    c('XMP ', Buffer.from('home')),
  ]);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'ascii');
  head.writeUInt32LE(body.length + 4, 4);
  head.write('WEBP', 8, 'ascii');
  const out = stripWebp(Buffer.concat([head, body]));
  const s = out.toString('binary');
  assert.ok(!s.includes('GPS') && !s.includes('XMP'));
  assert.equal(out[20] & 0x0c, 0);
  assert.equal(out.readUInt32LE(4), out.length - 8);
});

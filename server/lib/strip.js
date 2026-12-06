// strip GPS/EXIF w/o re-encoding. keep jpeg orientation or phone pics go sideways

const JPEG_DROP = new Set([0xe1, 0xed, 0xfe]); // APP1 (EXIF, XMP), APP13 (IPTC/Photoshop), COM
const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
const WEBP_DROP = new Set(['EXIF', 'XMP ']);

function orientation(seg) {
  if (seg.toString('ascii', 0, 6) !== 'Exif\0\0') return null;
  const t = seg.subarray(6);
  const le = t.toString('ascii', 0, 2) === 'II';
  const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  try {
    const ifd = u32(4);
    const count = u16(ifd);
    for (let i = 0; i < count; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === 0x0112) {
        const v = u16(e + 8);
        return v >= 1 && v <= 8 ? v : null;
      }
    }
  } catch {
    // corrupt EXIF, treat as no orientation
  }
  return null;
}

function orientationOnly(v) {
  const b = Buffer.alloc(6 + 8 + 2 + 12 + 4);
  b.write('Exif\0\0', 0, 'ascii');
  b.write('MM', 6, 'ascii');
  b.writeUInt16BE(42, 8);
  b.writeUInt32BE(8, 10);
  b.writeUInt16BE(1, 14);
  b.writeUInt16BE(0x0112, 16); // Orientation
  b.writeUInt16BE(3, 18);
  b.writeUInt32BE(1, 20);
  b.writeUInt16BE(v, 24);
  b.writeUInt32BE(0, 28); // no next IFD
  return b;
}

function segment(marker, body) {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

export function stripJpeg(buf) {
  const out = [buf.subarray(0, 2)];
  let rot = null;
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) throw new Error('Bad JPEG');
    const marker = buf[i + 1];
    if (marker === 0xda) break; // SOS, rest is image data
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    const body = buf.subarray(i + 4, i + 2 + len);
    if (JPEG_DROP.has(marker)) {
      if (marker === 0xe1) rot ??= orientation(body);
    } else {
      out.push(buf.subarray(i, i + 2 + len));
    }
    i += 2 + len;
  }
  if (rot && rot !== 1) out.splice(1, 0, segment(0xe1, orientationOnly(rot)));
  out.push(buf.subarray(i));
  return Buffer.concat(out);
}

export function stripPng(buf) {
  const out = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('ascii', i + 4, i + 8);
    const end = i + 12 + len;
    if (!PNG_DROP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') break;
  }
  return Buffer.concat(out);
}

export function stripWebp(buf) {
  const chunks = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const type = buf.toString('ascii', i, i + 4);
    const len = buf.readUInt32LE(i + 4);
    const end = i + 8 + len + (len & 1);
    if (!WEBP_DROP.has(type)) chunks.push(Buffer.from(buf.subarray(i, end)));
    i = end;
  }
  // clear the EXIF/XMP flags in VP8X
  const vp8x = chunks.find((c) => c.toString('ascii', 0, 4) === 'VP8X');
  if (vp8x) vp8x[8] &= ~0x0c;
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'ascii');
  head.writeUInt32LE(body.length + 4, 4);
  head.write('WEBP', 8, 'ascii');
  return Buffer.concat([head, body]);
}

export function stripImage(buf, type) {
  if (type === 'jpg') return stripJpeg(buf);
  if (type === 'png') return stripPng(buf);
  if (type === 'webp') return stripWebp(buf);
  return buf;
}

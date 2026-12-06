// TOTP (RFC 6238), SHA-1, 6 digits, 30s steps
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf) {
  let bits = 0,
    value = 0,
    out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(str) {
  let bits = 0,
    value = 0;
  const out = [];
  for (const ch of str.replace(/[\s=]/g, '').toUpperCase()) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error('Bad key');
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newSecret = () => base32Encode(randomBytes(20));

export function codeAt(secret, time = Date.now(), step = 30) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / step)));
  const h = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const o = h[h.length - 1] & 15;
  const n = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return String(n).padStart(6, '0');
}

// ±1 step for clock drift
export function checkCode(secret, code, time = Date.now()) {
  const given = Buffer.from(String(code ?? '').replace(/\s/g, ''));
  if (given.length !== 6) return false;
  return [-1, 0, 1].some((d) => timingSafeEqual(Buffer.from(codeAt(secret, time + d * 30_000)), given));
}

export const otpauthUrl = (secret, email) =>
  `otpauth://totp/${encodeURIComponent(`Static Records:${email}`)}?secret=${secret}&issuer=${encodeURIComponent('Static Records')}`;

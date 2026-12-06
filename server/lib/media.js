import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  mkdirSync,
  openSync,
  readSync,
  closeSync,
  renameSync,
  unlinkSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import { stripImage } from './strip.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const UPLOADS = process.env.UPLOADS_DIR || path.join(root, 'uploads');
export const DIRS = {
  images: path.join(UPLOADS, 'images'),
  originals: path.join(UPLOADS, 'originals'),
  audio: path.join(UPLOADS, 'audio'),
  tmp: path.join(UPLOADS, 'tmp'),
};
for (const d of Object.values(DIRS)) mkdirSync(d, { recursive: true });

export const SNIPPET_SECONDS = 30;
export const LIMITS = { image: 15 * 1024 * 1024, audio: 200 * 1024 * 1024 };

function head(file, n = 16) {
  const fd = openSync(file, 'r');
  const buf = Buffer.alloc(n);
  readSync(fd, buf, 0, n, 0);
  closeSync(fd);
  return buf;
}

// by magic bytes, never by the filename
export function sniffImage(file) {
  const b = head(file);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export function sniffAudio(file) {
  const b = head(file);
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE') return 'wav';
  if (b.toString('ascii', 0, 4) === 'fLaC') return 'flac';
  if (b.toString('ascii', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  return null;
}

const name = (prefix, ext) => `${prefix}-${randomBytes(6).toString('hex')}.${ext}`;
const safePrefix = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40) || 'file';

export function storeImage(tmpFile, prefix) {
  const ext = sniffImage(tmpFile);
  if (!ext) {
    removeQuietly(tmpFile);
    throw new Error('Only JPG, PNG or WebP images');
  }
  const file = name(safePrefix(prefix), ext);
  let clean;
  try {
    clean = stripImage(readFileSync(tmpFile), ext);
  } catch {
    removeQuietly(tmpFile);
    throw new Error('That image looks damaged');
  }
  writeFileSync(path.join(DIRS.images, file), clean);
  removeQuietly(tmpFile);
  return `/uploads/images/${file}`;
}

export function storeOriginal(tmpFile, prefix) {
  const ext = sniffAudio(tmpFile);
  if (!ext) {
    removeQuietly(tmpFile);
    throw new Error('Only WAV, FLAC or MP3 audio');
  }
  const file = name(safePrefix(prefix), ext);
  renameSync(tmpFile, path.join(DIRS.originals, file));
  return `/uploads/originals/${file}`;
}

export function toDisk(url) {
  if (!url?.startsWith('/uploads/')) return null;
  const full = path.join(UPLOADS, url.slice('/uploads/'.length));
  if (!full.startsWith(UPLOADS)) return null; // ../ tricks
  return full;
}

export function removeQuietly(fileOrUrl) {
  const p = fileOrUrl?.startsWith('/uploads/') ? toDisk(fileOrUrl) : fileOrUrl;
  try {
    if (p && existsSync(p)) unlinkSync(p);
  } catch {
    /* already gone */
  }
}

function run(args) {
  return new Promise((resolve, reject) =>
    execFile(ffmpegPath, args, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) =>
      err ? reject(Object.assign(err, { stderr })) : resolve(stderr),
    ),
  );
}

export async function durationOf(file) {
  const info = await run(['-hide_banner', '-i', file, '-f', 'null', '-t', '0', '-']).catch((e) => e.stderr || '');
  const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(info);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

export async function makeSnippet(originalUrl, start, prefix) {
  const src = toDisk(originalUrl);
  const duration = await durationOf(src);
  if (!duration) throw new Error('Could not read that audio file');
  const from = Math.max(0, Math.min(Number(start) || 0, Math.max(0, duration - 5)));
  const len = Math.min(SNIPPET_SECONDS, duration - from);
  const file = name(safePrefix(prefix), 'mp3');
  await run([
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(from),
    '-t',
    String(len),
    '-i',
    src,
    '-vn',
    '-map_metadata',
    '-1',
    '-ac',
    '2',
    '-ar',
    '44100',
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '160k',
    '-af',
    `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, len - 1.5)}:d=1.5`,
    path.join(DIRS.audio, file),
  ]);
  return { url: `/uploads/audio/${file}`, start: Math.round(from), duration: Math.round(duration) };
}

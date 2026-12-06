// admin stuff -> catalog.json + public/starter so it ships with the repo
// snippets + images only. no full songs, logins, orders, subs, printful ids
import { copyFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../lib/db.js';
import { UPLOADS } from '../lib/media.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const STARTER = path.join(root, 'public/starter');
const kept = new Set();
const missing = [];

// /uploads/x -> /starter/x
function bring(url) {
  if (!url?.startsWith('/uploads/')) return url ?? null;
  const rel = url.slice('/uploads/'.length);
  if (rel.startsWith('originals/') || rel.includes('..')) return null; // never the full songs
  const from = path.join(UPLOADS, rel);
  if (!existsSync(from)) {
    missing.push(url);
    return null;
  }
  const to = path.join(STARTER, rel);
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
  kept.add(path.normalize(to));
  return `/starter/${rel.replace(/\\/g, '/')}`;
}

const links = (x) => ({ spotify: x.spotify, apple: x.apple, soundcloud: x.soundcloud });

const releases = await prisma.release.findMany({
  include: { tracks: { orderBy: { trackNumber: 'asc' } } },
  orderBy: { releaseDate: 'desc' },
});
const products = await prisma.product.findMany({ orderBy: { sortOrder: 'asc' } });
const setting = async (key) => (await prisma.setting.findUnique({ where: { key } }))?.value ?? null;

const catalog = {
  releases: releases
    .filter((r) => r.tracks.length)
    .map((r) => ({
      id: r.id,
      title: r.title,
      type: r.type,
      releaseDate: r.releaseDate.toISOString(),
      coverImage: bring(r.coverImage),
      links: links(r),
      tracks: r.tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        duration: t.duration,
        bpm: t.bpm,
        snippet: bring(t.snippet),
        snippetStart: t.snippetStart,
        coverImage: bring(t.coverImage),
        trackNumber: t.trackNumber,
        links: links(t),
        lyrics: t.lyrics,
        credits: t.credits,
      })),
    })),
  products: products.map((p) => {
    let images = [];
    try {
      images = JSON.parse(p.images || '[]');
    } catch {
      images = [];
    }
    for (const old of [p.image, p.tryOnImage]) if (old && !images.includes(old)) images.push(old);
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      price: p.price / 100,
      color: p.color,
      sizes: p.sizes ? p.sizes.split(',') : [],
      description: p.description,
      stock: p.stock,
      limited: p.limited,
      active: p.active,
      comingSoon: p.comingSoon,
      images: images.map(bring).filter(Boolean),
    };
  }),
  settings: {
    nextRelease: (await setting('nextRelease')) ? JSON.parse(await setting('nextRelease')) : null,
    profileImage: bring(await setting('profileImage')),
  },
};

writeFileSync(path.join(root, 'prisma/catalog.json'), JSON.stringify(catalog, null, 2) + '\n');

// delete leftovers from old exports
function prune(dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) prune(p);
    else if (!kept.has(path.normalize(p))) unlinkSync(p);
  }
}
prune(STARTER);

const songs = catalog.releases.reduce((n, r) => n + r.tracks.length, 0);
console.log(`Exported ${catalog.releases.length} releases (${songs} songs) and ${catalog.products.length} products.`);
console.log(`Copied ${kept.size} files (snippets and images) into server/public/starter/.`);
if (missing.length) console.log(`Skipped ${missing.length} files that weren't on disk:\n  ${missing.join('\n  ')}`);
console.log('Not included: full songs, logins, orders, subscribers, play counts, security log, Printful IDs.');
console.log('Next: run "git status" to see what changed, then commit and push.');
await prisma.$disconnect();

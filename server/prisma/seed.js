// first run only. catalog.json comes from export-catalog
import { readFileSync } from 'node:fs';
import { prisma } from '../lib/db.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const isTestDb = process.env.DATABASE_URL?.includes('sr-test-');

// tests get fixed products
const catalog = isTestDb
  ? { releases: [], products: read('../tests/fixtures/products.json'), settings: {} }
  : read('./catalog.json');

const seeded =
  (await prisma.setting.findUnique({ where: { key: 'seeded' } })) ||
  (await prisma.track.count()) > 0 ||
  (await prisma.product.count()) > 0;

if (!seeded) {
  for (const r of catalog.releases) {
    await prisma.release.create({
      data: {
        id: r.id,
        title: r.title,
        type: r.type ?? 'Single',
        releaseDate: new Date(r.releaseDate),
        coverImage: r.coverImage ?? null,
        spotify: r.links?.spotify ?? '#',
        apple: r.links?.apple ?? '#',
        soundcloud: r.links?.soundcloud ?? '#',
        tracks: {
          create: r.tracks.map((t, i) => ({
            id: t.id,
            title: t.title,
            artist: t.artist ?? 'Static Records',
            duration: t.duration ?? '',
            bpm: t.bpm ?? null,
            snippet: t.snippet ?? '',
            snippetStart: t.snippetStart ?? 0,
            coverImage: t.coverImage ?? null,
            trackNumber: t.trackNumber ?? i + 1,
            year: new Date(r.releaseDate).getUTCFullYear(),
            spotify: t.links?.spotify ?? '#',
            apple: t.links?.apple ?? '#',
            soundcloud: t.links?.soundcloud ?? '#',
            lyrics: t.lyrics ?? '',
            credits: t.credits ?? '',
          })),
        },
      },
    });
  }

  for (const [i, p] of catalog.products.entries()) {
    await prisma.product.create({
      data: {
        id: p.id,
        name: p.name,
        type: p.type,
        price: Math.round(p.price * 100),
        color: p.color ?? 'black',
        sizes: (p.sizes ?? []).join(','),
        description: p.description ?? '',
        stock: p.stock ?? null,
        limited: Boolean(p.limited),
        active: p.active !== false,
        comingSoon: Boolean(p.comingSoon),
        images: JSON.stringify(p.images ?? []),
        sortOrder: i,
      },
    });
  }

  for (const [key, value] of Object.entries(catalog.settings ?? {})) {
    if (value == null) continue;
    await prisma.setting.create({
      data: { key, value: typeof value === 'string' ? value : JSON.stringify(value) },
    });
  }
  await prisma.setting.create({ data: { key: 'seeded', value: new Date().toISOString() } });
}

if (!isTestDb && process.env.NODE_ENV !== 'test') {
  const songs = catalog.releases.reduce((n, r) => n + r.tracks.length, 0);
  console.log(seeded ? 'Database up to date' : `Set up with ${songs} songs and ${catalog.products.length} products`);
  await prisma.$disconnect();
}

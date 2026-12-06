import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient(
  process.env.DATABASE_URL ? { datasourceUrl: process.env.DATABASE_URL } : undefined,
);

const parseImages = (p) => {
  try {
    return JSON.parse(p.images || '[]');
  } catch {
    return [];
  }
};
// image/tryOnImage are from before galleries existed
export const productImages = (p) => {
  const list = parseImages(p);
  for (const old of [p.image, p.tryOnImage]) if (old && !list.includes(old)) list.push(old);
  return list;
};

export function toProduct(p) {
  const images = productImages(p);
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
    soldOut: p.stock === 0,
    images,
    image: images[0] ?? null,
    comingSoon: p.comingSoon,
    printfulTemplateId: p.printfulTemplateId,
    printfulProductId: p.printfulProductId,
    printfulColor: p.printfulColor,
  };
}

export const toTrack = (t) => {
  const r = t.album;
  const link = (k) => (t[k] && t[k] !== '#' ? t[k] : (r?.[k] ?? '#'));
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    duration: t.duration,
    bpm: t.bpm,
    snippet: t.snippet,
    coverImage: t.coverImage ?? r?.coverImage ?? null,
    ownCoverImage: t.coverImage ?? null,
    release: r ? { id: r.id, title: r.title, type: r.type, releaseDate: r.releaseDate } : null,
    releaseId: t.releaseId,
    trackNumber: t.trackNumber,
    year: r ? new Date(r.releaseDate).getFullYear() : t.year,
    links: { spotify: link('spotify'), apple: link('apple'), soundcloud: link('soundcloud') },
    ownLinks: { spotify: t.spotify, apple: t.apple, soundcloud: t.soundcloud },
    lyrics: t.lyrics,
    credits: t.credits,
    plays: t.plays,
    snippetStart: t.snippetStart,
    hasOriginal: Boolean(t.original),
  };
};

export const toRelease = (r) => ({
  id: r.id,
  title: r.title,
  type: r.type,
  releaseDate: r.releaseDate,
  year: new Date(r.releaseDate).getFullYear(),
  coverImage: r.coverImage,
  links: { spotify: r.spotify, apple: r.apple, soundcloud: r.soundcloud },
  trackCount: r.tracks?.length ?? r._count?.tracks ?? 0,
  tracks: r.tracks
    ? [...r.tracks].sort((a, b) => a.trackNumber - b.trackNumber).map((t) => toTrack({ ...t, album: r }))
    : undefined,
});

export const released = () => ({ releaseDate: { lte: new Date() } });

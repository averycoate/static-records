import { Router } from 'express';
import multer from 'multer';
import { randomBytes } from 'node:crypto';
import { prisma, productImages, toProduct, toRelease, toTrack } from '../lib/db.js';
import { requireAdmin } from '../lib/auth.js';
import { DIRS, LIMITS, makeSnippet, removeQuietly, storeImage, storeOriginal } from '../lib/media.js';

const router = Router();
router.use(requireAdmin);

const upload = (maxBytes) =>
  multer({
    storage: multer.diskStorage({
      destination: DIRS.tmp,
      filename: (req, file, cb) => cb(null, randomBytes(12).toString('hex')),
    }),
    limits: { fileSize: maxBytes, files: 1 },
  }).single('file');

const receive = (maxBytes) => (req, res, next) =>
  upload(maxBytes)(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE')
      return res.status(413).json({ error: `File too large (max ${Math.round(maxBytes / 1048576)} MB)` });
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'Choose a file first' });
    next();
  });

const fail = (res, err, tmp) => {
  removeQuietly(tmp);
  res.status(400).json({ error: err.message });
};

async function findTrack(req, res) {
  const t = await prisma.track.findUnique({ where: { id: req.params.id }, include: { album: true } });
  if (!t) res.status(404).json({ error: 'Track not found' });
  return t;
}
async function findProduct(req, res) {
  const p = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!p) res.status(404).json({ error: 'Product not found' });
  return p;
}

router.post('/tracks/:id/audio', receive(LIMITS.audio), async (req, res) => {
  const t = await findTrack(req, res);
  if (!t) return removeQuietly(req.file.path);
  let original;
  try {
    original = storeOriginal(req.file.path, t.id);
    const snip = await makeSnippet(original, req.body.start, t.id);
    const updated = await prisma.track.update({
      where: { id: t.id },
      data: { original, snippet: snip.url, snippetStart: snip.start },
      include: { album: true },
    });
    if (t.original) removeQuietly(t.original);
    if (t.snippet?.startsWith('/uploads/')) removeQuietly(t.snippet);
    res.json({ ...toTrack(updated), duration: snip.duration });
  } catch (err) {
    removeQuietly(original);
    fail(res, err.stderr ? new Error('Could not convert that audio file') : err, req.file.path);
  }
});

router.post('/tracks/:id/recut', async (req, res) => {
  const t = await findTrack(req, res);
  if (!t) return;
  if (!t.original) return res.status(400).json({ error: 'Upload the full song first' });
  try {
    const snip = await makeSnippet(t.original, req.body?.start, t.id);
    const updated = await prisma.track.update({
      where: { id: t.id },
      data: { snippet: snip.url, snippetStart: snip.start },
      include: { album: true },
    });
    if (t.snippet?.startsWith('/uploads/')) removeQuietly(t.snippet);
    res.json({ ...toTrack(updated), duration: snip.duration });
  } catch (err) {
    fail(res, err);
  }
});

// singles keep their cover on the release so it shows everywhere
const isSingle = (t) => t.album?.type === 'Single';

router.post('/tracks/:id/cover', receive(LIMITS.image), async (req, res) => {
  const t = await findTrack(req, res);
  if (!t) return removeQuietly(req.file.path);
  try {
    const coverImage = storeImage(req.file.path, `${t.id}-cover`);
    if (isSingle(t)) {
      await prisma.release.update({ where: { id: t.album.id }, data: { coverImage } });
      if (t.album.coverImage !== coverImage) removeQuietly(t.album.coverImage);
    }
    const updated = await prisma.track.update({
      where: { id: t.id },
      data: { coverImage: isSingle(t) ? null : coverImage },
      include: { album: true },
    });
    removeQuietly(t.coverImage);
    res.json(toTrack(updated));
  } catch (err) {
    fail(res, err, req.file.path);
  }
});

router.delete('/tracks/:id/cover', async (req, res) => {
  const t = await findTrack(req, res);
  if (!t) return;
  removeQuietly(t.coverImage);
  if (isSingle(t)) {
    removeQuietly(t.album.coverImage);
    await prisma.release.update({ where: { id: t.album.id }, data: { coverImage: null } });
  }
  res.json(
    toTrack(await prisma.track.update({ where: { id: t.id }, data: { coverImage: null }, include: { album: true } })),
  );
});

router.post('/releases/:id/cover', receive(LIMITS.image), async (req, res) => {
  const r = await prisma.release.findUnique({ where: { id: req.params.id } });
  if (!r) {
    removeQuietly(req.file.path);
    return res.status(404).json({ error: 'Release not found' });
  }
  try {
    const coverImage = storeImage(req.file.path, `${r.id}-cover`);
    const updated = await prisma.release.update({
      where: { id: r.id },
      data: { coverImage },
      include: { tracks: true },
    });
    removeQuietly(r.coverImage);
    if (r.type === 'Single') {
      for (const t of updated.tracks.filter((t) => t.coverImage)) removeQuietly(t.coverImage);
      await prisma.track.updateMany({ where: { releaseId: r.id }, data: { coverImage: null } });
      updated.tracks = updated.tracks.map((t) => ({ ...t, coverImage: null }));
    }
    res.json(toRelease(updated));
  } catch (err) {
    fail(res, err, req.file.path);
  }
});
router.delete('/releases/:id/cover', async (req, res) => {
  const r = await prisma.release.findUnique({ where: { id: req.params.id } });
  if (!r) return res.status(404).json({ error: 'Release not found' });
  removeQuietly(r.coverImage);
  res.json(
    toRelease(
      await prisma.release.update({ where: { id: r.id }, data: { coverImage: null }, include: { tracks: true } }),
    ),
  );
});

const MAX_PHOTOS = 40;
const uploadMany = multer({
  storage: multer.diskStorage({
    destination: DIRS.tmp,
    filename: (req, file, cb) => cb(null, randomBytes(12).toString('hex')),
  }),
  limits: { fileSize: LIMITS.image, files: MAX_PHOTOS },
}).array('files', MAX_PHOTOS);

const saveImages = (id, list) =>
  prisma.product.update({ where: { id }, data: { images: JSON.stringify(list), image: null, tryOnImage: null } });

router.post(
  '/products/:id/images',
  (req, res, next) =>
    uploadMany(req, res, (err) => {
      if (err?.code === 'LIMIT_FILE_SIZE')
        return res.status(413).json({ error: `Each photo must be under ${Math.round(LIMITS.image / 1048576)} MB` });
      if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE')
        return res.status(400).json({ error: `Up to ${MAX_PHOTOS} photos at a time` });
      if (err) return res.status(400).json({ error: err.message });
      next();
    }),
  async (req, res) => {
    const files = req.files ?? [];
    const p = await findProduct(req, res);
    if (!p) return files.forEach((f) => removeQuietly(f.path));
    if (!files.length) return res.status(400).json({ error: 'Choose photos first' });
    const list = productImages(p);
    const skipped = [];
    for (const f of files) {
      try {
        list.push(storeImage(f.path, `${p.id}-photo`));
      } catch {
        skipped.push(f.originalname);
      }
    }
    for (const extra of list.slice(60)) removeQuietly(extra);
    const updated = await saveImages(p.id, list.slice(0, 60));
    res.json({ ...toProduct(updated), skipped });
  },
);

router.put('/products/:id/images', async (req, res) => {
  const p = await findProduct(req, res);
  if (!p) return;
  const current = productImages(p);
  const wanted = Array.isArray(req.body?.images) ? req.body.images : null;
  // reorder/remove only, no new URLs
  if (!wanted || !wanted.every((u) => current.includes(u)))
    return res.status(400).json({ error: 'Unknown photo in list' });
  for (const url of current) if (!wanted.includes(url)) removeQuietly(url);
  res.json(toProduct(await saveImages(p.id, [...new Set(wanted)])));
});

router.post('/profile-image', receive(LIMITS.image), async (req, res) => {
  try {
    const url = storeImage(req.file.path, 'profile');
    const old = await prisma.setting.findUnique({ where: { key: 'profileImage' } });
    await prisma.setting.upsert({
      where: { key: 'profileImage' },
      update: { value: url },
      create: { key: 'profileImage', value: url },
    });
    if (old) removeQuietly(old.value);
    res.json({ url });
  } catch (err) {
    fail(res, err, req.file.path);
  }
});

router.delete('/profile-image', async (req, res) => {
  const old = await prisma.setting.findUnique({ where: { key: 'profileImage' } });
  if (old) {
    removeQuietly(old.value);
    await prisma.setting.delete({ where: { key: 'profileImage' } });
  }
  res.json({ url: null });
});

export default router;

import { Router } from 'express';
import { prisma, released, toRelease } from '../lib/db.js';

const router = Router();
const withTracks = { tracks: true };

router.get('/', async (req, res) => {
  const releases = await prisma.release.findMany({
    where: released(),
    include: withTracks,
    orderBy: { releaseDate: 'desc' },
  });
  res.json(releases.filter((r) => r.tracks.length).map(toRelease));
});

router.get('/latest', async (req, res) => {
  const r = await prisma.release.findFirst({
    where: { ...released(), tracks: { some: {} } },
    include: withTracks,
    orderBy: { releaseDate: 'desc' },
  });
  res.json(r ? toRelease(r) : null);
});

router.get('/:id', async (req, res) => {
  const release = await prisma.release.findFirst({
    where: { id: req.params.id, ...released() },
    include: withTracks,
  });
  if (!release) return res.status(404).json({ error: 'Release not found' });
  res.json(toRelease(release));
});

export default router;

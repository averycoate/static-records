import { Router } from 'express';
import { prisma, released, toTrack } from '../lib/db.js';
import { rateLimit } from '../lib/rateLimit.js';

const router = Router();

router.get('/', async (req, res) => {
  const tracks = await prisma.track.findMany({
    where: { album: released() },
    include: { album: true },
    orderBy: [{ album: { releaseDate: 'desc' } }, { trackNumber: 'asc' }],
  });
  res.json(tracks.map(toTrack));
});

router.get('/:id', async (req, res) => {
  const track = await prisma.track.findFirst({
    where: { id: req.params.id, album: released() },
    include: { album: true },
  });
  if (!track) return res.status(404).json({ error: 'Track not found' });
  res.json(toTrack(track));
});

router.post('/:id/play', rateLimit({ windowMs: 60_000, max: 30 }), async (req, res) => {
  const r = await prisma.track.updateMany({
    where: { id: req.params.id, album: released() },
    data: { plays: { increment: 1 } },
  });
  res.status(r.count ? 204 : 404).end();
});

export default router;

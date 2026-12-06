import { Router } from 'express';
import { prisma } from '../lib/db.js';

const router = Router();

router.get('/next-release', async (req, res) => {
  const s = await prisma.setting.findUnique({ where: { key: 'nextRelease' } });
  res.json(s ? JSON.parse(s.value) : null);
});

router.get('/profile-image', async (req, res) => {
  const s = await prisma.setting.findUnique({ where: { key: 'profileImage' } });
  res.json({ url: s?.value ?? null });
});

router.get('/public', (req, res) => {
  res.json({ turnstileSiteKey: process.env.TURNSTILE_SECRET_KEY ? process.env.TURNSTILE_SITE_KEY || null : null });
});

export default router;

import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { rateLimit } from '../lib/rateLimit.js';
import { humanCheck } from '../lib/turnstile.js';

const router = Router();

router.post('/', rateLimit({ max: 5 }), async (req, res) => {
  // honeypot: pretend it worked
  if (req.body?.website) return res.status(201).json({ ok: true });
  const email = String(req.body?.email ?? '')
    .trim()
    .toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) {
    return res.status(400).json({ error: 'Enter a valid email' });
  }
  if (!(await humanCheck(req.body?.turnstile, req.ip)))
    return res.status(400).json({ error: 'Human check failed. Refresh and try again.' });
  await prisma.subscriber.upsert({ where: { email }, update: {}, create: { email } });
  res.status(201).json({ ok: true });
});

export default router;

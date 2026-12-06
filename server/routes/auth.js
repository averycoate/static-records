import { Router } from 'express';
import QRCode from 'qrcode';
import { prisma } from '../lib/db.js';
import {
  login,
  logout,
  currentUser,
  setSessionCookie,
  clearSessionCookie,
  requireAdmin,
  checkPassword,
} from '../lib/auth.js';
import { rateLimit } from '../lib/rateLimit.js';
import { humanCheck } from '../lib/turnstile.js';
import { newSecret, checkCode, otpauthUrl } from '../lib/totp.js';
import { logEvent } from '../lib/securityLog.js';

const router = Router();
const FAIL_MESSAGE = 'Wrong email, password or code. After 5 wrong tries, login pauses for 15 minutes.';

router.post(
  '/login',
  rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many login attempts. Try again in 15 minutes.' }),
  async (req, res) => {
    const { email = '', password = '', code, turnstile } = req.body ?? {};
    if (!(await humanCheck(turnstile, req.ip)))
      return res.status(400).json({ error: 'Human check failed. Refresh and try again.' });
    const r = await login(email, password, code, req.ip);
    if (r.result === 'need-code')
      return res.status(401).json({ needCode: true, error: 'Enter the 6-digit code from your authenticator app' });
    if (r.result !== 'ok') return res.status(401).json({ error: FAIL_MESSAGE });
    setSessionCookie(req, res, r.token);
    res.json({ email: r.user.email });
  },
);

router.post('/logout', async (req, res) => {
  const user = await currentUser(req);
  await logout(req);
  if (user) await logEvent('logout', { email: user.email, ip: req.ip });
  clearSessionCookie(res);
  res.status(204).end();
});

router.get('/me', async (req, res) => {
  const user = await currentUser(req);
  res.json(user ? { email: user.email, twoStep: user.totpEnabled } : null);
});

router.post('/two-step/setup', requireAdmin, async (req, res) => {
  if (req.user.totpEnabled) return res.status(400).json({ error: 'Two-step login is already on' });
  const secret = newSecret();
  await prisma.user.update({ where: { id: req.user.id }, data: { totpSecret: secret } });
  const url = otpauthUrl(secret, req.user.email);
  res.json({ secret, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) });
});

router.post('/two-step/enable', requireAdmin, rateLimit({ max: 10 }), async (req, res) => {
  if (!req.user.totpSecret || !checkCode(req.user.totpSecret, req.body?.code))
    return res.status(400).json({ error: "That code didn't match. Try the newest one." });
  await prisma.user.update({ where: { id: req.user.id }, data: { totpEnabled: true } });
  // kill other sessions
  await prisma.session.deleteMany({ where: { userId: req.user.id, NOT: { token: req.user.token } } });
  await logEvent('two-step-on', { email: req.user.email, ip: req.ip });
  res.json({ ok: true });
});

router.post('/two-step/disable', requireAdmin, rateLimit({ max: 10 }), async (req, res) => {
  const okPw = await checkPassword(req.user, req.body?.password);
  if (!okPw || !checkCode(req.user.totpSecret, req.body?.code)) {
    await logEvent('two-step-off-failed', { email: req.user.email, ip: req.ip });
    return res.status(400).json({ error: 'Wrong password or code' });
  }
  await prisma.user.update({ where: { id: req.user.id }, data: { totpEnabled: false, totpSecret: null } });
  await logEvent('two-step-off', { email: req.user.email, ip: req.ip });
  res.json({ ok: true });
});

export default router;

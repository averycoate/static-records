import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from './db.js';
import { checkCode } from './totp.js';
import { logEvent } from './securityLog.js';

const COOKIE = 'sr_session';
const SESSION_DAYS = 7;
const IDLE_MS = 30 * 60_000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

// compared against for unknown emails, so timing doesn't reveal which accounts exist
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), 12);

function readCookie(req, name) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export const hashPassword = (pw) => bcrypt.hash(pw, 12);
export const checkPassword = (user, pw) => bcrypt.compare(String(pw ?? ''), user.passwordHash);

// unknown email, wrong password and locked account all return the same 'fail'
export async function login(email, password, code, ip) {
  email = String(email).toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await bcrypt.compare(String(password), user?.passwordHash ?? DUMMY_HASH);

  if (!user) {
    await logEvent('login-failed', { email, ip, detail: 'no such account' });
    return { result: 'fail' };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await logEvent('login-blocked', { email, ip, detail: 'account locked' });
    return { result: 'fail' };
  }
  if (passwordOk && user.totpEnabled && !code) return { result: 'need-code' };

  const ok = passwordOk && (!user.totpEnabled || checkCode(user.totpSecret, code));
  if (!ok) {
    const fails = user.failedLogins + 1;
    const lock = fails >= MAX_FAILS;
    await prisma.user.update({
      where: { id: user.id },
      data: lock ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: fails },
    });
    await logEvent(lock ? 'account-locked' : 'login-failed', {
      email,
      ip,
      detail: passwordOk ? 'wrong two-step code' : 'wrong password',
    });
    return { result: 'fail' };
  }

  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  const token = randomBytes(32).toString('hex');
  await prisma.session.create({
    data: { token, userId: user.id, expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5) },
  });
  await logEvent('login', { email, ip });
  return { result: 'ok', token, user };
}

export function setSessionCookie(req, res, token) {
  res.setHeader('Set-Cookie', [
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}` +
      (req.secure || process.env.NODE_ENV === 'production' ? '; Secure' : ''),
  ]);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

let lastSweep = 0;
async function sweepSessions() {
  if (Date.now() - lastSweep < 3600e3) return;
  lastSweep = Date.now();
  await prisma.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: new Date() } }, { lastSeen: { lt: new Date(Date.now() - IDLE_MS) } }] },
  });
}

export async function currentUser(req) {
  sweepSessions().catch(() => {});
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  const idle = Date.now() - session.lastSeen.getTime();
  if (idle > IDLE_MS) {
    await prisma.session.deleteMany({ where: { token } });
    return null;
  }
  if (idle > 60_000) await prisma.session.update({ where: { token }, data: { lastSeen: new Date() } });
  return { ...session.user, token };
}

export async function logout(req) {
  const token = readCookie(req, COOKIE);
  if (token) await prisma.session.deleteMany({ where: { token } });
}

export async function requireAdmin(req, res, next) {
  const user = await currentUser(req);
  if (!user) return res.status(401).json({ error: 'Log in first' });
  req.user = user;
  next();
}

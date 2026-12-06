import { prisma } from './db.js';

const KEEP_DAYS = 90;
let lastPrune = 0;

// swallow errors, a failed log write shouldn't fail the login
export async function logEvent(type, { email, ip, detail } = {}) {
  try {
    await prisma.securityEvent.create({
      data: {
        type,
        email: email ? String(email).slice(0, 200) : null,
        ip: ip ?? null,
        detail: detail ? String(detail).slice(0, 300) : null,
      },
    });
    if (Date.now() - lastPrune > 86400e3) {
      lastPrune = Date.now();
      await prisma.securityEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 864e5) } } });
    }
  } catch (err) {
    console.error('security log:', err.message);
  }
}

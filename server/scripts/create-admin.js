// npm run create-admin -- you@example.com "password"   (also resets + unlocks)
// --no-two-step if you lost your phone
import { prisma } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';

const args = process.argv.slice(2);
const noTwoStep = args.includes('--no-two-step');
const [email, password] = args.filter((a) => a !== '--no-two-step');
if (!email || !password) {
  console.log('Usage: npm run create-admin -- you@example.com "a long password"');
  process.exit(1);
}
if (password.length < 10) {
  console.log('Use a password of at least 10 characters.');
  process.exit(1);
}
const passwordHash = await hashPassword(password);
const e = email.toLowerCase().trim();
const reset = {
  passwordHash,
  failedLogins: 0,
  lockedUntil: null,
  ...(noTwoStep ? { totpEnabled: false, totpSecret: null } : {}),
};
await prisma.user.upsert({ where: { email: e }, update: reset, create: { email: e, passwordHash } });
await prisma.session.deleteMany({ where: { user: { email: e } } }); // log out old sessions
console.log(`Admin ready: ${e}. Log in at /backstage`);
await prisma.$disconnect();

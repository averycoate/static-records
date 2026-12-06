// npm run backup -> server/backups/<timestamp>/, keeps the last 10
import { cpSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../lib/db.js';
import { UPLOADS } from '../lib/media.js';

const KEEP = 10;
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const backups = path.join(root, 'backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dest = path.join(backups, stamp);
mkdirSync(dest, { recursive: true });

// works while the site is running
const dbCopy = path.join(dest, 'app.db').replace(/\\/g, '/');
await prisma.$executeRawUnsafe(`VACUUM INTO '${dbCopy.replace(/'/g, "''")}'`);
if (existsSync(UPLOADS))
  cpSync(UPLOADS, path.join(dest, 'uploads'), { recursive: true, filter: (p) => !p.includes(`${path.sep}tmp`) });
await prisma.$disconnect();

const old = readdirSync(backups).sort().slice(0, -KEEP);
for (const d of old) rmSync(path.join(backups, d), { recursive: true, force: true });
console.log(`Backup saved: server/backups/${stamp}`);
console.log('To restore: stop the site, copy app.db into server/prisma/ and uploads/ into server/.');

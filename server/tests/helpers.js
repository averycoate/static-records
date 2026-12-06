// fresh db + app on a random port per run
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = mkdtempSync(path.join(tmpdir(), 'sr-test-'));
const dbFile = path.join(dir, 'test.db').replace(/\\/g, '/'); // forward slashes for Prisma on Windows
process.env.DATABASE_URL = `file:${dbFile}`;
process.env.UPLOADS_DIR = path.join(dir, 'uploads'); // uploads go to the throwaway folder too
process.env.STRIPE_SECRET_KEY = '';
process.env.ALLOW_DEMO_ORDERS = '1'; // the tests place orders without Stripe        // use the demo checkout
process.env.STRIPE_WEBHOOK_SECRET = '';
process.env.TURNSTILE_SECRET_KEY = ''; // human check off in tests

// copy schema.prisma, point it at the temp db
const schema = readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8').replace('file:./app.db', `file:${dbFile}`);
const schemaFile = path.join(dir, 'schema.prisma');
writeFileSync(schemaFile, schema);
execFileSync(
  process.execPath,
  [path.join(root, 'node_modules/prisma/build/index.js'), 'db', 'push', '--skip-generate', '--schema', schemaFile],
  { stdio: 'ignore' },
);

const { prisma } = await import('../lib/db.js');
await import('../prisma/seed.js');
// test songs, project 1 (oldest) -> 4 (newest)
for (const n of [1, 2, 3, 4]) {
  await prisma.release.create({
    data: {
      id: `project-${n}`,
      title: `Project ${n}`,
      releaseDate: new Date(Date.UTC(2026, n, 1, 12)),
      tracks: {
        create: {
          id: `project-${n}`,
          title: `Project ${n}`,
          snippet: `/audio/project-${n}.mp3`,
          year: 2026,
          credits: '',
        },
      },
    },
  });
}
const { hashPassword } = await import('../lib/auth.js');
await prisma.user.create({
  data: { email: 'admin@test.local', passwordHash: await hashPassword('correct horse battery') },
});

const { app } = await import('../app.js');
const server = app.listen(0);
export const base = `http://127.0.0.1:${server.address().port}/api`;
export { prisma, dir };

export async function call(method, url, body, cookie) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, json, text, headers: res.headers };
}

export async function shutdown() {
  server.close();
  await prisma.$disconnect();
  rmSync(dir, { recursive: true, force: true });
}

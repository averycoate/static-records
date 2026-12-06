// fake orders/subs/plays + demo login for showing the site off. ok to rerun
// DON'T run on a real store, the password is in the README
import { prisma } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';

if (process.env.NODE_ENV === 'production') {
  console.log('Not running the demo on a production site.');
  process.exit(1);
}

const DEMO_LOGIN = { email: 'demo@staticrecords.test', password: 'static-demo-2026' };

// seeded so screenshots look the same every time
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const daysAgo = (d) => new Date(Date.now() - d * 864e5 - Math.floor(rand() * 864e5));

await prisma.user.upsert({
  where: { email: DEMO_LOGIN.email },
  update: {},
  create: { email: DEMO_LOGIN.email, passwordHash: await hashPassword(DEMO_LOGIN.password) },
});

const handles = [
  'mike.h',
  'jess_92',
  'carlos.v',
  'bri.thompson',
  'dnguyen',
  'kmart44',
  'tyler.b',
  'ashleyr',
  'marcus_j',
  'em.k',
  'jkwon',
  'lauren.p',
  'dev.patel',
  'big_mike',
  'sarah.o',
  'tj2005',
  'nicole.w',
  'andre_c',
  'hannahb',
  'chris.lee',
  'rob.m',
  'katie99',
  'jose.r',
  'mattg',
  'zoe.l',
];
for (const h of handles) {
  const email = `${h}@example.com`;
  await prisma.subscriber.upsert({
    where: { email },
    update: {},
    create: { email, createdAt: daysAgo(Math.floor(rand() * 90)) },
  });
}

const products = await prisma.product.findMany({ where: { active: true, comingSoon: false } });
const names = [
  'Mike Hernandez',
  'Jessica Ford',
  'Carlos Vega',
  'Brianna Thompson',
  'David Nguyen',
  'Tyler Brooks',
  'Ashley Reed',
  'Marcus Johnson',
  'Lauren Price',
  'Dev Patel',
  'Nicole White',
  'Andre Coleman',
];
let orders = 0;
if (products.length) {
  for (let i = 0; i < 14; i++) {
    const id = `DEMO${String(i + 1).padStart(2, '0')}`;
    if (await prisma.order.findUnique({ where: { id } })) continue;
    const lines = Array.from({ length: 1 + Math.floor(rand() * 2) }, () => {
      const p = pick(products);
      const sizes = p.sizes ? p.sizes.split(',') : [''];
      return {
        productId: p.id,
        name: p.name,
        size: pick(sizes.slice(0, 5)),
        qty: 1 + Math.floor(rand() * 2),
        price: p.price,
      };
    });
    const name = pick(names);
    await prisma.order.create({
      data: {
        id,
        status: 'paid',
        name,
        email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
        items: JSON.stringify(lines),
        total: lines.reduce((s, l) => s + l.price * l.qty, 0),
        fulfilment: 'Demo order (not sent to Printful)',
        createdAt: daysAgo(Math.floor(rand() * 60)),
      },
    });
    orders++;
  }
}

for (const t of await prisma.track.findMany()) {
  if (t.plays === 0) await prisma.track.update({ where: { id: t.id }, data: { plays: 40 + Math.floor(rand() * 400) } });
}

console.log(`Demo ready: ${handles.length} subscribers, ${orders} new orders, snippet plays filled in.`);
console.log(`Admin login: ${DEMO_LOGIN.email} / ${DEMO_LOGIN.password}  (at /backstage)`);
await prisma.$disconnect();

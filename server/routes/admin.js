import { Router } from 'express';
import { prisma, productImages, toProduct, toRelease, toTrack } from '../lib/db.js';
import { requireAdmin } from '../lib/auth.js';
import { removeQuietly } from '../lib/media.js';
import { logEvent } from '../lib/securityLog.js';

const router = Router();
router.use(requireAdmin);
router.use((req, res, next) => {
  if (req.method === 'DELETE')
    res.on(
      'finish',
      () => res.statusCode < 400 && logEvent('deleted', { email: req.user.email, ip: req.ip, detail: req.path }),
    );
  next();
});

const slug = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
const COLORS = ['black', 'white', 'navy', 'blue'];
const bad = (res, msg) => res.status(400).json({ error: msg });

// '#' = no link (also keeps javascript: urls out)
const url = (v) => {
  const s = String(v ?? '').trim();
  return /^https?:\/\/\S+$/i.test(s) ? s : '#';
};

// date-only values -> noon UTC, otherwise US time zones show the day before
const dayOf = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? new Date(`${v}T12:00:00Z`) : new Date(v));

router.get('/stats', async (req, res) => {
  const [orders, subscribers, revenue, topTracks] = await Promise.all([
    prisma.order.count(),
    prisma.subscriber.count(),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: 'paid' } }),
    prisma.track.findMany({ orderBy: { plays: 'desc' }, take: 5, select: { title: true, plays: true } }),
  ]);
  res.json({ orders, subscribers, revenue: (revenue._sum.total ?? 0) / 100, topTracks });
});

function productData(b) {
  const price = Number(b.price);
  if (!b.name || !String(b.name).trim()) throw new Error('Name is required');
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be a number');
  const stock = b.stock === '' || b.stock === null || b.stock === undefined ? null : Number(b.stock);
  if (stock !== null && (!Number.isInteger(stock) || stock < 0))
    throw new Error('Stock must be a whole number or empty');
  return {
    name: String(b.name).trim(),
    type: String(b.type || 'tee'),
    price: Math.round(price * 100),
    color: COLORS.includes(b.color) ? b.color : 'black',
    sizes: (Array.isArray(b.sizes) ? b.sizes : String(b.sizes ?? '').split(','))
      .map((s) => s.trim())
      .filter(Boolean)
      .join(','),
    description: String(b.description ?? ''),
    stock,
    limited: Boolean(b.limited),
    active: b.active !== false,
    comingSoon: Boolean(b.comingSoon),
    printfulTemplateId: b.printfulTemplateId ? Number(b.printfulTemplateId) || null : null,
    printfulProductId: b.printfulProductId ? Number(b.printfulProductId) || null : null,
    printfulColor: b.printfulColor ? String(b.printfulColor).trim() : null,
  };
}

router.get('/products', async (req, res) => {
  res.json(
    (await prisma.product.findMany({ orderBy: { sortOrder: 'asc' } })).map((p) => ({
      ...toProduct(p),
      active: p.active,
    })),
  );
});
router.post('/products', async (req, res) => {
  try {
    const data = productData(req.body ?? {});
    const id = slug(req.body.id || data.name);
    if (!id) return bad(res, 'Use some letters or numbers in the name');
    if (await prisma.product.findUnique({ where: { id } })) return bad(res, 'A product with that ID already exists');
    const count = await prisma.product.count();
    res.status(201).json(toProduct(await prisma.product.create({ data: { id, ...data, sortOrder: count } })));
  } catch (err) {
    bad(res, err.message);
  }
});
router.put('/products/:id', async (req, res) => {
  try {
    res.json(
      toProduct(await prisma.product.update({ where: { id: req.params.id }, data: productData(req.body ?? {}) })),
    );
  } catch (err) {
    err.code === 'P2025' ? res.status(404).json({ error: 'Not found' }) : bad(res, err.message);
  }
});
router.delete('/products/:id', async (req, res) => {
  const p = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (p) for (const url of productImages(p)) removeQuietly(url);
  await prisma.product.deleteMany({ where: { id: req.params.id } });
  res.status(204).end();
});

const TYPES = ['Single', 'EP', 'Album'];
function releaseData(b) {
  if (!b.title || !String(b.title).trim()) throw new Error('Title is required');
  if (Number.isNaN(dayOf(b.releaseDate).getTime())) throw new Error('Pick a release date');
  return {
    title: String(b.title).trim(),
    type: TYPES.includes(b.type) ? b.type : 'Single',
    releaseDate: dayOf(b.releaseDate),
    spotify: url(b.links?.spotify ?? b.spotify),
    apple: url(b.links?.apple ?? b.apple),
    soundcloud: url(b.links?.soundcloud ?? b.soundcloud),
  };
}
const withTracks = { tracks: true };
router.get('/releases', async (req, res) => {
  res.json((await prisma.release.findMany({ include: withTracks, orderBy: { releaseDate: 'desc' } })).map(toRelease));
});
router.post('/releases', async (req, res) => {
  try {
    const data = releaseData(req.body ?? {});
    let id = slug(req.body.id || data.title);
    if (!id) return bad(res, 'Use some letters or numbers in the title');
    while (await prisma.release.findUnique({ where: { id } })) id += '-2';
    res.status(201).json(toRelease(await prisma.release.create({ data: { id, ...data }, include: withTracks })));
  } catch (err) {
    bad(res, err.message);
  }
});
router.put('/releases/:id', async (req, res) => {
  try {
    res.json(
      toRelease(
        await prisma.release.update({
          where: { id: req.params.id },
          data: releaseData(req.body ?? {}),
          include: withTracks,
        }),
      ),
    );
  } catch (err) {
    err.code === 'P2025' ? res.status(404).json({ error: 'Not found' }) : bad(res, err.message);
  }
});
router.delete('/releases/:id', async (req, res) => {
  const r = await prisma.release.findUnique({ where: { id: req.params.id } });
  if (r) removeQuietly(r.coverImage);
  await prisma.release.deleteMany({ where: { id: req.params.id } });
  res.status(204).end();
});

function trackData(b) {
  if (!b.title || !String(b.title).trim()) throw new Error('Title is required');
  const s = (v, d = '') => String(v ?? d);
  const n = Number(b.trackNumber);
  const bpm = Number(b.bpm);
  return {
    title: s(b.title).trim(),
    artist: s(b.artist, 'Static Records').trim() || 'Static Records',
    duration: s(b.duration).trim(),
    bpm: Number.isInteger(bpm) && bpm > 0 ? bpm : null,
    ...(b.snippet !== undefined ? { snippet: s(b.snippet) } : {}),
    trackNumber: Number.isInteger(n) && n > 0 ? n : 1,
    spotify: url(b.links?.spotify ?? b.spotify),
    apple: url(b.links?.apple ?? b.apple),
    soundcloud: url(b.links?.soundcloud ?? b.soundcloud),
    lyrics: s(b.lyrics),
    credits:
      s(b.credits).trim() || 'Performed by Static Records\nWritten by Static Records\nProduced by Static Records',
  };
}

async function releaseFor(body, title) {
  const wanted = body.releaseId;
  if (wanted && wanted !== 'new') {
    if (!(await prisma.release.findUnique({ where: { id: wanted } }))) throw new Error('That release no longer exists');
    return wanted;
  }
  let id = slug(title) || 'single';
  while (await prisma.release.findUnique({ where: { id } })) id += '-single';
  await prisma.release.create({ data: { id, title, type: 'Single', releaseDate: new Date() } });
  return id;
}

router.get('/tracks', async (req, res) => {
  const tracks = await prisma.track.findMany({
    include: { album: true },
    orderBy: [{ album: { releaseDate: 'desc' } }, { trackNumber: 'asc' }],
  });
  res.json(tracks.map(toTrack));
});
router.post('/tracks', async (req, res) => {
  try {
    const data = trackData(req.body ?? {});
    const id = slug(req.body.id || data.title);
    if (!id) return bad(res, 'Use some letters or numbers in the title');
    if (await prisma.track.findUnique({ where: { id } })) return bad(res, 'A track with that ID already exists');
    const releaseId = await releaseFor(req.body, data.title);
    const count = await prisma.track.count();
    res.status(201).json(
      toTrack(
        await prisma.track.create({
          data: { id, snippet: '', year: new Date().getFullYear(), ...data, releaseId, sortOrder: count },
          include: { album: true },
        }),
      ),
    );
  } catch (err) {
    bad(res, err.message);
  }
});
router.put('/tracks/:id', async (req, res) => {
  try {
    const data = trackData(req.body ?? {});
    if (!(await prisma.track.findUnique({ where: { id: req.params.id } })))
      return res.status(404).json({ error: 'Not found' });
    const releaseId = req.body?.releaseId === undefined ? undefined : await releaseFor(req.body, data.title);
    res.json(
      toTrack(
        await prisma.track.update({
          where: { id: req.params.id },
          data: { ...data, ...(releaseId ? { releaseId } : {}) },
          include: { album: true },
        }),
      ),
    );
  } catch (err) {
    bad(res, err.message);
  }
});
router.delete('/tracks/:id', async (req, res) => {
  const t = await prisma.track.findUnique({ where: { id: req.params.id } });
  if (t) {
    removeQuietly(t.coverImage);
    removeQuietly(t.original);
    if (t.snippet?.startsWith('/uploads/')) removeQuietly(t.snippet);
  }
  await prisma.track.deleteMany({ where: { id: req.params.id } });
  res.status(204).end();
});

router.get('/orders', async (req, res) => {
  const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(
    orders.map((o) => ({
      ...o,
      total: o.total / 100,
      items: JSON.parse(o.items).map((l) => ({ ...l, price: l.price / 100 })),
    })),
  );
});
router.get('/subscribers', async (req, res) => {
  res.json(await prisma.subscriber.findMany({ orderBy: { createdAt: 'desc' } }));
});
router.delete('/subscribers/:id', async (req, res) => {
  await prisma.subscriber.deleteMany({ where: { id: Number(req.params.id) || 0 } });
  res.status(204).end();
});
// CSV injection: Excel runs cells starting with = + - @
function csvCell(value) {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n]/.test(str)) str = `"${str.replace(/"/g, '""')}"`;
  return str;
}
router.get('/subscribers.csv', async (req, res) => {
  const subs = await prisma.subscriber.findMany({ orderBy: { createdAt: 'asc' } });
  res
    .type('text/csv')
    .attachment('subscribers.csv')
    .send('email,joined\n' + subs.map((s) => `${csvCell(s.email)},${s.createdAt.toISOString()}`).join('\n'));
});

router.get('/security-log', async (req, res) => {
  res.json(await prisma.securityEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }));
});

router.put('/settings/next-release', async (req, res) => {
  const { title, date } = req.body ?? {};
  if (!title) {
    await prisma.setting.deleteMany({ where: { key: 'nextRelease' } });
    return res.json(null);
  }
  if (Number.isNaN(Date.parse(date))) return bad(res, 'Pick a valid date');
  const value = JSON.stringify({ title: String(title), date: new Date(date).toISOString() });
  await prisma.setting.upsert({
    where: { key: 'nextRelease' },
    update: { value },
    create: { key: 'nextRelease', value },
  });
  res.json(JSON.parse(value));
});

export default router;

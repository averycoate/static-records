import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/db.js';
import { priceItems, decrementStock } from '../lib/pricing.js';
import { rateLimit } from '../lib/rateLimit.js';

const router = Router();
function emailOk(e) {
  return typeof e === 'string' && e.length <= 200 && /^\S+@\S+\.\S+$/.test(e);
}
export const newOrderId = () => randomBytes(4).toString('hex').toUpperCase();

export const publicOrder = (o) => ({
  id: o.id,
  status: o.status,
  name: o.name,
  total: o.total / 100,
  lines: JSON.parse(o.items).map((l) => ({ ...l, price: l.price / 100 })),
  createdAt: o.createdAt,
});

// orders without payment, for the tests only
router.post('/', rateLimit({ max: 10 }), async (req, res) => {
  if (process.env.ALLOW_DEMO_ORDERS !== '1') return res.status(404).json({ error: 'Not found' });
  const { name, email, items } = req.body ?? {};
  if (!name || String(name).length > 100 || !emailOk(email)) {
    return res.status(400).json({ error: 'Name and a valid email are required' });
  }
  let priced;
  try {
    priced = await priceItems(items);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  const order = await prisma.order.create({
    data: {
      id: newOrderId(),
      status: 'demo',
      name: String(name),
      email: email.toLowerCase(),
      items: JSON.stringify(priced.lines),
      total: priced.total,
    },
  });
  await decrementStock(priced.lines);
  res.status(201).json(publicOrder(order));
});

router.post('/lookup', rateLimit({ max: 8, message: 'Too many lookups. Try again in a minute.' }), async (req, res) => {
  const id = String(req.body?.id ?? '')
    .trim()
    .replace(/^#/, '')
    .toUpperCase();
  const email = String(req.body?.email ?? '')
    .trim()
    .toLowerCase();
  const order = id && emailOk(email) ? await prisma.order.findUnique({ where: { id } }) : null;
  if (!order || order.email !== email) {
    return res.status(404).json({ error: 'No order found with that number and email' });
  }
  res.json(publicOrder(order));
});

export default router;

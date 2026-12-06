// called by webhook AND success page, has to be safe to run twice
import { randomBytes } from 'node:crypto';
import { prisma } from './db.js';
import { stripe } from './stripe.js';
import { decrementStock } from './pricing.js';
import { printfulEnabled, sendOrder } from './printful.js';

// NB: expand: ['line_items'] only gives you the first 10
export async function lineItems(sessionId) {
  const all = [];
  for await (const li of stripe.checkout.sessions.listLineItems(sessionId, {
    limit: 100,
    expand: ['data.price.product'],
  })) {
    all.push(li);
  }
  return all;
}

export async function recordPaidSession(sessionId) {
  const s = await stripe.checkout.sessions.retrieve(sessionId);
  if (s.payment_status !== 'paid') return null;
  const existing = await prisma.order.findUnique({ where: { stripeSessionId: s.id } });
  if (existing) return existing;

  const lines = (await lineItems(s.id)).map((li) => {
    const meta = li.price?.product?.metadata ?? {};
    return {
      productId: meta.productId || null,
      name: li.description,
      size: meta.size || null,
      qty: li.quantity,
      price: li.price?.unit_amount ?? Math.round(li.amount_total / li.quantity),
    };
  });
  let id = s.id.slice(-8).toUpperCase();
  let order;
  for (let attempt = 0; !order; attempt++) {
    try {
      order = await prisma.order.create({
        data: {
          id,
          stripeSessionId: s.id,
          status: 'paid',
          name: s.customer_details?.name ?? null,
          email: s.customer_details?.email?.toLowerCase() ?? null,
          items: JSON.stringify(lines),
          total: s.amount_total ?? 0,
        },
      });
    } catch (err) {
      if (err.code !== 'P2002' || attempt > 3) throw err;
      // webhook and success page raced each other: the other one saved it
      const saved = await prisma.order.findUnique({ where: { stripeSessionId: s.id } });
      if (saved) return saved;
      id = randomBytes(4).toString('hex').toUpperCase(); // order number already taken
    }
  }
  await decrementStock(lines.filter((l) => l.productId));
  console.log(`Paid order ${id} recorded ($${(s.amount_total ?? 0) / 100})`);

  const products = await prisma.product.findMany({
    where: { id: { in: lines.map((l) => l.productId).filter(Boolean) } },
  });
  const pf = lines
    .map((l) => ({ ...l, product: products.find((p) => p.id === l.productId) }))
    .filter((l) => l.product?.printfulTemplateId && l.product.printfulProductId && l.product.printfulColor);
  if (pf.length && printfulEnabled()) {
    const ship = s.collected_information?.shipping_details ?? s.shipping_details ?? s.customer_details;
    try {
      const r = await sendOrder({ orderId: id, email: order.email, lines: pf, ship });
      order = await prisma.order.update({
        where: { id },
        data: { printfulOrderId: String(r.id), fulfilment: `Printful ${r.status}` },
      });
      console.log(`Order ${id} sent to Printful (#${r.id}, ${r.status})`);
    } catch (err) {
      order = await prisma.order.update({
        where: { id },
        data: { fulfilment: `Printful failed: ${err.message}`.slice(0, 300) },
      });
      console.error(`Order ${id}: Printful failed:`, err.message);
    }
  } else if (pf.length) {
    order = await prisma.order.update({
      where: { id },
      data: { fulfilment: 'Printful not set up (no PRINTFUL_TOKEN)' },
    });
  }
  return order;
}

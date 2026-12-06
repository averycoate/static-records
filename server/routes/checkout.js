import { Router } from 'express';
import { priceItems } from '../lib/pricing.js';
import { rateLimit } from '../lib/rateLimit.js';
import { stripe, stripeTestMode } from '../lib/stripe.js';
import { recordPaidSession, lineItems } from '../lib/orders.js';

const router = Router();

const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY || '';
const shippingCents = Math.round(Number(process.env.SHIPPING_FLAT_RATE || 0) * 100);

router.get('/config', (req, res) => {
  const enabled = Boolean(stripe) && publishableKey.startsWith('pk_');
  res.json({
    enabled,
    testMode: stripeTestMode,
    publishableKey: enabled ? publishableKey : null,
    missing: enabled ? null : !stripe ? 'STRIPE_SECRET_KEY' : 'STRIPE_PUBLISHABLE_KEY',
    shipping: shippingCents / 100,
  });
});

router.post('/', rateLimit({ max: 10 }), async (req, res) => {
  if (!stripe || !publishableKey) return res.status(503).json({ error: 'Payments are not set up yet' });
  let priced;
  try {
    priced = await priceItems(req.body?.items);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  // don't build the return URL from a Host header in production
  if (!process.env.SITE_URL && process.env.NODE_ENV === 'production')
    return res.status(500).json({ error: 'SITE_URL is not set' });
  const origin = process.env.SITE_URL || `${req.protocol}://${req.get('host')}`;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      ui_mode: 'embedded',
      line_items: priced.lines.map((l) => ({
        quantity: l.qty,
        price_data: {
          currency: 'usd',
          unit_amount: l.price,
          product_data: {
            name: l.size ? `${l.name} (${l.size})` : l.name,
            metadata: { productId: l.productId, size: l.size ?? '' },
          },
        },
      })),
      shipping_address_collection: { allowed_countries: ['US', 'CA'] },
      ...(shippingCents > 0
        ? {
            shipping_options: [
              {
                shipping_rate_data: {
                  display_name: 'Standard shipping',
                  type: 'fixed_amount',
                  fixed_amount: { amount: shippingCents, currency: 'usd' },
                },
              },
            ],
          }
        : {}),
      phone_number_collection: { enabled: false },
      allow_promotion_codes: true,
      branding_settings: {
        display_name: 'Static Records',
        background_color: '#05070d',
        button_color: '#2563eb',
        border_style: 'rectangular',
        font_family: 'montserrat',
      },
      return_url: `${origin}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    });
    res.json({ clientSecret: session.client_secret });
  } catch (err) {
    console.error('Stripe error:', err.message);
    res.status(502).json({ error: 'Could not start checkout. Please try again.' });
  }
});

router.get('/session/:id', rateLimit({ max: 30 }), async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Payments are not set up yet' });
  try {
    const s = await stripe.checkout.sessions.retrieve(req.params.id);
    const items = await lineItems(s.id);
    // also recorded here in case the webhook isn't set up; safe to repeat
    let order = null;
    if (s.payment_status === 'paid')
      order = await recordPaidSession(s.id).catch((e) => console.error('Recording order failed:', e.message));
    res.json({
      id: order?.id ?? s.id.slice(-8).toUpperCase(),
      paid: s.payment_status === 'paid',
      email: s.customer_details?.email ?? null,
      name: s.customer_details?.name ?? null,
      total: (s.amount_total ?? 0) / 100,
      lines: items.map((li) => ({
        name: li.description,
        qty: li.quantity,
        amount: li.amount_total / 100,
      })),
    });
  } catch {
    res.status(404).json({ error: 'Order not found' });
  }
});

export default router;

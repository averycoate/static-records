// local testing: stripe listen --forward-to localhost:3001/api/webhooks/stripe
import express, { Router } from 'express';
import { recordPaidSession } from '../lib/orders.js';
import { stripe } from '../lib/stripe.js';

const router = Router();
const secret = process.env.STRIPE_WEBHOOK_SECRET;

router.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !secret) return res.status(503).send('Webhook not configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), secret);
  } catch (err) {
    console.warn('Rejected webhook:', err.message);
    return res.status(400).send('Bad signature');
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    await recordPaidSession(event.data.object.id);
  }
  res.json({ received: true });
});

export default router;

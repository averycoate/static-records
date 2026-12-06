// fetch client so it goes through HTTPS_PROXY
import Stripe from 'stripe';

const key = process.env.STRIPE_SECRET_KEY;
export const stripe = key ? new Stripe(key, { httpClient: Stripe.createFetchHttpClient() }) : null;
export const stripeTestMode = Boolean(key?.startsWith('sk_test_'));

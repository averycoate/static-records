import { app } from './app.js';
import { fileURLToPath } from 'node:url';
import { envFile } from './lib/env.js';

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  const key = process.env.STRIPE_SECRET_KEY || '';
  const pk = process.env.STRIPE_PUBLISHABLE_KEY || '';
  if (key.startsWith('sk_') && !pk.startsWith('pk_'))
    console.log(
      'Stripe: almost. Add STRIPE_PUBLISHABLE_KEY=pk_test_... to the .env file too (it draws the card form).',
    );
  else if (key.startsWith('sk_test_')) console.log('Stripe: ON (test mode). Checkout takes cards at /checkout.');
  else if (key.startsWith('sk_live_')) console.log('Stripe: ON (LIVE mode, real payments).');
  else if (key) console.log('Stripe: OFF. STRIPE_SECRET_KEY should start with sk_test_ (check for typos).');
  else
    console.log(
      `Stripe: OFF (demo checkout). No STRIPE_SECRET_KEY found${envFile ? ` in ${fileURLToPath(envFile)}` : '; create server/.env (see server/.env.example)'}.`,
    );
});

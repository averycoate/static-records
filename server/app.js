import './lib/env.js'; // has to run before anything reads process.env
import express from 'express';
import 'express-async-errors';
import compression from 'compression';
import { securityHeaders, sameOriginOnly } from './lib/security.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tracksRouter from './routes/tracks.js';
import productsRouter from './routes/products.js';
import ordersRouter from './routes/orders.js';
import subscribersRouter from './routes/subscribers.js';
import checkoutRouter from './routes/checkout.js';
import stripeWebhookRouter from './routes/stripeWebhook.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import settingsRouter from './routes/settings.js';
import uploadsRouter from './routes/uploads.js';
import releasesRouter from './routes/releases.js';
import { UPLOADS } from './lib/media.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(compression());

// before express.json(): the signature check needs the raw body
app.use('/api/webhooks/stripe', stripeWebhookRouter);

app.set('trust proxy', 1);
app.use('/api', sameOriginOnly);
app.use(express.json({ limit: '100kb' }));

app.use('/audio', express.static(path.join(__dirname, 'public/audio')));
app.use('/starter', express.static(path.join(__dirname, 'public/starter'), { maxAge: '7d' }));
app.use('/uploads/originals', (req, res) => res.status(404).end());
app.use('/uploads', express.static(UPLOADS, { maxAge: '30d', immutable: true }));

app.use('/api/tracks', tracksRouter);
app.use('/api/releases', releasesRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/subscribe', subscribersRouter);
app.use('/api/checkout', checkoutRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', uploadsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/settings', settingsRouter);

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

const clientDist = path.join(__dirname, '../client/dist');
app.use('/.well-known', express.static(path.join(clientDist, '.well-known'))); // static() skips dotfiles
app.use(express.static(clientDist));
app.get(/^(?!\/(api|audio|uploads|starter)\/).*/, (req, res, next) =>
  res.sendFile(path.join(clientDist, 'index.html'), (err) => err && next()),
);

// express needs all four args to treat this as an error handler
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

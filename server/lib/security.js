import helmet from 'helmet';

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", 'https://js.stripe.com', 'https://challenges.cloudflare.com'],
      'frame-src': [
        'https://challenges.cloudflare.com',
        'https://js.stripe.com',
        'https://checkout.stripe.com',
        'https://hooks.stripe.com',
        'https://www.youtube-nocookie.com',
      ],
      'connect-src': ["'self'", 'https://api.stripe.com', 'https://checkout.stripe.com', 'https://m.stripe.network'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.stripe.com'],
      'style-src': ["'self'", "'unsafe-inline'"], // inline style attrs (progress bars)
      'font-src': ["'self'", 'data:'],
      'media-src': ["'self'", 'blob:'],
      'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false, // breaks the Stripe/YouTube iframes
});

// csrf backup: block writes from other origins
export function sameOriginOnly(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next(); // curl, tests
  let host;
  try {
    host = new URL(origin).host;
  } catch {
    return res.status(403).json({ error: 'Bad origin' });
  }
  const allowed = new Set([req.get('host'), req.get('x-forwarded-host')].filter(Boolean));
  if (process.env.SITE_URL) allowed.add(new URL(process.env.SITE_URL).host);
  if (!allowed.has(host)) return res.status(403).json({ error: 'Cross-site request blocked' });
  next();
}

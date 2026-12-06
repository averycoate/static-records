**Confidential.** Shared for hiring evaluation. It may be passed along to others involved in the hiring process, but please don't copy, reuse or publish the code.

# Static Records

Site for a small music label. Song previews, release pages, a merch store with Stripe checkout and Printful
fulfillment, a newsletter, and an admin dashboard. React + Vite on the front, Express + Prisma + SQLite on the
back. Runs locally, and payments stay in Stripe test mode.

![Home page](docs/screenshots/home.jpg)

| Store | About | Admin |
|---|---|---|
| ![Store](docs/screenshots/store.jpg) | ![About page](docs/screenshots/about.jpg) | ![Orders in the admin](docs/screenshots/orders.jpg) |

## What's in it

- upload a wav/flac/mp3, ffmpeg cuts a 30 sec clip. full song is never served
- player keeps going when you change pages
- schedule releases, they stay hidden till the date
- store: sizes, stock, coming soon items, photo galleries, cart survives a refresh
- prices get worked out on the server so messing with the cart in devtools does nothing
- paid orders go to Printful as drafts
- admin for releases, songs, products, orders, subscribers (csv export), play counts
- security stuff: bcrypt, httpOnly cookies, 2FA (TOTP), lockouts, idle logout, activity log, upload checks
  (real file type + GPS stripped from photos), CSP, rate limits, signed Stripe webhook, Turnstile

Tests: node test runner for the API, Playwright for the browser, both run in GitHub Actions.

## Running it

Node 18+.

```bash
npm run install:all
npm run demo --prefix server
npm run dev
```

Then go to http://localhost:5173. The demo command adds sample orders, subscribers and a login:

**Admin:** http://localhost:5173/backstage, `demo@staticrecords.test` / `static-demo-2026`

Checkout needs Stripe test keys in `server/.env` (see `server/.env.example`). Test cards:

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Works |
| `4000 0000 0000 9995` | Declined |
| `4000 0025 0000 3155` | 3D Secure popup |

Any future date, any CVC, any zip.

## Shipping your own catalog

Stuff added in the admin lives in your local database and `server/uploads/`, which aren't in git. To put
it in the repo:

```bash
npm run export-catalog
```

That writes releases, songs, products and settings to `server/prisma/catalog.json` and copies the previews
and images to `server/public/starter/`. Commit those and anyone who clones gets the same site. Full songs,
logins, orders and subscribers are never exported.

## Tests

```bash
npm test
npm run e2e
npm run lint
```

Run the demo command before `npm run e2e`.

© 2026 Static Records. All rights reserved.

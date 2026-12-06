// npm test, uses a temp db
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { call, prisma, shutdown } from './helpers.js';

after(shutdown);

// catalogue
test('product list: dollars + size arrays', async () => {
  const { status, json } = await call('GET', '/products');
  assert.equal(status, 200);
  const tee = json.find((p) => p.id === 'logo-tee-black');
  assert.equal(tee.price, 30);
  assert.deepEqual(tee.sizes, ['S', 'M', 'L', 'XL', '2XL']);
});

test('hidden products stay hidden', async () => {
  await prisma.product.update({ where: { id: 'radio-poster' }, data: { active: false } });
  const { json } = await call('GET', '/products');
  assert.ok(!json.some((p) => p.id === 'radio-poster'));
  assert.equal((await call('GET', '/products/radio-poster')).status, 404);
  await prisma.product.update({ where: { id: 'radio-poster' }, data: { active: true } });
});

test('counts snippet plays', async () => {
  assert.equal((await call('POST', '/tracks/project-4/play')).status, 204);
  assert.equal((await call('GET', '/tracks/project-4')).json.plays, 1);
  assert.equal((await call('POST', '/tracks/nope/play')).status, 404);
});

// orders
test('order prices come from the server, not the browser', async () => {
  const { status, json } = await call('POST', '/orders', {
    name: 'Fan',
    email: 'fan@test.local',
    items: [{ productId: 'logo-tee-black', size: 'M', qty: 2, price: 0.01 }], // tampered price is ignored
  });
  assert.equal(status, 201);
  assert.equal(json.total, 60);
});

test('rejects bad orders', async () => {
  const bad = [
    [{ productId: 'logo-tee-black', size: 'XXXL', qty: 1 }, /Invalid size/],
    [{ productId: 'logo-tee-black', size: 'M', qty: 11 }, /Quantity/],
    [{ productId: 'not-a-thing', qty: 1 }, /Unknown product/],
  ];
  for (const [item, msg] of bad) {
    const { status, json } = await call('POST', '/orders', { name: 'Fan', email: 'fan@test.local', items: [item] });
    assert.equal(status, 400);
    assert.match(json.error, msg);
  }
  assert.equal((await call('POST', '/orders', { name: 'Fan', email: 'not-an-email', items: [] })).status, 400);
});

test('limited stock is enforced across cart lines and goes down after an order', async () => {
  await prisma.product.update({ where: { id: 'vinyl-lp-blue' }, data: { stock: 5 } });
  const tooMany = await call('POST', '/orders', {
    name: 'Fan',
    email: 'fan@test.local',
    items: [
      { productId: 'vinyl-lp-blue', qty: 3 },
      { productId: 'vinyl-lp-blue', qty: 3 },
    ],
  });
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.json.error, /Only 5/);

  assert.equal(
    (
      await call('POST', '/orders', {
        name: 'Fan',
        email: 'fan@test.local',
        items: [{ productId: 'vinyl-lp-blue', qty: 5 }],
      })
    ).status,
    201,
  );
  const after = (await call('GET', '/products/vinyl-lp-blue')).json;
  assert.equal(after.stock, 0);
  assert.equal(after.soldOut, true);
});

test('order lookup needs the matching email', async () => {
  const order = (
    await call('POST', '/orders', {
      name: 'Fan',
      email: 'Look@Test.local',
      items: [{ productId: 'cd', qty: 1 }],
    })
  ).json;
  const ok = await call('POST', '/orders/lookup', { id: order.id.toLowerCase(), email: 'look@test.local' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.total, 12);
  assert.equal((await call('POST', '/orders/lookup', { id: order.id, email: 'someone@else.com' })).status, 404);
});

// mailing list
test('subscribe: dedupes, rejects junk, drops bots', async () => {
  assert.equal((await call('POST', '/subscribe', { email: 'Sub@Test.local' })).status, 201);
  assert.equal((await call('POST', '/subscribe', { email: 'sub@test.local' })).status, 201); // duplicate is fine
  assert.equal((await call('POST', '/subscribe', { email: 'nope' })).status, 400);
  assert.equal((await call('POST', '/subscribe', { email: 'bot@spam.com', website: 'http://spam' })).status, 201);
  const emails = (await prisma.subscriber.findMany()).map((s) => s.email);
  assert.deepEqual(emails, ['sub@test.local']);
});

// admin
test('admin routes need a login', async () => {
  assert.equal((await call('GET', '/admin/stats')).status, 401);
  assert.equal((await call('POST', '/admin/products', { name: 'x', price: 1 })).status, 401);
});

test('wrong password is rejected; right one sets an httpOnly session cookie', async () => {
  assert.equal((await call('POST', '/auth/login', { email: 'admin@test.local', password: 'nope' })).status, 401);
  const res = await call('POST', '/auth/login', { email: 'ADMIN@test.local', password: 'correct horse battery' });
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /sr_session=[a-f0-9]{64}/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
});

test('admin product CRUD + logout', async () => {
  const login = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const created = await call(
    'POST',
    '/admin/products',
    { name: 'Test Hat', type: 'beanie', price: '22.50', stock: '4' },
    cookie,
  );
  assert.equal(created.status, 201);
  assert.equal(created.json.id, 'test-hat');
  assert.equal(created.json.price, 22.5);

  assert.equal((await call('POST', '/admin/products', { name: '', price: 'x' }, cookie)).status, 400);
  assert.equal((await call('POST', '/admin/products', { name: 'Test Hat', price: 1 }, cookie)).status, 400); // duplicate id

  const edited = await call(
    'PUT',
    '/admin/products/test-hat',
    { name: 'Test Hat', type: 'beanie', price: 19, stock: '', active: false },
    cookie,
  );
  assert.equal(edited.json.stock, null);
  assert.equal((await call('GET', '/products/test-hat')).status, 404); // hidden

  assert.equal((await call('DELETE', '/admin/products/test-hat', undefined, cookie)).status, 204);
  assert.equal(
    (await call('GET', '/admin/products', undefined, cookie)).json.some((p) => p.id === 'test-hat'),
    false,
  );

  const stats = (await call('GET', '/admin/stats', undefined, cookie)).json;
  assert.ok(stats.orders >= 3);
  assert.equal(stats.subscribers, 1);

  const csv = await call('GET', '/admin/subscribers.csv', undefined, cookie);
  assert.match(csv.text, /^email,joined\nsub@test\.local,/);

  assert.equal((await call('POST', '/auth/logout', undefined, cookie)).status, 204);
  assert.equal((await call('GET', '/admin/stats', undefined, cookie)).status, 401);
});

// payments
test('no Stripe keys = checkout off', async () => {
  const config = (await call('GET', '/checkout/config')).json;
  assert.equal(config.enabled, false);
  assert.equal(config.publishableKey, null);
  assert.equal((await call('POST', '/checkout', { items: [{ productId: 'cd', qty: 1 }] })).status, 503);
  assert.equal((await call('POST', '/webhooks/stripe', { type: 'checkout.session.completed' })).status, 503);
});

test('products can be linked to a Printful template', async () => {
  const login = await call('POST', '/auth/login', { email: 'admin@test.local', password: 'correct horse battery' });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const p = await call(
    'POST',
    '/admin/products',
    {
      name: 'PF Tee',
      type: 'tee',
      price: 30,
      sizes: 'S,M',
      printfulTemplateId: '12345678',
      printfulProductId: 438,
      printfulColor: 'Black',
    },
    cookie,
  );
  assert.equal(p.status, 201);
  assert.equal(p.json.printfulTemplateId, 12345678);
  assert.equal(p.json.printfulColor, 'Black');
});

test('coming-soon products show without a price and cannot be bought', async () => {
  await prisma.product.update({ where: { id: 'cd' }, data: { comingSoon: true } });
  const p = (await call('GET', '/products/cd')).json;
  assert.equal(p.comingSoon, true);
  assert.equal(p.price, null);
  const order = await call('POST', '/orders', {
    name: 'Fan',
    email: 'fan@test.local',
    items: [{ productId: 'cd', qty: 1 }],
  });
  assert.equal(order.status, 400);
  assert.match(order.json.error, /coming soon/);
  await prisma.product.update({ where: { id: 'cd' }, data: { comingSoon: false } });
});

// abuse
test('login is rate limited', async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await call('POST', '/auth/login', { email: 'x@y.z', password: 'guess' + i });
  assert.equal(last.status, 429);
  assert.ok(last.headers.get('retry-after'));
});

// drafts unless PRINTFUL_AUTO_CONFIRM=1. store id optional
const API = 'https://api.printful.com';
const token = () => process.env.PRINTFUL_TOKEN || '';
export const printfulEnabled = () => Boolean(token());
const autoConfirm = () => process.env.PRINTFUL_AUTO_CONFIRM === '1';

let storeId = process.env.PRINTFUL_STORE_ID || null;
const catalogCache = new Map();

async function api(path, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' };
  if (storeId && !path.startsWith('/stores')) headers['X-PF-Store-Id'] = String(storeId);
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.result || `HTTP ${res.status}`;
    throw new Error(`Printful: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
  }
  return data.result;
}

async function ensureStore() {
  if (storeId) return storeId;
  const stores = await api('/stores');
  if (!stores?.length) throw new Error('Printful: no store found on this account');
  storeId = stores[0].id;
  return storeId;
}

export async function variantFor(catalogProductId, color, size) {
  if (!catalogCache.has(catalogProductId)) {
    const r = await api(`/products/${catalogProductId}`);
    catalogCache.set(catalogProductId, r.variants);
  }
  const v = catalogCache
    .get(catalogProductId)
    .find((x) => x.color.toLowerCase() === String(color).toLowerCase() && (!size || x.size === size));
  if (!v)
    throw new Error(`Printful: no ${color}${size ? ` ${size}` : ''} variant for catalog product ${catalogProductId}`);
  return v.id;
}

// ship = Stripe's shipping_details
// TODO: listen to Printful's package_shipped webhook and email tracking ourselves
export async function sendOrder({ orderId, email, lines, ship }) {
  await ensureStore();
  const a = ship?.address ?? {};
  const items = [];
  for (const l of lines) {
    items.push({
      variant_id: await variantFor(l.product.printfulProductId, l.product.printfulColor, l.size),
      product_template_id: l.product.printfulTemplateId,
      quantity: l.qty,
      retail_price: (l.price / 100).toFixed(2),
      name: l.product.name,
    });
  }
  const order = await api(`/orders?confirm=${autoConfirm() ? 'true' : 'false'}`, {
    method: 'POST',
    body: {
      external_id: orderId,
      recipient: {
        name: ship?.name,
        email,
        address1: a.line1,
        address2: a.line2 || undefined,
        city: a.city,
        state_code: a.state || undefined,
        country_code: a.country,
        zip: a.postal_code,
      },
      items,
    },
  });
  return { id: order.id, status: order.status };
}

async function request(path, options) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { data, status: res.status });
  return data;
}

export const api = {
  tracks: () => request('/tracks'),
  products: () => request('/products'),
  product: (id) => request(`/products/${encodeURIComponent(id)}`),
  placeOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  checkoutConfig: () => request('/checkout/config'),
  startCheckout: (items) => request('/checkout', { method: 'POST', body: JSON.stringify({ items }) }),
  checkoutSession: (id) => request(`/checkout/session/${encodeURIComponent(id)}`),
  releases: () => request('/releases'),
  release: (id) => request(`/releases/${encodeURIComponent(id)}`),
  latestRelease: () => request('/releases/latest'),
  playTrack: (id) => request(`/tracks/${encodeURIComponent(id)}/play`, { method: 'POST' }).catch(() => {}),
  track: (id) => request(`/tracks/${encodeURIComponent(id)}`),
  lookupOrder: (id, email) => request('/orders/lookup', { method: 'POST', body: JSON.stringify({ id, email }) }),
  nextRelease: () => request('/settings/next-release'),
  me: () => request('/auth/me'),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  twoStep: {
    setup: () => request('/auth/two-step/setup', { method: 'POST' }),
    enable: (code) => request('/auth/two-step/enable', { method: 'POST', body: JSON.stringify({ code }) }),
    disable: (password, code) =>
      request('/auth/two-step/disable', { method: 'POST', body: JSON.stringify({ password, code }) }),
  },
  publicConfig: () => request('/settings/public'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  profileImage: () => request('/settings/profile-image'),
  admin: {
    upload: async (path, file, fields = {}) => {
      const body = new FormData();
      body.append('file', file);
      for (const [k, v] of Object.entries(fields)) body.append(k, v);
      const res = await fetch(`/api/admin/${path}`, { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
      return data;
    },
    // 4 at a time so a big batch doesn't time out
    uploadPhotos: async (productId, files, onProgress) => {
      let last = null;
      const skipped = [];
      for (let i = 0; i < files.length; i += 4) {
        const body = new FormData();
        files.slice(i, i + 4).forEach((f) => body.append('files', f));
        const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/images`, {
          method: 'POST',
          body,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
        last = data;
        skipped.push(...(data.skipped ?? []));
        onProgress?.(Math.min(i + 4, files.length), files.length);
      }
      return { ...last, skipped };
    },
    setPhotos: (productId, images) =>
      request(`/admin/products/${encodeURIComponent(productId)}/images`, {
        method: 'PUT',
        body: JSON.stringify({ images }),
      }),
    recut: (id, start) =>
      request(`/admin/tracks/${encodeURIComponent(id)}/recut`, { method: 'POST', body: JSON.stringify({ start }) }),
    removeFile: (path) => request(`/admin/${path}`, { method: 'DELETE' }),
    stats: () => request('/admin/stats'),
    list: (kind) => request(`/admin/${kind}`),
    create: (kind, body) => request(`/admin/${kind}`, { method: 'POST', body: JSON.stringify(body) }),
    update: (kind, id, body) =>
      request(`/admin/${kind}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (kind, id) => request(`/admin/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    setNextRelease: (body) => request('/admin/settings/next-release', { method: 'PUT', body: JSON.stringify(body) }),
  },
  // website = honeypot field
  subscribe: (email, website = '', turnstile = null) =>
    request('/subscribe', { method: 'POST', body: JSON.stringify({ email, website, turnstile }) }),
};

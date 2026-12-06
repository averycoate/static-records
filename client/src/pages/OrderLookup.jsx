import { useState } from 'react';
import { api } from '../api.js';

export default function OrderLookup() {
  const [form, setForm] = useState({ id: '', email: '' });
  const [state, setState] = useState({ loading: false, error: null, order: null });

  const submit = async (e) => {
    e.preventDefault();
    setState({ loading: true, error: null, order: null });
    try {
      setState({ loading: false, error: null, order: await api.lookupOrder(form.id, form.email) });
    } catch (err) {
      setState({ loading: false, error: err.message, order: null });
    }
  };
  const o = state.order;

  return (
    <section className="page">
      <h1 className="page-title">Find your order</h1>
      <p className="page-sub">Order number and the email you used.</p>
      <form className="panel lookup" onSubmit={submit}>
        <input
          required
          placeholder="Order number (e.g. 3F2A9C1D)"
          value={form.id}
          onChange={(e) => setForm({ ...form, id: e.target.value })}
        />
        <input
          required
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <button className="btn" disabled={state.loading}>
          {state.loading ? 'Looking...' : 'Find order'}
        </button>
        {state.error && <p className="error">{state.error}</p>}
      </form>
      {o && (
        <div className="panel order-summary">
          <div className="order-summary__row">
            <strong>Order #{o.id}</strong>
            <span className="muted">{new Date(o.createdAt).toLocaleDateString()}</span>
          </div>
          <div className="order-summary__row">
            <span>Status</span>
            <span>{o.status === 'paid' ? 'Paid, being prepared' : 'Demo order (not charged)'}</span>
          </div>
          {o.lines.map((l, i) => (
            <div key={i} className="order-summary__row">
              <span>
                {l.qty} × {l.name}
                {l.size ? ` (${l.size})` : ''}
              </span>
              <span>${(l.price * l.qty).toFixed(2)}</span>
            </div>
          ))}
          <div className="order-summary__row order-summary__total">
            <span>Total</span>
            <span className="price">${o.total.toFixed(2)}</span>
          </div>
        </div>
      )}
    </section>
  );
}

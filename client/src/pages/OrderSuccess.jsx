import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

export default function OrderSuccess() {
  const [params] = useSearchParams();
  const id = params.get('session_id');
  const { clear } = useCart();
  const { data, loading, error } = useFetch(
    () => (id ? api.checkoutSession(id) : Promise.reject(new Error('Missing order'))),
    [id],
  );

  useEffect(() => {
    if (data?.paid) clear();
  }, [data?.paid]); // eslint-disable-line react-hooks/exhaustive-deps -- clear changes with the cart, would loop

  return (
    <section className="page confirm">
      {loading && <p className="muted">Checking your order...</p>}
      {error && (
        <>
          <h1 className="page-title">Hmm.</h1>
          <p>Can't find that order. If you got charged, send us your receipt.</p>
          <Link to="/store" className="btn">
            Back to store
          </Link>
        </>
      )}
      {data && (
        <>
          <h1 className="page-title">{data.paid ? 'Order confirmed' : 'Payment pending'}</h1>
          <p className="page-sub">Order #{data.id}</p>
          <div className="panel order-summary">
            {data.lines.map((l, i) => (
              <div key={i} className="order-summary__row">
                <span>
                  {l.qty} × {l.name}
                </span>
                <span>${l.amount.toFixed(2)}</span>
              </div>
            ))}
            <div className="order-summary__row order-summary__total">
              <span>Total</span>
              <span className="price">${data.total.toFixed(2)}</span>
            </div>
          </div>
          <p>
            {data.paid
              ? `Thanks${data.name ? `, ${data.name.split(' ')[0]}` : ''}. A receipt is on its way${data.email ? ` to ${data.email}` : ''}.`
              : "We'll email you when the payment clears."}
          </p>
          <Link to="/store" className="btn">
            Back to store
          </Link>
        </>
      )}
    </section>
  );
}

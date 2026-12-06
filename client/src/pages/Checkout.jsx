import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js';
import ProductArt from '../components/ProductArt.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

const money = (n) => `$${n.toFixed(2)}`;

export default function Checkout() {
  const { items, total } = useCart();
  const config = useFetch(api.checkoutConfig);
  const [error, setError] = useState(null);
  const stripePromise = useMemo(
    () =>
      config.data?.publishableKey
        ? loadStripe(config.data.publishableKey).catch(() => {
            setError("Couldn't load the payment form. Ad blocker maybe? Try refreshing.");
            return null;
          })
        : null,
    [config.data?.publishableKey],
  );
  const fetchClientSecret = useCallback(
    () =>
      api
        .startCheckout(items.map(({ productId, size, qty }) => ({ productId, size, qty })))
        .then((r) => r.clientSecret)
        .catch((err) => {
          setError(err.message);
          throw err;
        }),
    [], // eslint-disable-line react-hooks/exhaustive-deps -- Stripe only asks once
  );
  useEffect(() => {
    document.title = 'Checkout · Static Records';
  }, []);

  if (items.length === 0) {
    return (
      <section className="page">
        <h1 className="page-title">Checkout</h1>
        <p className="muted">Your cart is empty.</p>
        <Link to="/store" className="btn">
          Visit the store
        </Link>
      </section>
    );
  }

  const shipping = config.data?.shipping ?? 0;
  return (
    <section className="page checkout-page">
      <h1 className="page-title">Checkout</h1>
      <div className="checkout-grid">
        <div className="checkout-form">
          {config.loading && <p className="muted">Loading checkout...</p>}
          {config.data && !config.data.enabled && (
            <div className="notice">
              <strong>Payments aren't switched on yet.</strong>
              <p className="muted">
                The store owner still needs to add the Stripe keys ({config.data.missing} is missing).
              </p>
            </div>
          )}
          {error && (
            <p className="error">
              {error} <Link to="/cart">Back to cart</Link>
            </p>
          )}
          {stripePromise && !error && (
            <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
              <EmbeddedCheckout className="stripe-embed" />
            </EmbeddedCheckoutProvider>
          )}
        </div>
        <aside className="checkout-summary">
          <h2 className="checkout-summary__title">Order summary</h2>
          <ul>
            {items.map((i) => (
              <li key={`${i.productId}:${i.size}`}>
                <span className="checkout-summary__art">
                  <ProductArt product={i} />
                  <b>{i.qty}</b>
                </span>
                <span>
                  {i.name}
                  {i.size && <span className="muted"> · {i.size}</span>}
                </span>
                <span>{money(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="checkout-summary__row">
            <span className="muted">Subtotal</span>
            <span>{money(total)}</span>
          </div>
          <div className="checkout-summary__row">
            <span className="muted">Shipping</span>
            <span>{shipping ? money(shipping) : 'Free'}</span>
          </div>
          <div className="checkout-summary__row checkout-summary__total">
            <span>Total</span>
            <span>{money(total + shipping)}</span>
          </div>
          <p className="muted checkout-summary__note">
            Discount codes and taxes are applied in the payment form. <Link to="/cart">Edit cart</Link>
          </p>
        </aside>
      </div>
    </section>
  );
}

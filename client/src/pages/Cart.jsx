import { Link } from 'react-router-dom';
import ProductArt from '../components/ProductArt.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Cart() {
  const { items, total, setQty } = useCart();
  if (items.length === 0) {
    return (
      <section className="page">
        <h1 className="page-title">Cart</h1>
        <p className="muted">Your cart is empty.</p>
        <Link to="/store" className="btn">
          Visit the store
        </Link>
      </section>
    );
  }

  return (
    <section className="page cart">
      <h1 className="page-title">Cart</h1>
      <ul className="cart__items">
        {items.map((i) => (
          <li key={`${i.productId}:${i.size}`} className="cart__item">
            <Link to={`/store/${i.productId}`} className="cart__art" aria-label={i.name}>
              <ProductArt product={i} />
            </Link>
            <div>
              <strong>{i.name}</strong>
              {i.size && <span className="muted"> · {i.size}</span>}
              <div className="price">
                ${(i.price * i.qty).toFixed(2).replace(/\.00$/, '')}
                {i.qty > 1 && <span className="muted"> (${i.price} each)</span>}
              </div>
            </div>
            <div className="cart__controls">
              <div className="qty">
                <button onClick={() => setQty(i.productId, i.size, i.qty - 1)} aria-label={`One less ${i.name}`}>
                  −
                </button>
                <span>{i.qty}</span>
                <button
                  onClick={() => setQty(i.productId, i.size, Math.min(10, i.qty + 1))}
                  aria-label={`One more ${i.name}`}
                >
                  +
                </button>
              </div>
              <button className="cart__remove" onClick={() => setQty(i.productId, i.size, 0)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="checkout">
        <div className="checkout__total">
          Total <span className="price price--big">${total.toFixed(2).replace(/\.00$/, '')}</span>
        </div>
        <Link to="/checkout" className="btn">
          Checkout
        </Link>
        <p className="checkout__note">Card, Apple Pay or Google Pay. Secure payment by Stripe.</p>
      </div>
    </section>
  );
}

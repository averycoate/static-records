import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Gallery from '../components/Gallery.jsx';
import StockBadge from '../components/StockBadge.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

export default function Product() {
  const { id } = useParams();
  const { data: product, loading, error } = useFetch(() => api.product(id), [id]);
  const { add } = useCart();
  const [size, setSize] = useState(null);
  const [added, setAdded] = useState(false);
  useEffect(() => setSize(null), [id]);

  useEffect(() => {
    if (product?.name) document.title = `${product?.name} · Static Records`;
  }, [product?.name]);

  if (loading)
    return (
      <section className="page">
        <p className="muted">Loading...</p>
      </section>
    );
  if (error)
    return (
      <section className="page">
        <p className="error">{error.message}</p>
        <Link to="/store">← Back to store</Link>
      </section>
    );

  const needsSize = product.sizes.length > 0;

  const handleAdd = () => {
    add(product, needsSize ? size : null);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <section className="page product">
      <div className={`product__media ${product.comingSoon ? 'is-soon' : ''}`}>
        <Gallery key={product.id} product={product} />
      </div>
      <div className="product__info">
        <Link to="/store" className="muted">
          ← Store
        </Link>
        <h1 className="page-title">{product.name}</h1>
        <p className="price price--big">
          {product.comingSoon ? (
            <span className="soon-label">Coming soon</span>
          ) : (
            <>
              ${product.price} <StockBadge product={product} />
            </>
          )}
        </p>
        <p>{product.description}</p>
        {!product.comingSoon && needsSize && (
          <div className="sizes" role="radiogroup" aria-label="Size">
            {product.sizes.map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={size === s}
                className={`size ${size === s ? 'size--on' : ''}`}
                onClick={() => setSize(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {!product.comingSoon && (
          <button className="btn" disabled={product.soldOut || (needsSize && !size)} onClick={handleAdd}>
            {product.soldOut ? 'Sold out' : added ? 'Added ✓' : needsSize && !size ? 'Pick a size' : 'Add to cart'}
          </button>
        )}
      </div>
    </section>
  );
}

import ProductCard from '../components/ProductCard.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

export default function Store() {
  const { data, loading, error } = useFetch(api.products);
  return (
    <section className="page">
      <h1 className="page-title">Store</h1>
      {loading && <p className="muted">Loading...</p>}
      {error && <p className="error">{error.message}</p>}
      {data && (
        <div className="grid">
          {data.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}

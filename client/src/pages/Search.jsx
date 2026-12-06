import { useSearchParams } from 'react-router-dom';
import TrackList from '../components/TrackList.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').toLowerCase();
  const tracks = useFetch(api.tracks);
  const products = useFetch(api.products);

  const matches = (s) => s.toLowerCase().includes(q);
  const t = (tracks.data ?? []).filter((x) => matches(x.title));
  const p = (products.data ?? []).filter((x) => matches(x.name) || matches(x.description));
  const loading = tracks.loading || products.loading;

  return (
    <section className="page">
      <h1 className="page-title">Search</h1>
      <p className="page-sub">{q ? `Results for "${params.get('q')}"` : 'Everything on the site'}</p>
      {!loading && t.length === 0 && p.length === 0 && <p className="muted">No results.</p>}
      {t.length > 0 && (
        <>
          <h2 className="section-label">Music</h2>
          <TrackList tracks={t} />
        </>
      )}
      {p.length > 0 && (
        <>
          <h2 className="section-label">Store</h2>
          <div className="grid">
            {p.map((x) => (
              <ProductCard key={x.id} product={x} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

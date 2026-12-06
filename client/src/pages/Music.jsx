import ReleaseGrid from '../components/ReleaseGrid.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

export default function Music() {
  const { data, loading, error } = useFetch(api.releases);
  return (
    <section className="page">
      <h1 className="page-title">Music</h1>
      {loading && <p className="muted">Loading...</p>}
      {error && <p className="error">{error.message}</p>}
      {data &&
        (data.length ? (
          <ReleaseGrid releases={data} className="disco disco--wide" />
        ) : (
          <p className="muted">No releases yet.</p>
        ))}
    </section>
  );
}

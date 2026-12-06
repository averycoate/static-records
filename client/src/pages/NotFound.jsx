import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="page">
      <h1 className="page-title">404</h1>
      <p className="muted">Nothing here.</p>
      <Link to="/" className="btn">
        Home
      </Link>
    </section>
  );
}

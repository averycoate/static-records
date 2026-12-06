import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { CartIcon, SearchIcon } from './Icons.jsx';

export default function Navbar() {
  const { count } = useCart();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/search?q=${encodeURIComponent(q.trim())}`);
    setSearching(false);
    setQ('');
  };

  return (
    <header className="nav">
      <Link to="/" className="nav__brand">
        Static Records
      </Link>
      <span className="nav__divider" />
      <nav className="nav__links">
        <NavLink to="/music">Music</NavLink>
        <NavLink to="/store">Store</NavLink>
        <NavLink to="/tour">Tour</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
      <div className="nav__actions">
        {searching ? (
          <form onSubmit={submit} className="nav__search">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onBlur={() => !q && setSearching(false)}
              onKeyDown={(e) => e.key === 'Escape' && (setQ(''), setSearching(false))}
              placeholder="Search..."
              aria-label="Search"
            />
          </form>
        ) : (
          <button className="icon-btn" onClick={() => setSearching(true)} aria-label="Search">
            <SearchIcon width={28} height={28} />
          </button>
        )}
        <Link to="/cart" className="icon-btn" aria-label={`Cart, ${count} items`}>
          <CartIcon width={30} height={30} />
          {count > 0 && <span className="badge">{count}</span>}
        </Link>
      </div>
    </header>
  );
}

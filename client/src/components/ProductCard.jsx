import { Link } from 'react-router-dom';
import ProductArt from './ProductArt.jsx';
import StockBadge from './StockBadge.jsx';

export default function ProductCard({ product }) {
  if (product.comingSoon) {
    return (
      <div className="panel card card--soon" aria-label={`${product.name}, coming soon`}>
        <span className="card__art">
          <ProductArt product={product} />
          <span className="badge-stock badge-stock--soon">Coming soon</span>
        </span>
        <div className="card__body">
          <span>{product.name}</span>
        </div>
      </div>
    );
  }
  return (
    <Link to={`/store/${product.id}`} className={`panel card ${product.soldOut ? 'card--out' : ''}`}>
      <span className="card__art">
        <ProductArt product={product} />
        <StockBadge product={product} />
      </span>
      <div className="card__body">
        <span>{product.name}</span>
        <span className="price">${product.price}</span>
      </div>
    </Link>
  );
}

export default function StockBadge({ product }) {
  if (product.soldOut) return <span className="badge-stock badge-stock--out">Sold out</span>;
  // only worth shouting about when it's actually low
  if (product.stock !== null && product.stock <= 25) {
    return <span className="badge-stock">Only {product.stock} left</span>;
  }
  if (product.limited) return <span className="badge-stock">Limited</span>;
  return null;
}

import Unknown from './Unknown.jsx';

export default function ProductArt({ product }) {
  if (product?.image) {
    return (
      <div className="product-art product-art--photo">
        <img src={product.image} alt={product.name} loading="lazy" />
      </div>
    );
  }
  return <Unknown className="product-art" label={`${product?.name ?? 'Product'} (photo coming soon)`} />;
}

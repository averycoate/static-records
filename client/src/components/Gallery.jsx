import { useRef, useState } from 'react';
import ProductArt from './ProductArt.jsx';

export default function Gallery({ product }) {
  const images = product.images ?? [];
  const [i, setI] = useState(0);
  const touch = useRef(null);
  if (images.length === 0) return <ProductArt product={product} />;

  const go = (d) => setI((n) => (n + d + images.length) % images.length);
  const many = images.length > 1;

  return (
    <div
      className="gallery"
      tabIndex={many ? 0 : undefined}
      aria-label={many ? `${product.name} photos, use arrow keys` : undefined}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      }}
    >
      <div
        className="gallery__main"
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <img src={images[i]} alt={`${product.name}, photo ${i + 1} of ${images.length}`} />
        {many && (
          <>
            <button className="gallery__arrow gallery__arrow--prev" onClick={() => go(-1)} aria-label="Previous photo">
              ‹
            </button>
            <button className="gallery__arrow gallery__arrow--next" onClick={() => go(1)} aria-label="Next photo">
              ›
            </button>
            <span className="gallery__count">
              {i + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {many && (
        <div className="gallery__thumbs" role="tablist" aria-label="Photos">
          {images.map((src, n) => (
            <button
              key={src}
              role="tab"
              aria-selected={n === i}
              className={n === i ? 'on' : ''}
              onClick={() => setI(n)}
              aria-label={`Photo ${n + 1}`}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

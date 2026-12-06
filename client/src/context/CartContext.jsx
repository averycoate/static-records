import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'sr-cart';

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* storage blocked */
    }
  }, [items]);

  const value = useMemo(() => {
    const keyOf = (productId, size) => `${productId}:${size ?? ''}`;
    return {
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      total: items.reduce((n, i) => n + i.qty * i.price, 0),
      add(product, size, qty = 1) {
        setItems((prev) => {
          const k = keyOf(product.id, size);
          const existing = prev.find((i) => keyOf(i.productId, i.size) === k);
          if (existing) {
            return prev.map((i) => (i === existing ? { ...i, qty: Math.min(10, i.qty + qty) } : i));
          }
          return [
            ...prev,
            {
              productId: product.id,
              name: product.name,
              price: product.price,
              type: product.type,
              color: product.color,
              image: product.image ?? null,
              size,
              qty,
            },
          ];
        });
      },
      setQty(productId, size, qty) {
        setItems((prev) =>
          prev
            .map((i) => (keyOf(i.productId, i.size) === keyOf(productId, size) ? { ...i, qty } : i))
            .filter((i) => i.qty > 0),
        );
      },
      clear: () => setItems([]),
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

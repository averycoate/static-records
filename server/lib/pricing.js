// prices always come from the DB, never from the cart
import { prisma } from './db.js';

export async function priceItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Cart is empty');
  if (items.length > 20) throw new Error('Too many items');
  const lines = [];
  const wanted = new Map(); // per product, across sizes
  for (const { productId, size, qty } of items) {
    const product = await prisma.product.findUnique({ where: { id: String(productId) } });
    if (!product || !product.active) throw new Error(`Unknown product: ${productId}`);
    if (product.comingSoon) throw new Error(`${product.name} is coming soon and can't be bought yet`);
    const sizes = product.sizes ? product.sizes.split(',') : [];
    if (sizes.length && !sizes.includes(size)) throw new Error(`Invalid size for ${product.name}`);
    const quantity = Number(qty);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new Error('Quantity must be 1-10');
    wanted.set(product.id, (wanted.get(product.id) ?? 0) + quantity);
    if (product.stock !== null && wanted.get(product.id) > product.stock) {
      throw new Error(
        product.stock === 0 ? `${product.name} is sold out` : `Only ${product.stock} ${product.name} left`,
      );
    }
    lines.push({
      productId: product.id,
      name: product.name,
      size: sizes.length ? size : null,
      qty: quantity,
      price: product.price,
    });
  }
  return { lines, total: lines.reduce((sum, l) => sum + l.price * l.qty, 0) };
}

export async function decrementStock(lines) {
  for (const line of lines) {
    await prisma.product.updateMany({
      where: { id: line.productId, stock: { not: null, gte: line.qty } },
      data: { stock: { decrement: line.qty } },
    });
  }
}

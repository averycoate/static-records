import { Router } from 'express';
import { prisma, toProduct } from '../lib/db.js';

const router = Router();
const publicProduct = (p) => (p.comingSoon ? { ...toProduct(p), price: null } : toProduct(p));

router.get('/', async (req, res) => {
  const products = await prisma.product.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } });
  res.json(products.map(publicProduct));
});

router.get('/:id', async (req, res) => {
  const p = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!p?.active) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json(publicProduct(p));
});

export default router;

import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

const hasExcludedAllergen = (product, excluded) =>
  (product.allergens || []).some(a => excluded.includes(a.toLowerCase()));

// GET /api/products?q=&excludeAllergens=
router.get('/', async (req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({ success: false, error: 'Database not configured' });
    }

    const { q, excludeAllergens } = req.query;
    const excluded = excludeAllergens
      ? excludeAllergens.split(',').map(a => a.trim().toLowerCase())
      : [];

    let query = supabase.from('product_details').select('*');
    if (q) {
      const term = q.replace(/[*%,()]/g, '');
      query = query.or(
        `name.ilike.*${term}*,brand.ilike.*${term}*,category.ilike.*${term}*`
      );
    }

    const { data, error } = await query.order('name').limit(50);
    if (error) throw error;

    const products = excluded.length
      ? data.filter(p => !hasExcludedAllergen(p, excluded))
      : data;

    res.json({ success: true, data: products, count: products.length });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch products' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({ success: false, error: 'Database not configured' });
    }

    const { data, error } = await supabase
      .from('product_details')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch product' });
  }
});

// GET /api/products/:id/alternatives?excludeAllergens=
router.get('/:id/alternatives', async (req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({ success: false, error: 'Database not configured' });
    }

    const { data: current, error: currentError } = await supabase
      .from('product_details')
      .select('id, category')
      .eq('id', req.params.id)
      .maybeSingle();

    if (currentError) throw currentError;
    if (!current) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    const excluded = req.query.excludeAllergens
      ? req.query.excludeAllergens.split(',').map(a => a.trim().toLowerCase())
      : [];

    const { data, error } = await supabase
      .from('product_details')
      .select('*')
      .neq('id', req.params.id)
      .eq('category', current.category)
      .order('name')
      .limit(20);

    if (error) throw error;

    const alternatives = data
      .filter(p => !hasExcludedAllergen(p, excluded))
      .slice(0, 5);

    res.json({ success: true, data: alternatives, count: alternatives.length });
  } catch (error) {
    console.error('Error fetching alternatives:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch alternatives' });
  }
});

export default router;

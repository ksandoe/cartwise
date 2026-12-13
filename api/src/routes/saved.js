import express from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/saved - saved products for the signed-in user, joined with details
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('saved_products')
      .select('id, product_id, bucket_id, saved_at')
      .eq('user_id', req.user.id)
      .order('saved_at', { ascending: false });

    if (error) throw error;

    // Re-query each product through the flat view for consistent shape
    const productIds = data.map(r => r.product_id);
    let detailsById = {};
    if (productIds.length > 0) {
      const { data: details, error: dErr } = await supabase
        .from('product_details')
        .select('*')
        .in('id', productIds);
      if (dErr) throw dErr;
      detailsById = Object.fromEntries(details.map(d => [d.id, d]));
    }

    res.json({
      success: true,
      data: data.map(r => ({
        id: r.id,
        product_id: r.product_id,
        bucket_id: r.bucket_id,
        saved_at: r.saved_at,
        product: detailsById[r.product_id] || null
      })),
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching saved products:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch saved products' });
  }
});

// POST /api/saved { product_id, bucket_id? }
router.post('/', async (req, res) => {
  try {
    const { product_id, bucket_id } = req.body;
    if (!product_id) {
      return res.status(400).json({ success: false, error: 'product_id is required' });
    }

    const { data, error } = await supabase
      .from('saved_products')
      .upsert(
        { user_id: req.user.id, product_id, bucket_id: bucket_id || null },
        { onConflict: 'user_id,product_id' }
      )
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, data, message: 'Product saved successfully' });
  } catch (error) {
    console.error('Error saving product:', error);
    res.status(500).json({ success: false, error: 'Failed to save product' });
  }
});

// PATCH /api/saved/:product_id { bucket_id } - assign/move to a bucket
router.patch('/:product_id', async (req, res) => {
  try {
    const { bucket_id } = req.body;

    const { data, error } = await supabase
      .from('saved_products')
      .update({ bucket_id: bucket_id || null })
      .eq('user_id', req.user.id)
      .eq('product_id', req.params.product_id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, error: 'Saved product not found' });
    }
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error updating saved product:', error);
    res.status(500).json({ success: false, error: 'Failed to update saved product' });
  }
});

// DELETE /api/saved/:product_id
router.delete('/:product_id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('saved_products')
      .delete()
      .eq('user_id', req.user.id)
      .eq('product_id', req.params.product_id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ success: false, error: 'Saved product not found' });
    }
    res.json({ success: true, message: 'Product removed from saved' });
  } catch (error) {
    console.error('Error removing saved product:', error);
    res.status(500).json({ success: false, error: 'Failed to remove saved product' });
  }
});

export default router;

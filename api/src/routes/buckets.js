import express from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/buckets - the user's buckets with member counts
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('saved_buckets')
      .select('id, name, created_at')
      .eq('user_id', req.user.id)
      .order('created_at');

    if (error) throw error;
    res.json({ success: true, data, count: data.length });
  } catch (error) {
    console.error('Error fetching buckets:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch buckets' });
  }
});

// POST /api/buckets { name }
router.post('/', async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    const { data, error } = await supabase
      .from('saved_buckets')
      .insert({ user_id: req.user.id, name })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ success: false, error: 'A bucket with that name already exists' });
      }
      throw error;
    }
    res.status(201).json({ success: true, data });
  } catch (error) {
    console.error('Error creating bucket:', error);
    res.status(500).json({ success: false, error: 'Failed to create bucket' });
  }
});

// PATCH /api/buckets/:id { name } - rename
router.patch('/:id', async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    const { data, error } = await supabase
      .from('saved_buckets')
      .update({ name })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, error: 'Bucket not found' });
    }
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error renaming bucket:', error);
    res.status(500).json({ success: false, error: 'Failed to rename bucket' });
  }
});

// DELETE /api/buckets/:id - saved products keep existing (bucket_id set null)
router.delete('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('saved_buckets')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ success: false, error: 'Bucket not found' });
    }
    res.json({ success: true, message: 'Bucket deleted' });
  } catch (error) {
    console.error('Error deleting bucket:', error);
    res.status(500).json({ success: false, error: 'Failed to delete bucket' });
  }
});

export default router;

import express from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/preferences -> { priority_factors, excluded_allergens }
router.get('/', async (req, res) => {
  try {
    const [priorities, allergenPrefs] = await Promise.all([
      supabase
        .from('user_priorities')
        .select('factor, importance, rank')
        .eq('user_id', req.user.id)
        .order('rank'),
      supabase
        .from('user_allergen_preferences')
        .select('allergens(name)')
        .eq('user_id', req.user.id)
    ]);

    if (priorities.error) throw priorities.error;
    if (allergenPrefs.error) throw allergenPrefs.error;

    res.json({
      success: true,
      data: {
        priority_factors: priorities.data,
        excluded_allergens: allergenPrefs.data.map(r => r.allergens.name)
      }
    });
  } catch (error) {
    console.error('Error fetching preferences:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch preferences' });
  }
});

// PUT /api/preferences { priority_factors, excluded_allergens }
// Replaces the user's full preference set.
router.put('/', async (req, res) => {
  try {
    const { priority_factors, excluded_allergens } = req.body;

    if (priority_factors !== undefined) {
      if (!Array.isArray(priority_factors)) {
        return res.status(400).json({ success: false, error: 'priority_factors must be an array' });
      }
      for (const pf of priority_factors) {
        if (!pf.factor || typeof pf.factor !== 'string') {
          return res.status(400).json({ success: false, error: 'Each priority factor must have a factor name (string)' });
        }
        if (!Number.isInteger(pf.importance) || pf.importance < 1 || pf.importance > 10) {
          return res.status(400).json({ success: false, error: 'Each priority factor importance must be between 1 and 10' });
        }
        if (!Number.isInteger(pf.rank) || pf.rank < 1) {
          return res.status(400).json({ success: false, error: 'Each priority factor rank must be a positive integer' });
        }
      }
    }
    if (excluded_allergens !== undefined && !Array.isArray(excluded_allergens)) {
      return res.status(400).json({ success: false, error: 'excluded_allergens must be an array' });
    }

    if (priority_factors !== undefined) {
      const { error: delError } = await supabase
        .from('user_priorities')
        .delete()
        .eq('user_id', req.user.id);
      if (delError) throw delError;

      if (priority_factors.length > 0) {
        const { error: insError } = await supabase
          .from('user_priorities')
          .insert(priority_factors.map(pf => ({
            user_id: req.user.id,
            factor: pf.factor,
            importance: pf.importance,
            rank: pf.rank
          })));
        if (insError) throw insError;
      }
    }

    if (excluded_allergens !== undefined) {
      const { error: delError } = await supabase
        .from('user_allergen_preferences')
        .delete()
        .eq('user_id', req.user.id);
      if (delError) throw delError;

      if (excluded_allergens.length > 0) {
        const { data: allergenRows, error: aError } = await supabase
          .from('allergens')
          .select('id, name')
          .in('name', excluded_allergens);
        if (aError) throw aError;

        if (allergenRows.length > 0) {
          const { error: insError } = await supabase
            .from('user_allergen_preferences')
            .insert(allergenRows.map(a => ({ user_id: req.user.id, allergen_id: a.id })));
          if (insError) throw insError;
        }
      }
    }

    res.json({ success: true, message: 'Preferences updated successfully' });
  } catch (error) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ success: false, error: 'Failed to update preferences' });
  }
});

export default router;

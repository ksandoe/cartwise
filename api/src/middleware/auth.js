import { supabase } from '../config/supabase.js';

// Attaches req.user when a valid Supabase access token is supplied.
// Use `requireAuth` on user-owned routes; products routes stay public.
export async function optionalAuth(req, res, next) {
  req.user = null;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token && supabase) {
    const { data, error } = await supabase.auth.getUser(token);
    if (!error && data?.user) {
      req.user = data.user;
    }
  }
  next();
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!supabase) {
    return res.status(503).json({ success: false, error: 'Database not configured' });
  }
  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
  req.user = data.user;
  next();
}

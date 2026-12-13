import { supabase } from './supabase'

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000') + '/api';

// Convert snake_case to camelCase
function toCamelCase(obj) {
  if (Array.isArray(obj)) {
    return obj.map(item => toCamelCase(item));
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([key, value]) => [
        key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
        toCamelCase(value)
      ])
    );
  }
  return obj;
}

async function authHeader() {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(await authHeader()),
    ...(options.headers || {}),
  };
  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }
  return toCamelCase(data);
}

export async function apiGet(endpoint) {
  return request(endpoint);
}

export async function apiPost(endpoint, body) {
  return request(endpoint, { method: 'POST', body: JSON.stringify(body) });
}

export async function apiPut(endpoint, body) {
  return request(endpoint, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiPatch(endpoint, body) {
  return request(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function apiDelete(endpoint) {
  return request(endpoint, { method: 'DELETE' });
}

// Product endpoints
export async function getProducts(params = {}) {
  const queryParams = new URLSearchParams();
  if (params.q) queryParams.append('q', params.q);
  if (params.excludeAllergens) queryParams.append('excludeAllergens', params.excludeAllergens);

  const query = queryParams.toString();
  return apiGet(`/products${query ? `?${query}` : ''}`);
}

export async function getProduct(id) {
  return apiGet(`/products/${id}`);
}

export async function getProductAlternatives(id, excludeAllergens = []) {
  const query = excludeAllergens.length > 0
    ? `?excludeAllergens=${encodeURIComponent(excludedAllergens.join(','))}`
    : '';
  return apiGet(`/products/${id}/alternatives${query}`);
}

// Saved products endpoints (authenticated)
export async function getSavedProducts() {
  return apiGet('/saved');
}

export async function saveProduct(productId, bucketId = null) {
  return apiPost('/saved', { product_id: productId, bucket_id: bucketId });
}

export async function unsaveProduct(productId) {
  return apiDelete(`/saved/${productId}`);
}

export async function assignSavedToBucket(productId, bucketId) {
  return apiPatch(`/saved/${productId}`, { bucket_id: bucketId });
}

// Bucket endpoints (authenticated)
export async function getBuckets() {
  return apiGet('/buckets');
}

export async function createBucket(name) {
  return apiPost('/buckets', { name });
}

export async function renameBucket(id, name) {
  return apiPatch(`/buckets/${id}`, { name });
}

export async function deleteBucket(id) {
  return apiDelete(`/buckets/${id}`);
}

// Preferences endpoints (authenticated)
export async function getPreferences() {
  return apiGet('/preferences');
}

export async function updatePreferences(preferences) {
  const body = {};
  if (preferences.priorityFactors !== undefined) {
    body.priority_factors = preferences.priorityFactors.map(pf => ({
      factor: pf.factor,
      importance: pf.importance,
      rank: pf.rank,
    }));
  }
  if (preferences.excludedAllergens !== undefined) {
    body.excluded_allergens = preferences.excludedAllergens;
  }
  return apiPut('/preferences', body);
}

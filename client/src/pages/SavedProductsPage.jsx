import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import {
  getSavedProducts,
  getBuckets,
  createBucket,
  renameBucket,
  deleteBucket,
  assignSavedToBucket,
  unsaveProduct
} from '../services/api'

export default function SavedProductsPage() {
  const navigate = useNavigate()
  const { refreshSaved } = useApp()
  const [savedRows, setSavedRows] = useState([])
  const [buckets, setBuckets] = useState([])
  const [newBucketName, setNewBucketName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchAll = async () => {
    setLoading(true)
    setError(null)
    try {
      const [savedRes, bucketsRes] = await Promise.all([
        getSavedProducts(),
        getBuckets()
      ])
      setSavedRows(savedRes.data || [])
      setBuckets(bucketsRes.data || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  // Group saved rows by bucket (null bucket_id -> ungrouped)
  const grouped = useMemo(() => {
    const map = new Map()
    buckets.forEach(b => map.set(b.id, []))
    const ungrouped = []
    savedRows.forEach(row => {
      if (row.bucketId && map.has(row.bucketId)) {
        map.get(row.bucketId).push(row)
      } else {
        ungrouped.push(row)
      }
    })
    return { map, ungrouped }
  }, [savedRows, buckets])

  const handleProductClick = (productId) => {
    navigate(`/product/${productId}`)
  }

  const handleRemove = async (e, productId) => {
    e.stopPropagation()
    try {
      await unsaveProduct(productId)
      setSavedRows(prev => prev.filter(r => r.productId !== productId))
      refreshSaved()
    } catch (err) {
      console.error('Error removing saved product:', err)
    }
  }

  const handleAssign = async (e, productId, bucketId) => {
    e.stopPropagation()
    try {
      await assignSavedToBucket(productId, bucketId || null)
      setSavedRows(prev =>
        prev.map(r => (r.productId === productId ? { ...r, bucketId: bucketId || null } : r))
      )
    } catch (err) {
      console.error('Error assigning bucket:', err)
    }
  }

  const handleCreateBucket = async (e) => {
    e.preventDefault()
    const name = newBucketName.trim()
    if (!name) return
    try {
      const res = await createBucket(name)
      setBuckets(prev => [...prev, res.data])
      setNewBucketName('')
    } catch (err) {
      alert(err.message)
    }
  }

  const handleRenameBucket = async (bucket) => {
    const name = window.prompt('Rename bucket:', bucket.name)
    if (!name || !name.trim() || name.trim() === bucket.name) return
    try {
      const res = await renameBucket(bucket.id, name.trim())
      setBuckets(prev => prev.map(b => (b.id === bucket.id ? res.data : b)))
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDeleteBucket = async (bucket) => {
    if (!window.confirm(`Delete bucket "${bucket.name}"? Saved products stay saved.`)) return
    try {
      await deleteBucket(bucket.id)
      setBuckets(prev => prev.filter(b => b.id !== bucket.id))
      setSavedRows(prev =>
        prev.map(r => (r.bucketId === bucket.id ? { ...r, bucketId: null } : r))
      )
    } catch (err) {
      alert(err.message)
    }
  }

  const renderCard = (row) => {
    const product = row.product
    if (!product) return null
    return (
      <div
        key={row.id}
        className="saved-product-card"
        onClick={() => handleProductClick(product.id)}
      >
        <div className="saved-product-header">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="saved-product-image"
          />
          <button
            onClick={(e) => handleRemove(e, product.id)}
            className="remove-saved-button"
            title="Remove from saved"
          >
            ×
          </button>
        </div>
        <div className="saved-product-info">
          <h3>{product.name}</h3>
          <p className="saved-product-brand">{product.brand}</p>
          <p className="saved-product-category">{product.category}</p>
          {product.allergens.length > 0 && (
            <div className="allergen-badges">
              {product.allergens.map(a => (
                <span key={a} className="allergen-badge">{a}</span>
              ))}
            </div>
          )}
          <select
            className="bucket-select"
            value={row.bucketId || ''}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => handleAssign(e, product.id, e.target.value || null)}
          >
            <option value="">Ungrouped</option>
            {buckets.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="saved-products-page">
        <div className="loading">Loading saved products...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="saved-products-page">
        <h1>Saved Products</h1>
        <div className="error">{error}</div>
        <button onClick={() => navigate('/')} className="back-button">
          Back to Search
        </button>
      </div>
    )
  }

  return (
    <div className="saved-products-page">
      <button onClick={() => navigate('/')} className="back-button">
        ← Back to Search
      </button>

      <h1>Saved Products</h1>
      <p className="saved-subtitle">
        {savedRows.length} product{savedRows.length !== 1 ? 's' : ''} saved
        {buckets.length > 0 && ` in ${buckets.length} bucket${buckets.length !== 1 ? 's' : ''}`}
      </p>

      <form onSubmit={handleCreateBucket} className="bucket-create-form">
        <input
          type="text"
          placeholder="New bucket name (e.g. Breakfast ideas)"
          value={newBucketName}
          onChange={(e) => setNewBucketName(e.target.value)}
          className="bucket-name-input"
        />
        <button type="submit" className="discover-button" disabled={!newBucketName.trim()}>
          Create Bucket
        </button>
      </form>

      {savedRows.length === 0 ? (
        <div className="no-saved-products">
          <p>No saved products yet.</p>
          <p>Star products you want to save for later!</p>
          <button onClick={() => navigate('/')} className="back-button">
            Back to Search
          </button>
        </div>
      ) : (
        <>
          {buckets.map(bucket => (
            <section key={bucket.id} className="bucket-section">
              <div className="bucket-header">
                <h2>{bucket.name}</h2>
                <div className="bucket-actions">
                  <button onClick={() => handleRenameBucket(bucket)} className="bucket-action-button">
                    Rename
                  </button>
                  <button onClick={() => handleDeleteBucket(bucket)} className="bucket-action-button danger">
                    Delete
                  </button>
                </div>
              </div>
              {grouped.map.get(bucket.id).length === 0 ? (
                <p className="bucket-empty">No products in this bucket yet.</p>
              ) : (
                <div className="saved-products-grid">
                  {grouped.map.get(bucket.id).map(renderCard)}
                </div>
              )}
            </section>
          ))}

          <section className="bucket-section">
            <div className="bucket-header">
              <h2>Ungrouped</h2>
            </div>
            {grouped.ungrouped.length === 0 ? (
              <p className="bucket-empty">All saved products are organized in buckets.</p>
            ) : (
              <div className="saved-products-grid">
                {grouped.ungrouped.map(renderCard)}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getProduct } from '../services/api'

export default function ProductDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isProductSaved, toggleSavedProduct, addToComparison, comparisonProducts } = useApp()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true)
      setError(null)
      try {
        const response = await getProduct(id)
        setProduct(response.data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    if (id) {
      fetchProduct()
    }
  }, [id])

  if (loading) {
    return (
      <div className="product-details-page">
        <div className="loading">Loading product...</div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="product-details-page">
        <h1>Product Not Found</h1>
        <p>{error || 'The requested product could not be found.'}</p>
        <button onClick={() => navigate('/')} className="back-button">
          Back to Search
        </button>
      </div>
    )
  }

  const isSaved = isProductSaved(product.id)
  const inComparison = comparisonProducts.some(p => p.id === product.id)

  const handleSaveToggle = () => {
    toggleSavedProduct(product)
  }

  const handleDiscoverAlternatives = () => {
    navigate(`/alternatives/${product.id}`)
  }

  const handleAddToComparison = () => {
    addToComparison(product)
    navigate('/comparison')
  }

  return (
    <div className="product-details-page">
      <button onClick={() => navigate('/')} className="back-button">
        ← Back to Search
      </button>

      <div className="product-details-container">
        <div className="product-image-section">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="product-detail-image"
          />
        </div>

        <div className="product-info-section">
          <div className="product-title-row">
            <h2>{product.name}</h2>
            <button
              onClick={handleSaveToggle}
              className={`star-button ${isSaved ? 'saved' : ''}`}
              title={isSaved ? 'Remove from saved' : 'Save product'}
            >
              {isSaved ? '★' : '☆'}
            </button>
          </div>
          <p className="product-brand-detail">{product.brand}</p>
          <p className="product-category-detail">{product.category}</p>
          {product.servingSize && (
            <p className="product-serving">Serving: {product.servingSize}</p>
          )}

          {product.allergens.length > 0 && (
            <div className="allergen-section">
              <h3>Contains:</h3>
              <div className="allergen-badges">
                {product.allergens.map(allergen => (
                  <span key={allergen} className="allergen-badge warning">
                    {allergen}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="product-actions">
            <button onClick={handleDiscoverAlternatives} className="discover-button">
              Discover Alternatives
            </button>
            <button
              onClick={handleAddToComparison}
              className="compare-button"
              disabled={inComparison}
            >
              {inComparison ? 'In Comparison' : 'Add to Comparison'}
            </button>
          </div>
        </div>
      </div>

      <div className="nutrition-section">
        <h2>Nutrition Facts</h2>
        <div className="nutrition-facts-panel">
          <div className="nutrition-row">
            <span className="nutrition-label">Calories</span>
            <span className="nutrition-value">{product.calories}</span>
          </div>
          <div className="nutrition-row">
            <span className="nutrition-label">Protein</span>
            <span className="nutrition-value">{product.proteinG}g</span>
          </div>
          <div className="nutrition-row">
            <span className="nutrition-label">Carbohydrates</span>
            <span className="nutrition-value">{product.carbohydratesG ?? '—'}g</span>
          </div>
          <div className="nutrition-row">
            <span className="nutrition-label">Sugar</span>
            <span className="nutrition-value">{product.sugarG}g</span>
          </div>
          <div className="nutrition-row">
            <span className="nutrition-label">Fiber</span>
            <span className="nutrition-value">{product.fiberG}g</span>
          </div>
          <div className="nutrition-row">
            <span className="nutrition-label">Sodium</span>
            <span className="nutrition-value">{product.sodiumMg}mg</span>
          </div>
        </div>
      </div>

      <div className="ingredients-section">
        <h2>Ingredients</h2>
        <p className="ingredients-text">{product.ingredients || 'No ingredient data available.'}</p>
      </div>
    </div>
  )
}

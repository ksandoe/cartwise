import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getProduct } from '../services/api'

export default function ComparisonPage() {
  const navigate = useNavigate()
  const { comparisonProducts, preferences, removeFromComparison, clearComparison } = useApp()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  // Fetch full product details for comparison
  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true)
      try {
        const productPromises = comparisonProducts.map(p => getProduct(p.id))
        const responses = await Promise.all(productPromises)
        setProducts(responses.map(r => r.data))
      } catch (err) {
        console.error('Error fetching products:', err)
      } finally {
        setLoading(false)
      }
    }

    if (comparisonProducts.length > 0) {
      fetchProducts()
    } else {
      setLoading(false)
    }
  }, [comparisonProducts])

  // Calculate scores based on priorities
  const scoredProducts = useMemo(() => {
    return products.map(product => {
      let totalScore = 0
      let maxPossibleScore = 0

      preferences.priorityFactors.forEach(pf => {
        const weight = pf.importance / 10
        maxPossibleScore += weight

        let value = 0
        switch (pf.factor) {
          case 'high_protein':
            value = product.proteinG / 20
            break
          case 'low_sugar':
            value = 1 - (product.sugarG / 20)
            break
          case 'low_calories':
            value = 1 - (product.calories / 300)
            break
          case 'high_fiber':
            value = product.fiberG / 10
            break
          case 'low_sodium':
            value = 1 - (product.sodiumMg / 300)
            break
          case 'gluten_free':
            value = product.allergens.includes('gluten') ? 0 : 1
            break
          case 'dairy_free':
            value = product.allergens.includes('dairy') ? 0 : 1
            break
          case 'vegan':
            value = product.allergens.some(a => ['dairy', 'eggs'].includes(a)) ? 0 : 1
            break
          case 'organic':
            value = product.brand.toLowerCase().includes('organic') ? 1 : 0.5
            break
          case 'nut_free':
            value = product.allergens.some(a => ['peanuts', 'tree nuts'].includes(a)) ? 0 : 1
            break
          default:
            value = 0.5
        }

        totalScore += value * weight
      })

      const normalizedScore = maxPossibleScore > 0 ? totalScore / maxPossibleScore : 0
      return { ...product, score: normalizedScore }
    })
  }, [products, preferences.priorityFactors])

  // Find best values for highlighting
  const bestValues = useMemo(() => {
    if (scoredProducts.length === 0) return {}

    const attrs = ['calories', 'proteinG', 'sugarG', 'fiberG', 'sodiumMg']
    const best = {}

    attrs.forEach(attr => {
      const values = scoredProducts.map(p => p[attr])
      if (['calories', 'sugarG', 'sodiumMg'].includes(attr)) {
        best[attr] = Math.min(...values)
      } else {
        best[attr] = Math.max(...values)
      }
    })

    return best
  }, [scoredProducts])

  // 'highlight-tie' when several products share the best value (blue),
  // 'highlight-green' when a single product holds it.
  const cellClass = (attr, value) => {
    const best = bestValues[attr]
    if (best === undefined || value !== best) return ''
    const tiedCount = scoredProducts.filter(p => p[attr] === best).length
    return tiedCount > 1 ? 'highlight-tie' : 'highlight-green'
  }

  if (loading) {
    return (
      <div className="comparison-page">
        <div className="loading">Loading comparison...</div>
      </div>
    )
  }

  if (comparisonProducts.length === 0 || products.length === 0) {
    return (
      <div className="comparison-page">
        <h1>Side-by-Side Product Comparison</h1>
        <div className="no-comparison">
          <p>No products selected for comparison.</p>
          <button onClick={() => navigate('/')} className="back-button">
            Back to Search
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="comparison-page">
      <button onClick={() => navigate('/')} className="back-button">
        ← Back to Search
      </button>

      <h1>Side-by-Side Product Comparison</h1>
      <p className="comparison-subtitle">
        Comparing {comparisonProducts.length} product{comparisonProducts.length !== 1 ? 's' : ''}
        {preferences.priorityFactors.length > 0 && ' with your priorities applied'}
      </p>

      <div className="comparison-table-container">
        <table className="comparison-table">
          <thead>
            <tr>
              <th className="attribute-column">Attribute</th>
              {scoredProducts.map(product => (
                <th key={product.id} className="product-column">
                  <div className="product-header">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="comparison-product-image"
                    />
                    <div className="product-header-info">
                      <h3>{product.name}</h3>
                      <p>{product.brand}</p>
                      {preferences.priorityFactors.length > 0 && (
                        <div className="score-badge">
                          Score: {(product.score * 100).toFixed(0)}%
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removeFromComparison(product.id)}
                      className="remove-product-button"
                      title="Remove from comparison"
                    >
                      ×
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="attribute-label">Calories</td>
              {scoredProducts.map(product => (
                <td
                  key={product.id}
                  className={cellClass('calories', product.calories)}
                >
                  {product.calories}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Protein (g)</td>
              {scoredProducts.map(product => (
                <td
                  key={product.id}
                  className={cellClass('proteinG', product.proteinG)}
                >
                  {product.proteinG}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Sugar (g)</td>
              {scoredProducts.map(product => (
                <td
                  key={product.id}
                  className={cellClass('sugarG', product.sugarG)}
                >
                  {product.sugarG}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Fiber (g)</td>
              {scoredProducts.map(product => (
                <td
                  key={product.id}
                  className={cellClass('fiberG', product.fiberG)}
                >
                  {product.fiberG}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Sodium (mg)</td>
              {scoredProducts.map(product => (
                <td
                  key={product.id}
                  className={cellClass('sodiumMg', product.sodiumMg)}
                >
                  {product.sodiumMg}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Allergens</td>
              {scoredProducts.map(product => (
                <td key={product.id} className="allergen-comparison-cell">
                  {product.allergens.length > 0 ? (
                    <div className="allergen-badges allergen-badges-centered">
                      {product.allergens.map(a => (
                        <span key={a} className="allergen-badge">{a}</span>
                      ))}
                    </div>
                  ) : (
                    <span className="no-allergens">None</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="attribute-label">Category</td>
              {scoredProducts.map(product => (
                <td key={product.id}>{product.category}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="comparison-legend">
        <p>
          <span className="highlight-green-sample">Green highlight</span> indicates the best value
          for that attribute among compared products.
          <span className="highlight-tie-sample">Blue highlight</span> indicates a tie for the
          best value.
        </p>
      </div>

      <div className="comparison-actions">
        <button onClick={clearComparison} className="clear-button">
          Clear All
        </button>
        <button onClick={() => navigate('/')} className="back-button">
          Back to Search
        </button>
      </div>
    </div>
  )
}

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import {
  getPreferences,
  updatePreferences,
  getSavedProducts,
  saveProduct,
  unsaveProduct
} from '../services/api'

const AppContext = createContext()

export function AppProvider({ children }) {
  const { user, authReady } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [currentProduct, setCurrentProduct] = useState(null)
  const [savedProducts, setSavedProducts] = useState([])
  const [comparisonProducts, setComparisonProducts] = useState([])
  const [preferences, setPreferences] = useState({
    priorityFactors: [],
    excludedAllergens: []
  })

  // Load persisted preferences and saved products once a session exists
  // (anonymous guest sessions included).
  useEffect(() => {
    if (!authReady || !user) return
    getPreferences()
      .then(r => setPreferences({
        priorityFactors: r.data?.priorityFactors || [],
        excludedAllergens: r.data?.excludedAllergens || []
      }))
      .catch(() => {})
    refreshSaved()
  }, [authReady, user?.id])

  const refreshSaved = useCallback(async () => {
    try {
      const r = await getSavedProducts()
      setSavedProducts(r.data.map(row => row.product).filter(Boolean))
    } catch (err) {
      console.error('Error loading saved products:', err)
    }
  }, [])

  const navigateToProduct = (product) => {
    setCurrentProduct(product)
  }

  const addToComparison = (product) => {
    setComparisonProducts(prev => {
      if (prev.length >= 5) return prev
      if (prev.find(p => p.id === product.id)) return prev
      return [...prev, product]
    })
  }

  const removeFromComparison = (productId) => {
    setComparisonProducts(prev => prev.filter(p => p.id !== productId))
  }

  const clearComparison = () => {
    setComparisonProducts([])
  }

  const isProductSaved = (productId) => {
    return savedProducts.some(p => p.id === productId)
  }

  const toggleSavedProduct = async (product) => {
    try {
      if (isProductSaved(product.id)) {
        await unsaveProduct(product.id)
      } else {
        await saveProduct(product.id)
      }
    } catch (err) {
      console.error('Error toggling save:', err)
      return
    }
    await refreshSaved()
  }

  // Persisted quick allergen filters (survive between searches and sessions)
  const setExcludedAllergens = async (allergens) => {
    setPreferences(prev => ({ ...prev, excludedAllergens: allergens }))
    try {
      await updatePreferences({ excludedAllergens: allergens })
    } catch (err) {
      console.error('Error saving allergen filters:', err)
    }
  }

  return (
    <AppContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        searchResults,
        setSearchResults,
        currentProduct,
        setCurrentProduct,
        savedProducts,
        comparisonProducts,
        preferences,
        setPreferences,
        navigateToProduct,
        addToComparison,
        removeFromComparison,
        clearComparison,
        toggleSavedProduct,
        isProductSaved,
        refreshSaved,
        setExcludedAllergens
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within AppProvider')
  }
  return context
}

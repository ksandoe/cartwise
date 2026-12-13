import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { AppProvider } from './context/AppContext.jsx'
import SearchPage from './pages/SearchPage.jsx'
import ProductDetailsPage from './pages/ProductDetailsPage.jsx'
import DiscoverAlternativesPage from './pages/DiscoverAlternativesPage.jsx'
import PrioritiesPage from './pages/PrioritiesPage.jsx'
import ComparisonPage from './pages/ComparisonPage.jsx'
import SavedProductsPage from './pages/SavedProductsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'

function AppHeader() {
  const { user, isGuest, signOut } = useAuth()

  return (
    <header className="app-header">
      <Link to="/" className="app-logo">CartWise</Link>
      <div className="auth-status">
        {user && !isGuest ? (
          <>
            <span className="auth-email">{user.email}</span>
            <button onClick={signOut} className="auth-button">Sign out</button>
          </>
        ) : (
          <Link to="/login" className="auth-button">Sign in</Link>
        )}
      </div>
    </header>
  )
}

function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <div className="app">
            <AppHeader />
            <Routes>
              <Route path="/" element={<SearchPage />} />
              <Route path="/product/:id" element={<ProductDetailsPage />} />
              <Route path="/alternatives/:id" element={<DiscoverAlternativesPage />} />
              <Route path="/priorities" element={<PrioritiesPage />} />
              <Route path="/comparison" element={<ComparisonPage />} />
              <Route path="/saved" element={<SavedProductsPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </div>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  )
}

export default App

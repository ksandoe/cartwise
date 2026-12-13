import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const navigate = useNavigate()
  const { user, isGuest, authReady, signIn, createAccount, signOut } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  const run = async (action) => {
    setBusy(true)
    setError(null)
    setMessage(null)
    const err = await action()
    setBusy(false)
    if (err) {
      setError(err.message)
    } else {
      navigate('/')
    }
  }

  if (!authReady) {
    return (
      <div className="login-page">
        <div className="loading">Loading...</div>
      </div>
    )
  }

  if (user && !isGuest) {
    return (
      <div className="login-page">
        <h1>Account</h1>
        <div className="login-card">
          <p>Signed in as <strong>{user.email}</strong></p>
          <p className="login-note">
            Your saved products, buckets, and priorities sync to this account.
          </p>
          <button onClick={signOut} className="auth-button">Sign out</button>
          <button onClick={() => navigate('/')} className="back-button">
            Back to Search
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="login-page">
      <h1>Sign In</h1>

      <div className="login-card">
        <p className="login-note">
          You are browsing as a guest. Create an account or sign in to keep your
          saved products and priorities across devices.
        </p>

        <form onSubmit={(e) => { e.preventDefault(); run(() => signIn(email, password)) }}>
          <label className="login-label">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="login-input"
            />
          </label>
          <label className="login-label">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="login-input"
            />
          </label>

          {error && <div className="error">{error}</div>}
          {message && <div className="login-message">{message}</div>}

          <div className="login-actions">
            <button type="submit" disabled={busy} className="search-button">
              Sign In
            </button>
            <button
              type="button"
              disabled={busy}
              className="discover-button"
              onClick={() => run(() => createAccount(email, password))}
            >
              Create Account
            </button>
          </div>
        </form>

        <button onClick={() => navigate('/')} className="back-button">
          Continue as guest
        </button>
      </div>
    </div>
  )
}

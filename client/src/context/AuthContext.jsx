import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../services/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }

    let mounted = true
    const init = async () => {
      const { data } = await supabase.auth.getSession()
      let current = data.session
      // Every visitor gets a real user id via anonymous sign-in so saved
      // products, buckets, and priorities persist without an account.
      if (!current) {
        const { data: anon, error } = await supabase.auth.signInAnonymously()
        if (!error) current = anon.session
      }
      if (mounted) {
        setSession(current)
        setAuthReady(true)
      }
    }
    init()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })
    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const user = session?.user ?? null
  const isGuest = !!user && (user.is_anonymous || !user.email)

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error
  }

  // Converting the anonymous user keeps the same user id, so saved
  // products, buckets, and priorities carry over to the new account.
  const createAccount = async (email, password) => {
    if (isGuest) {
      const { error } = await supabase.auth.updateUser({ email, password })
      return error
    }
    const { error } = await supabase.auth.signUp({ email, password })
    return error
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    // Sign back in anonymously so the app keeps working as a guest.
    const { data } = await supabase.auth.signInAnonymously()
    setSession(data.session)
  }

  return (
    <AuthContext.Provider
      value={{ session, user, isGuest, authReady, signIn, createAccount, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

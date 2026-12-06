import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, apiRequest } from '../services/api'

const AuthContext = createContext(null)

/** Wraps an API call as { data, error } so pages never need try/catch. */
async function attempt(promise) {
  try {
    return { data: await promise, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [serviceError, setServiceError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/auth/me', { signal: controller.signal })
      .then(({ user: current }) => setUser(current))
      .catch((error) => {
        if (error.code === 'aborted') return
        // 401 just means "not signed in"; anything else is a service problem.
        if (error.status !== 401) setServiceError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const signIn = useCallback(async (email, password) => {
    const result = await attempt(api.post('/auth/login', { email, password }))
    if (result.data) {
      setUser(result.data.user)
      setServiceError('')
    }
    return result
  }, [])

  const signUp = useCallback(async ({ fullName, email, password }) => {
    const result = await attempt(api.post('/auth/register', { full_name: fullName, email, password }))
    if (result.data) {
      setUser(result.data.user)
      setServiceError('')
    }
    return result
  }, [])

  const signOut = useCallback(async () => {
    const result = await attempt(api.post('/auth/logout'))
    // Clear local state even if the server call failed; the cookie expires anyway.
    setUser(null)
    return result
  }, [])

  const updateProfile = useCallback(async (fullName) => {
    const result = await attempt(api.patch('/auth/me', { full_name: fullName }))
    if (result.data) setUser(result.data.user)
    return result
  }, [])

  const changePassword = useCallback((currentPassword, newPassword) =>
    attempt(api.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    })), [])

  const value = useMemo(() => ({
    user,
    profile: user,
    isAdmin: user?.role === 'admin',
    isStudent: user?.role === 'student',
    loading,
    serviceError,
    signIn,
    signUp,
    signOut,
    updateProfile,
    changePassword,
  }), [user, loading, serviceError, signIn, signUp, signOut, updateProfile, changePassword])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

export const homePathFor = (user) => (user?.role === 'admin' ? '/admin' : '/dashboard')

import { useCallback, useState } from 'react'
import { AuthContext } from './auth.js'

const STORAGE_KEY = 'auth'

function loadSavedAuth() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadSavedAuth)

  const login = useCallback((data) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    setAuth(data)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setAuth(null)
  }, [])

  const value = { user: auth?.user ?? null, token: auth?.token ?? null, login, logout }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider

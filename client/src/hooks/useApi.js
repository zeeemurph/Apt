import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'

// Returns a fetch function that sends the sign-in token and returns the JSON response.
// It throws an Error with a readable message when the request fails, and sends the
// user back to the login page when their sign-in has expired.
export function useApi() {
  const { token, logout } = useAuth()
  const navigate = useNavigate()

  return useCallback(
    async (path, options = {}) => {
      let res
      try {
        res = await fetch(path, {
          ...options,
          headers: { ...options.headers, Authorization: `Bearer ${token}` },
        })
      } catch (error) {
        if (error.name === 'AbortError') throw error
        throw new Error('Could not reach the server. Is it running?', { cause: error })
      }

      const data = await res.json().catch(() => ({}))
      if (res.status === 401) {
        logout()
        navigate('/login')
      }
      if (!res.ok) {
        const error = new Error(data.error || 'Something went wrong')
        error.field = data.field
        throw error
      }
      return data
    },
    [token, logout, navigate],
  )
}

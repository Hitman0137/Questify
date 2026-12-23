import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import { getMyProgress, invalidateProgressCache } from '../services/missionService'
import { invalidateWorldsCache } from '../services/worldService'
import { AuthContext, TOKEN_KEY } from './authContextValue'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() =>
    localStorage.getItem(TOKEN_KEY) ? 'loading' : 'unauthenticated'
  )

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    invalidateProgressCache()
    invalidateWorldsCache()
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  const fetchCurrentUser = useCallback(async () => {
    const response = await api.get('/auth/me')
    setUser(response.data.data.user)
    setStatus('authenticated')
    return response.data.data.user
  }, [])

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      return undefined
    }

    let isMounted = true

    api
      .get('/auth/me')
      .then((response) => {
        if (!isMounted) return
        setUser(response.data.data.user)
        setStatus('authenticated')
      })
      .catch(() => {
        if (!isMounted) return
        localStorage.removeItem(TOKEN_KEY)
        setUser(null)
        setStatus('unauthenticated')
      })

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    const handleAuthCleared = () => {
      setUser(null)
      setStatus('unauthenticated')
    }

    window.addEventListener('questify:auth-cleared', handleAuthCleared)
    return () => {
      window.removeEventListener('questify:auth-cleared', handleAuthCleared)
    }
  }, [])

  const login = useCallback(
    async (token) => {
      localStorage.setItem(TOKEN_KEY, token)
      setStatus('loading')
      try {
        return await fetchCurrentUser()
      } catch (err) {
        clearSession()
        throw err
      }
    },
    [clearSession, fetchCurrentUser]
  )

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me')
      setUser(response.data.data.user)
      return response.data.data.user
    } catch {
      return null
    }
  }, [])

  const refreshProgress = useCallback(async () => {
    try {
      const progress = await getMyProgress({ force: true })
      setUser((prev) =>
        prev
          ? {
              ...prev,
              xp: progress.totalXp,
              level: progress.level,
              trophies: progress.trophies,
            }
          : prev
      )
      return progress
    } catch {
      return null
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, status, login, logout, refreshUser, refreshProgress }}>
      {children}
    </AuthContext.Provider>
  )
}

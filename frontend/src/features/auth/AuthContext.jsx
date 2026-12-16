import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authApi } from '../../api/endpoints'
import { tokenStore } from '../../api/client'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const qc = useQueryClient()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    qc.clear()
  }, [qc])

  useEffect(() => {
    if (tokenStore.get()) {
      authApi.me().then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false))
    }
    window.addEventListener('auth:logout', logout)
    return () => window.removeEventListener('auth:logout', logout)
  }, [logout])

  const finish = ({ token, user }) => {
    tokenStore.set(token)
    qc.clear()
    setUser(user)
    return user
  }
  const login = async (body) => finish(await authApi.login(body))
  const register = async (body) => finish(await authApi.register(body))

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

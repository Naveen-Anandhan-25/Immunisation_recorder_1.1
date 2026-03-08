import { createContext, useContext, useState, useEffect } from 'react'
import { getAuthStatus } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ role: null, loading: true })

  const refresh = async () => {
    try {
      const { data } = await getAuthStatus()
      setAuth({ ...data, loading: false })
    } catch {
      setAuth({ role: null, loading: false })
    }
  }

  useEffect(() => { refresh() }, [])

  return (
    <AuthContext.Provider value={{ auth, setAuth, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

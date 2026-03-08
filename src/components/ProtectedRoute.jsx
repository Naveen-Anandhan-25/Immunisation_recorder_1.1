import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ParentRoute({ children }) {
  const { auth } = useAuth()
  if (auth.loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-500 border-t-transparent"/></div>
  if (auth.role !== 'parent') return <Navigate to="/login" replace />
  return children
}

export function AdminRoute({ children }) {
  const { auth } = useAuth()
  if (auth.loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-500 border-t-transparent"/></div>
  if (auth.role !== 'admin') return <Navigate to="/admin/login" replace />
  return children
}

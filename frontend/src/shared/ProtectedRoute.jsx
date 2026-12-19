import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { Loading } from './ui'

// <ProtectedRoute />            — будь-який авторизований користувач
// <ProtectedRoute role="user" /> — лише звичайні користувачі (адміна відправляє в /admin)
// <ProtectedRoute role="admin" /> — лише адміністратор
export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  return <Outlet />
}

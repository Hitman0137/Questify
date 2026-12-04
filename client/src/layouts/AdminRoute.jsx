import { Navigate, Outlet, useLocation } from 'react-router-dom'
import AuthLoadingScreen from '../components/AuthLoadingScreen'
import { useAuth } from '../hooks/useAuth'

export default function AdminRoute() {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AuthLoadingScreen />
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (user?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

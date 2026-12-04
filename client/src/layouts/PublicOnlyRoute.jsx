import { Navigate, Outlet } from 'react-router-dom'
import AuthLoadingScreen from '../components/AuthLoadingScreen'
import { useAuth } from '../hooks/useAuth'

export default function PublicOnlyRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return <AuthLoadingScreen />
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

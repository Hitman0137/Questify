import { Navigate, Outlet, useLocation } from 'react-router-dom'
import AuthLoadingScreen from '../components/AuthLoadingScreen'
import { useAuth } from '../hooks/useAuth'
import { getSafeRedirectPath } from '../utils/safeRedirect'

export default function PublicOnlyRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <AuthLoadingScreen />
  }

  if (status === 'authenticated') {
    const redirectTarget = getSafeRedirectPath(location.state?.from)
    return <Navigate to={redirectTarget} replace />
  }

  return <Outlet />
}

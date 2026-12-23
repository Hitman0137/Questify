import { Outlet, useLocation } from 'react-router-dom'
import FloatingObjects from '../components/FloatingObjects'
import ServerWakeBanner from '../components/ServerWakeBanner'
import Navbar from './Navbar'

// Layer order (back to front): background + grid (body) -> FloatingObjects (z-10) -> content (z-20) -> nav (z-30).
export default function TempLayout() {
  const location = useLocation()
  const isBattleRoute = /^\/missions\/[^/]+\/play\/?$/.test(location.pathname)

  return (
    <div className="min-h-screen flex flex-col relative">
      <FloatingObjects />
      <ServerWakeBanner />
      <Navbar />

      {/* Content sits directly on the black grid canvas with top clearance below nav */}
      <main
        className={
          isBattleRoute
            ? 'relative z-20 flex-1 w-full px-4 pt-2 pb-4'
            : 'relative z-20 flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 pt-gutter-lg pb-gutter-xl'
        }
      >
        <Outlet />
      </main>
    </div>
  )
}

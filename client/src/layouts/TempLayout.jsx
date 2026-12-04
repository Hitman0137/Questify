import { Outlet } from 'react-router-dom'
import FloatingObjects from '../components/FloatingObjects'
import Navbar from './Navbar'

// Layer order (back to front): background + grid (body) -> FloatingObjects (z-10) -> content (z-20) -> nav (z-30).
export default function TempLayout() {
  return (
    <div className="min-h-screen flex flex-col relative">
      <FloatingObjects />
      <Navbar />

      {/* Content sits directly on the black grid canvas with top clearance below nav */}
      <main className="relative z-20 flex-1 max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-xl pb-gutter-xl">
        <Outlet />
      </main>
    </div>
  )
}

import { NavLink, Outlet } from 'react-router-dom'
import FloatingObjects from '../components/FloatingObjects'

// TEMPORARY Day 2 layout with floating text navigation (no bar, no border, no background).
// Layer order (back to front): background + grid (body) -> FloatingObjects (z-10) -> content (z-20) -> nav (z-30).
// The real Game HUD Navbar will replace this on Day 6.
export default function TempLayout() {
  const linkClass = ({ isActive }) =>
    `nav-link-glow ${
      isActive ? 'nav-link-active underline underline-offset-4' : 'text-text-secondary hover:text-neon-cyan'
    }`

  return (
    <div className="min-h-screen flex flex-col relative">
      <FloatingObjects />

      {/* Floating navigation text only — sits above background & floating objects */}
      <nav
        aria-label="Temporary Navigation"
        className="relative z-30 max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-lg pb-gutter-md flex flex-wrap items-center gap-gutter-md font-label text-xs"
      >
        <span className="text-neon-cyan font-bold mr-gutter-sm drop-shadow-[0_0_8px_rgba(34,211,238,0.65)]">
          QUESTIFY (TEMP NAV)
        </span>
        <NavLink to="/dashboard" className={linkClass}>
          Hero HQ
        </NavLink>
        <NavLink to="/learning-path" className={linkClass}>
          World Map
        </NavLink>
        <NavLink to="/missions/1" className={linkClass}>
          Quest Arena
        </NavLink>
        <NavLink to="/ai-assistant" className={linkClass}>
          AI Guide
        </NavLink>
        <NavLink to="/login" className={linkClass}>
          Login
        </NavLink>
        <NavLink to="/register" className={linkClass}>
          Register
        </NavLink>
        {/* TEMPORARY route link — remove when ThemePreview is removed */}
        <NavLink
          to="/theme-preview"
          className={({ isActive }) =>
            `ml-auto nav-link-glow ${
              isActive
                ? 'text-neon-gold underline underline-offset-4 drop-shadow-[0_0_10px_rgba(255,185,95,0.8)]'
                : 'text-neon-gold hover:underline'
            }`
          }
        >
          Theme Preview
        </NavLink>
      </nav>

      {/* Content sits directly on the black grid canvas with top clearance below nav */}
      <main className="relative z-20 flex-1 max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-xl pb-gutter-xl">
        <Outlet />
      </main>
    </div>
  )
}

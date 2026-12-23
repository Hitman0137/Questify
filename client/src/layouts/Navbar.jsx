import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getXpDisplayProgress, XP_PER_LEVEL } from '../utils/xpDisplay'

export default function Navbar() {
  const { status, user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [openPath, setOpenPath] = useState(null)

  const menuOpen = openPath === location.pathname

  const linkClass = ({ isActive }) =>
    `nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm ${
      isActive ? 'nav-link-active underline underline-offset-4' : 'text-text-secondary hover:text-neon-cyan'
    }`

  const handleLogout = () => {
    setOpenPath(null)
    logout()
    navigate('/login', { replace: true })
  }

  const heroName = user?.displayName || user?.username || 'Hero'
  const level = user?.level ?? 1
  const { totalXp, xpInLevel, xpPercent } = getXpDisplayProgress(user?.xp)
  const streak = Math.max(0, Number(user?.streak) || 0)

  const renderLinks = () => (
    <>
      {status === 'authenticated' && (
        <>
          <NavLink to="/dashboard" className={linkClass}>
            Hero HQ
          </NavLink>
          <NavLink to="/learning-path" className={linkClass}>
            World Map
          </NavLink>
          <NavLink
            to="/quest-arena"
            className={({ isActive }) =>
              linkClass({
                isActive: isActive || location.pathname.startsWith('/missions/'),
              })
            }
          >
            Quest Arena
          </NavLink>
          <NavLink to="/ai-assistant" className={linkClass}>
            AI Guide
          </NavLink>
          <NavLink to="/profile" className={linkClass}>
            Profile
          </NavLink>

          {/* Player HUD (display only) */}
          <div
            aria-label="Hero status"
            className="flex flex-wrap items-center gap-gutter-sm text-[11px] font-label"
          >
            <span className="text-text-primary">{heroName}</span>
            <span className="text-neon-gold">LV {level}</span>
            <span className="inline-flex items-center gap-1.5" title={`${xpInLevel}/${XP_PER_LEVEL} XP`}>
              <span className="xp-bar-track w-16 h-1.5 inline-block" aria-hidden="true">
                <span className="xp-bar-fill block h-full" style={{ width: `${xpPercent}%` }} />
              </span>
              <span className="text-neon-cyan tabular-nums">{totalXp} XP</span>
            </span>
            <span className="text-neon-gold tabular-nums" title="Daily streak">
              <span aria-hidden="true">🔥</span> {streak}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="nav-link-glow text-text-secondary hover:text-neon-crimson cursor-pointer bg-transparent border-0 p-0 font-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm"
          >
            Logout
          </button>
        </>
      )}

      {status === 'unauthenticated' && (
        <>
          <NavLink to="/login" className={linkClass}>
            Login
          </NavLink>
          <NavLink to="/register" className={linkClass}>
            Register
          </NavLink>
        </>
      )}

      {import.meta.env.DEV && (
        <NavLink
          to="/theme-preview"
          className={({ isActive }) =>
            `nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm ${
              isActive
                ? 'text-neon-gold underline underline-offset-4 drop-shadow-[0_0_10px_rgba(255,185,95,0.8)]'
                : 'text-neon-gold hover:underline'
            }`
          }
        >
          Theme Preview
        </NavLink>
      )}
    </>
  )

  return (
    <header className="relative z-30 max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-lg pb-gutter-md">
      {/* Floating text navigation only — no bar, background, border, or shadow */}
      <nav aria-label="Main Navigation" className="font-label text-xs">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <Link
              to={status === 'authenticated' ? '/dashboard' : '/'}
              className="font-headline text-base min-[400px]:text-lg sm:text-2xl font-bold tracking-wider text-neon-cyan mr-gutter-sm drop-shadow-[0_0_12px_rgba(34,211,238,0.85)] hover:brightness-110 transition-[filter] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm"
            >
              QUESTIFY
            </Link>

            <div className="hidden md:flex flex-wrap items-center gap-gutter-md">
              {renderLinks()}
            </div>
          </div>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setOpenPath(menuOpen ? null : location.pathname)}
            className="md:hidden nav-link-glow text-neon-cyan cursor-pointer bg-transparent border-0 p-0 font-label text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {menuOpen && (
          <div
            id="mobile-nav-menu"
            className="md:hidden mt-gutter-sm flex flex-col items-start gap-gutter-sm"
          >
            {renderLinks()}
          </div>
        )}
      </nav>
    </header>
  )
}

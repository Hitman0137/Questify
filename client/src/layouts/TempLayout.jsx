import { Link, Outlet } from 'react-router-dom'

// TEMPORARY Day 2 layout with plain nav links.
// The real Game HUD Navbar will replace this on Day 6.
export default function TempLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-outline-variant bg-surface-low px-gutter-lg py-gutter-md">
        <nav className="max-w-7xl mx-auto flex flex-wrap items-center gap-gutter-md font-label text-xs">
          <span className="text-neon-cyan font-bold mr-gutter-sm">QUESTIFY (TEMP NAV)</span>
          <Link to="/dashboard" className="text-text-secondary hover:text-neon-cyan">
            Hero HQ
          </Link>
          <Link to="/learning-path" className="text-text-secondary hover:text-neon-cyan">
            World Map
          </Link>
          <Link to="/missions/1" className="text-text-secondary hover:text-neon-cyan">
            Quest Arena
          </Link>
          <Link to="/ai-assistant" className="text-text-secondary hover:text-neon-cyan">
            AI Guide
          </Link>
          <Link to="/login" className="text-text-secondary hover:text-neon-cyan">
            Login
          </Link>
          <Link to="/register" className="text-text-secondary hover:text-neon-cyan">
            Register
          </Link>
          {/* TEMPORARY route link — remove when ThemePreview is removed */}
          <Link to="/theme-preview" className="text-neon-gold hover:underline ml-auto">
            Theme Preview
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-xl">
        <Outlet />
      </main>
    </div>
  )
}

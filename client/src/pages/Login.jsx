import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import FormMessage from '../components/FormMessage'
import GameButton from '../components/GameButton'
import GameInput from '../components/GameInput'
import { LOGIN_ERROR_MESSAGES, validateLoginForm } from '../utils/authValidation'

export default function Login() {
  const location = useLocation()
  // TODO (Day 7): After real login succeeds, navigate to location.state?.from?.pathname || '/dashboard'
  const returnTo = location.state?.from?.pathname

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [statusMessage, setStatusMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Placeholder for Day 7 API integration (do NOT call /api/auth/login on Day 6)
  async function submitLogin() {
    void LOGIN_ERROR_MESSAGES
    setStatusMessage({
      type: 'info',
      text: 'Connected to the server on Day 7',
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setStatusMessage(null)

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await submitLogin()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="login-heading"
      className="min-h-[70vh] flex items-center justify-center py-gutter-lg"
    >
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 gap-gutter-xl items-center">
        {/* CSS/SVG Arcade Crest */}
        <div className="md:col-span-2 flex flex-col items-center md:items-start text-center md:text-left space-y-gutter-md">
          <div
            aria-hidden="true"
            className="w-20 h-20 rounded-xl bg-surface-low border-2 border-neon-cyan/60 flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.28)]"
          >
            <svg viewBox="0 0 48 48" className="w-11 h-11 text-neon-cyan" fill="none">
              <path
                d="M24 6L39 14.5V33.5L24 42L9 33.5V14.5L24 6Z"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                d="M19 20L24 15L29 20M19 28L24 33L29 28M16 24H32"
                stroke="#4EDEA3"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="font-label text-xs uppercase tracking-widest text-neon-cyan">
            Neon Arcade JavaScript RPG
          </p>
          <h1
            id="login-heading"
            className="font-headline text-3xl sm:text-4xl text-text-primary drop-shadow-[0_0_14px_rgba(34,211,238,0.28)]"
          >
            Enter the Arena
          </h1>
          <p className="font-body text-sm text-text-secondary max-w-xs">
            Resume your JavaScript Quests, defeat Boss Battles, and climb the Arena Rankings.
          </p>
          {returnTo && (
            <p className="font-label text-[11px] text-neon-gold">
              Sign in to continue to {returnTo}
            </p>
          )}
        </div>

        {/* Floating Login Card */}
        <div className="md:col-span-3 arcade-card p-gutter-lg sm:p-gutter-xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-gutter-md">
            <FormMessage type={statusMessage?.type} message={statusMessage?.text} />

            <GameInput
              name="email"
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@questify.dev"
              autoComplete="email"
              required
              error={fieldErrors.email}
            />

            <GameInput
              name="password"
              type="password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              showPasswordToggle
              error={fieldErrors.password}
            />

            <GameButton
              type="submit"
              loading={isSubmitting}
              loadingText="Connecting..."
              className="w-full mt-2"
            >
              Launch Into Hero HQ
            </GameButton>

            <p className="font-body text-xs text-text-muted text-center pt-1">
              New hero?{' '}
              <Link
                to="/register"
                className="text-neon-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm"
              >
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  )
}

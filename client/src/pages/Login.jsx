import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import FormMessage from '../components/FormMessage'
import GameButton from '../components/GameButton'
import GameInput from '../components/GameInput'
import { useWarpNavigate } from '../game/transition/useWarpNavigate'
import { useAuth } from '../hooks/useAuth'
import { SESSION_ENDED_KEY } from '../services/api'
import { login as loginRequest } from '../services/authService'
import { parseAuthError } from '../utils/authError'
import { validateLoginForm } from '../utils/authValidation'
import { getSafeRedirectPath } from '../utils/safeRedirect'

function getInitialLoginMessage(locationState) {
  if (locationState?.infoMessage) {
    return { type: 'info', text: locationState.infoMessage }
  }
  if (sessionStorage.getItem(SESSION_ENDED_KEY) === '1') {
    sessionStorage.removeItem(SESSION_ENDED_KEY)
    return { type: 'info', text: 'Your session ended. Please log in again.' }
  }
  return null
}

export default function Login() {
  const location = useLocation()
  const warpNavigate = useWarpNavigate()
  const { login } = useAuth()

  const redirectTarget = getSafeRedirectPath(location.state?.from)
  const returnHint = redirectTarget !== '/dashboard' ? redirectTarget : null

  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const bannerRef = useRef(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [statusMessage, setStatusMessage] = useState(() =>
    getInitialLoginMessage(location.state)
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const focusFirstLoginError = (errors) => {
    if (errors.email) {
      emailRef.current?.focus()
    } else if (errors.password) {
      passwordRef.current?.focus()
    } else {
      requestAnimationFrame(() => bannerRef.current?.focus())
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setStatusMessage(null)

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      focusFirstLoginError(errors)
      return
    }

    setIsSubmitting(true)
    try {
      const data = await loginRequest(email, password)
      await login(data.token)
      warpNavigate(redirectTarget, { replace: true, world: 'w1' })
    } catch (err) {
      const parsed = parseAuthError(err)
      if (parsed.clearPassword) {
        setPassword('')
      }
      setFieldErrors(parsed.fieldErrors)
      if (parsed.banner) {
        setStatusMessage({ type: 'error', text: parsed.banner })
      }
      focusFirstLoginError(parsed.fieldErrors)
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
          {returnHint && (
            <p className="font-label text-[11px] text-neon-gold">
              Sign in to continue to {returnHint}
            </p>
          )}
        </div>

        {/* Floating Login Card */}
        <div className="md:col-span-3 arcade-card p-gutter-lg sm:p-gutter-xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-gutter-md">
            <FormMessage ref={bannerRef} type={statusMessage?.type} message={statusMessage?.text} />

            <GameInput
              ref={emailRef}
              name="email"
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@questify.dev"
              autoComplete="email"
              required
              disabled={isSubmitting}
              error={fieldErrors.email}
            />

            <GameInput
              ref={passwordRef}
              name="password"
              type="password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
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

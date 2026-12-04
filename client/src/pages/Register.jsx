import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FormMessage from '../components/FormMessage'
import GameButton from '../components/GameButton'
import GameInput from '../components/GameInput'
import { useAuth } from '../hooks/useAuth'
import { login as loginRequest, register as registerRequest } from '../services/authService'
import { parseAuthError } from '../utils/authError'
import {
  getPasswordStrength,
  getUtf8ByteLength,
  validateRegisterForm,
} from '../utils/authValidation'

// COSMETIC ONLY: kept in local component state; never stored or sent to the API.
// Persisting an avatar choice would require a backend User schema update (not part of Day 6/7).
const HERO_AVATARS = [
  {
    id: 'cyber-knight',
    label: 'Cyber Knight',
    accent: 'text-neon-cyan border-neon-cyan',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <path d="M16 4L26 9V17C26 23 21.5 27 16 29C10.5 27 6 23 6 17V9L16 4Z" stroke="currentColor" strokeWidth="2" />
        <path d="M12 15H20M16 11V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'neon-mage',
    label: 'Neon Mage',
    accent: 'text-neon-magenta border-neon-magenta',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <path d="M16 4L21 15H11L16 4Z" stroke="currentColor" strokeWidth="2" />
        <circle cx="16" cy="22" r="5" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'code-ranger',
    label: 'Code Ranger',
    accent: 'text-neon-emerald border-neon-emerald',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <path d="M11 10L6 16L11 22M21 10L26 16L21 22M18 8L14 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'pixel-rogue',
    label: 'Pixel Rogue',
    accent: 'text-neon-gold border-neon-gold',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <path d="M7 18L16 6L25 18L16 26L7 18Z" stroke="currentColor" strokeWidth="2" />
        <circle cx="16" cy="17" r="2.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'synth-paladin',
    label: 'Synth Paladin',
    accent: 'text-primary-glow border-primary-glow',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <rect x="7" y="7" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" />
        <path d="M16 11V21M11 16H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'data-druid',
    label: 'Data Druid',
    accent: 'text-neon-crimson border-neon-crimson',
    svg: (
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <circle cx="16" cy="16" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M16 10V22M11 15L16 10L21 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
]

export default function Register() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const usernameRef = useRef(null)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const confirmPasswordRef = useRef(null)
  const bannerRef = useRef(null)

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [selectedAvatar, setSelectedAvatar] = useState(HERO_AVATARS[0].id)
  const [fieldErrors, setFieldErrors] = useState({})
  const [statusMessage, setStatusMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const strength = getPasswordStrength(password)
  const passwordBytes = getUtf8ByteLength(password)

  const focusFirstRegisterError = (errors) => {
    if (errors.username) {
      usernameRef.current?.focus()
    } else if (errors.email) {
      emailRef.current?.focus()
    } else if (errors.password) {
      passwordRef.current?.focus()
    } else if (errors.confirmPassword) {
      confirmPasswordRef.current?.focus()
    } else {
      requestAnimationFrame(() => bannerRef.current?.focus())
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setStatusMessage(null)

    const errors = validateRegisterForm({
      username,
      email,
      password,
      confirmPassword,
    })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      focusFirstRegisterError(errors)
      return
    }

    setIsSubmitting(true)
    try {
      await registerRequest(username, email, password)
      try {
        const loginData = await loginRequest(email, password)
        await login(loginData.token)
        navigate('/dashboard', { replace: true })
      } catch {
        navigate('/login', {
          replace: true,
          state: { infoMessage: 'Hero created! Please log in.' },
        })
      }
    } catch (err) {
      const parsed = parseAuthError(err)
      setFieldErrors(parsed.fieldErrors)
      if (parsed.banner) {
        setStatusMessage({ type: 'error', text: parsed.banner })
      }
      focusFirstRegisterError(parsed.fieldErrors)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="register-heading"
      className="min-h-[75vh] flex items-center justify-center py-gutter-lg"
    >
      <div className="w-full max-w-xl space-y-gutter-lg">
        <div className="text-center space-y-2">
          <p className="font-label text-xs uppercase tracking-widest text-neon-emerald">
            Forge Your Coding Hero
          </p>
          <h1
            id="register-heading"
            className="font-headline text-3xl sm:text-4xl text-text-primary drop-shadow-[0_0_14px_rgba(34,211,238,0.28)]"
          >
            Create Your Hero
          </h1>
          <p className="font-body text-sm text-text-secondary">
            Start Quest 1: Variables &amp; Data Types at Level 1.
          </p>
        </div>

        <div className="arcade-card p-gutter-lg sm:p-gutter-xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-gutter-md">
            <FormMessage ref={bannerRef} type={statusMessage?.type} message={statusMessage?.text} />

            {/* Cosmetic Hero Avatar Picker (local state only) */}
            <div className="space-y-2">
              <span className="block font-label text-xs uppercase tracking-wide text-text-secondary">
                Choose Hero Emblem (Preview)
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Hero emblem">
                {HERO_AVATARS.map((avatar) => {
                  const isSelected = selectedAvatar === avatar.id
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={avatar.label}
                      disabled={isSubmitting}
                      onClick={() => setSelectedAvatar(avatar.id)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-md border-2 bg-surface-low transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSelected
                          ? `${avatar.accent} shadow-[0_0_14px_rgba(34,211,238,0.25)]`
                          : 'border-outline-variant text-text-muted hover:text-text-primary hover:border-neon-cyan/50'
                      }`}
                    >
                      {avatar.svg}
                    </button>
                  )
                })}
              </div>
            </div>

            <GameInput
              ref={usernameRef}
              name="username"
              type="text"
              label="Hero Name (Username)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="CyberNova"
              autoComplete="username"
              required
              disabled={isSubmitting}
              hint={`3–30 characters: letters, numbers, underscores only (${username.trim().length}/30)`}
              error={fieldErrors.username}
            />

            <GameInput
              ref={emailRef}
              name="email"
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nova@questify.dev"
              autoComplete="email"
              required
              disabled={isSubmitting}
              hint="Normalized to lowercase for sign-in."
              error={fieldErrors.email}
            />

            <div className="space-y-2">
              <GameInput
                ref={passwordRef}
                name="password"
                type="password"
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                showPasswordToggle
                hint={`8–72 bytes, not whitespace only (${passwordBytes}/72 bytes)`}
                error={fieldErrors.password}
              />

              {/* CSS-only Password Strength Meter */}
              <div className="space-y-1" aria-live="polite">
                <div className="flex items-center justify-between font-label text-[11px] text-text-muted">
                  <span>Strength</span>
                  <span>{strength.label}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${strength.barClass}`}
                  />
                </div>
              </div>
            </div>

            <GameInput
              ref={confirmPasswordRef}
              name="confirmPassword"
              type="password"
              label="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              showPasswordToggle
              hint={
                confirmPassword && confirmPassword === password
                  ? 'Passwords match.'
                  : 'Must match your password exactly.'
              }
              error={fieldErrors.confirmPassword}
            />

            <GameButton
              type="submit"
              loading={isSubmitting}
              loadingText="Forging Hero..."
              className="w-full mt-2"
            >
              Start My Quest (Lv 1)
            </GameButton>

            <p className="font-body text-xs text-text-muted text-center pt-1">
              Already registered?{' '}
              <Link
                to="/login"
                className="text-neon-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded-sm"
              >
                Enter the Arena
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  )
}

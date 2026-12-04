import { useId, useState } from 'react'

export default function GameInput({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  hint,
  required = false,
  disabled = false,
  showPasswordToggle = false,
  className = '',
  ref,
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const [showPassword, setShowPassword] = useState(false)

  const resolvedType =
    showPasswordToggle && type === 'password' ? (showPassword ? 'text' : 'password') : type

  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={inputId}
        className="block font-label text-xs tracking-wide uppercase text-text-secondary"
      >
        {label}
        {required && (
          <span className="text-neon-cyan ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          name={name}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`w-full rounded-md bg-surface-low border-2 px-3.5 py-2.5 font-body text-sm text-text-primary placeholder:text-text-muted/70 transition-colors focus:outline-none focus:ring-2 focus:ring-neon-cyan/70 focus:border-neon-cyan disabled:opacity-50 disabled:cursor-not-allowed ${
            showPasswordToggle && type === 'password' ? 'pr-20' : ''
          } ${
            error
              ? 'border-neon-crimson focus:border-neon-crimson focus:ring-neon-crimson/60'
              : 'border-outline-variant hover:border-neon-cyan/60'
          }`}
        />

        {showPasswordToggle && type === 'password' && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            disabled={disabled}
            className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-sm font-label text-[11px] uppercase text-neon-cyan hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      {hint && (
        <p id={hintId} className="font-body text-xs text-text-muted">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} role="alert" className="font-body text-xs text-error">
          {error}
        </p>
      )}
    </div>
  )
}

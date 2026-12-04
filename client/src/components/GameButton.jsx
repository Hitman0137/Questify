export default function GameButton({
  type = 'button',
  variant = 'primary',
  loading = false,
  loadingText = 'Loading...',
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  const isDisabled = disabled || loading

  const variantClasses =
    variant === 'secondary'
      ? 'rounded-md bg-surface-high border-2 border-outline-variant font-label text-xs uppercase tracking-wider text-text-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors'
      : 'arcade-btn bg-primary text-on-primary text-xs uppercase tracking-wider hover:brightness-110'

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 px-5 py-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${className}`}
      {...rest}
    >
      {loading ? loadingText : children}
    </button>
  )
}

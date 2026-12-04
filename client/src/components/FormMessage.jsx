const STYLES = {
  error: 'border-neon-crimson/80 bg-error-container/30 text-error',
  success: 'border-neon-emerald/70 bg-secondary-container/20 text-neon-emerald',
  info: 'border-neon-cyan/70 bg-surface-high/90 text-neon-cyan',
}

export default function FormMessage({ type = 'info', message, children, className = '', ref }) {
  const content = children ?? message
  if (!content) {
    return null
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={type === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-3.5 py-2.5 font-body text-xs sm:text-sm focus:outline-none ${
        STYLES[type] || STYLES.info
      } ${className}`}
    >
      {content}
    </div>
  )
}

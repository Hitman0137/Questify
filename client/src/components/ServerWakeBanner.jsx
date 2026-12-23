import { useEffect, useState } from 'react'
import { pingHealth, subscribeServerWake } from '../services/api'

export default function ServerWakeBanner() {
  const [wakeState, setWakeState] = useState({ wakingUp: false, timedOut: false })
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    return subscribeServerWake(setWakeState)
  }, [])

  if (!wakeState.wakingUp && !wakeState.timedOut) {
    return null
  }

  const handleRetry = async () => {
    if (retrying) return
    setRetrying(true)
    try {
      await pingHealth()
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-40 max-w-7xl w-full mx-auto px-gutter-lg pt-gutter-sm"
    >
      <div className="rounded-md border border-neon-cyan/60 bg-surface-high/95 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-text-primary shadow-[0_0_16px_rgba(34,211,238,0.18)]">
        <span className="font-body">
          {wakeState.timedOut
            ? 'The server took too long to respond. Click Retry to try waking it again.'
            : 'Waking up the server, this can take up to a minute on the first visit'}
        </span>
        {wakeState.timedOut && (
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="arcade-btn bg-primary text-on-primary text-[11px] uppercase px-3 py-1.5 cursor-pointer disabled:opacity-50"
          >
            {retrying ? 'Retrying...' : 'Retry'}
          </button>
        )}
      </div>
    </div>
  )
}

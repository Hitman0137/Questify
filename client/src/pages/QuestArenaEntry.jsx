import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getWorlds } from '../services/worldService'
import { parseAuthError } from '../utils/authError'
import { resolveQuestArenaTarget } from '../utils/missionUtils'

export default function QuestArenaEntry() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function resolveTarget() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const data = await getWorlds()
        if (cancelled) return
        navigate(resolveQuestArenaTarget(data), { replace: true })
      } catch (err) {
        if (cancelled) return
        const parsed = parseAuthError(err)
        setErrorMessage(parsed.banner || 'Unable to find your active quest. Please try again.')
        setStatus('error')
      }
    }

    resolveTarget()

    return () => {
      cancelled = true
    }
  }, [navigate, reloadCount])

  if (status === 'error') {
    return (
      <section
        aria-labelledby="quest-arena-entry-error"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Quest Arena Unavailable
        </p>
        <h1 id="quest-arena-entry-error" className="font-headline text-2xl text-text-primary">
          Could not open your current quest
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Retry
          </button>
          <Link
            to="/learning-path"
            className="font-label text-xs uppercase tracking-wider px-4 py-2.5 rounded-md border border-neon-cyan/60 text-neon-cyan hover:bg-neon-cyan/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label="Entering Quest Arena"
      role="status"
      aria-live="polite"
      className="min-h-[40vh] flex items-center justify-center"
    >
      <p className="font-label text-xs uppercase tracking-widest text-neon-cyan animate-pulse motion-reduce:animate-none">
        Entering Quest Arena...
      </p>
    </section>
  )
}

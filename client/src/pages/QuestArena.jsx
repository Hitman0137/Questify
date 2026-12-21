import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import MissionDetailView from '../components/MissionDetailView'
import { getMission } from '../services/missionService'
import { parseAuthError } from '../utils/authError'
import { classifyMissionError } from '../utils/missionUtils'

export default function QuestArena() {
  const { id } = useParams()
  const [mission, setMission] = useState(null)
  const [status, setStatus] = useState('loading')
  const [loadedId, setLoadedId] = useState(null)
  const [errorKind, setErrorKind] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadMission() {
      setStatus('loading')
      setMission(null)
      setErrorKind(null)
      setErrorMessage('')

      try {
        const data = await getMission(id)
        if (cancelled) return
        setMission(data?.mission || null)
        setLoadedId(id)
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        const { kind } = classifyMissionError(err)
        setErrorKind(kind)

        if (kind === 'network' || kind === 'unknown') {
          const parsed = parseAuthError(err)
          setErrorMessage(parsed.banner || 'Unable to load this quest. Please try again.')
        }

        setLoadedId(id)
        setStatus('error')
      }
    }

    loadMission()

    return () => {
      cancelled = true
    }
  }, [id, reloadCount])

  if (status === 'loading' || loadedId !== id) {
    return (
      <section
        aria-label="Loading Quest"
        role="status"
        aria-live="polite"
        className="space-y-gutter-lg"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-cyan animate-pulse motion-reduce:animate-none">
          Loading Quest Arena...
        </p>
        <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
        <div className="arcade-card p-gutter-lg h-44 animate-pulse motion-reduce:animate-none" />
      </section>
    )
  }

  if (status === 'error' && errorKind === 'locked') {
    return (
      <section
        aria-labelledby="quest-locked-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-crimson">
          Access Denied
        </p>
        <h1 id="quest-locked-heading" className="font-headline text-3xl text-text-primary">
          Quest locked
        </h1>
        <p className="font-body text-sm text-text-secondary">
          Complete the previous quest to unlock this one.
        </p>
        <div>
          <Link
            to="/learning-path"
            className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error' && (errorKind === 'notFound' || errorKind === 'invalid')) {
    return (
      <section
        aria-labelledby="quest-missing-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
          {errorKind === 'invalid' ? 'Invalid Quest ID' : 'Not Found'}
        </p>
        <h1 id="quest-missing-heading" className="font-headline text-3xl text-text-primary">
          {errorKind === 'invalid' ? 'Invalid quest link' : 'Quest not found'}
        </h1>
        <p className="font-body text-sm text-text-secondary">
          {errorKind === 'invalid'
            ? 'This quest address is not valid. Choose a quest from the World Map.'
            : 'We could not find that quest. Return to the World Map to pick an available quest.'}
        </p>
        <div>
          <Link
            to="/learning-path"
            className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section
        aria-labelledby="quest-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Arena Load Failed
        </p>
        <h1 id="quest-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to enter Quest Arena
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div>
          <button
            type="button"
            onClick={handleRetry}
            className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  return <MissionDetailView mission={mission} />
}

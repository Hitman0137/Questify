import { useCallback, useEffect, useState } from 'react'
import WorldMapView from '../components/WorldMapView'
import { getWorlds } from '../services/worldService'
import { parseAuthError } from '../utils/authError'

export default function WorldMap() {
  const [worlds, setWorlds] = useState([])
  const [finalProjectUnlocked, setFinalProjectUnlocked] = useState(false)
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadWorlds() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const data = await getWorlds()
        if (cancelled) return
        setWorlds(Array.isArray(data?.worlds) ? data.worlds : [])
        setFinalProjectUnlocked(Boolean(data?.finalProjectUnlocked))
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        const parsed = parseAuthError(err)
        setErrorMessage(parsed.banner || 'Unable to load the World Map. Please try again.')
        setStatus('error')
      }
    }

    loadWorlds()

    return () => {
      cancelled = true
    }
  }, [reloadCount])

  if (status === 'loading') {
    return (
      <section aria-label="Loading World Map" role="status" aria-live="polite" className="space-y-gutter-lg">
        <p className="font-label text-xs uppercase tracking-widest text-neon-cyan animate-pulse motion-reduce:animate-none">
          Loading World Map...
        </p>
        <div className="arcade-card p-gutter-lg h-24 animate-pulse motion-reduce:animate-none" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
          <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
          <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
        </div>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section aria-label="World Map Error" className="arcade-card p-gutter-xl text-center space-y-gutter-md">
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Map Load Failed
        </p>
        <p className="font-body text-sm text-text-primary">{errorMessage}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
        >
          Retry
        </button>
      </section>
    )
  }

  if (worlds.length === 0) {
    return (
      <section aria-label="Empty World Map" className="arcade-card p-gutter-xl text-center space-y-2">
        <h1 className="font-headline text-2xl text-text-primary">World Map</h1>
        <p className="font-body text-sm text-text-secondary">
          No Worlds or Quests found in this realm.
        </p>
      </section>
    )
  }

  return <WorldMapView worlds={worlds} finalProjectUnlocked={finalProjectUnlocked} />
}

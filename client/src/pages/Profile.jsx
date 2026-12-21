import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getMyProgress } from '../services/missionService'
import { parseAuthError } from '../utils/authError'
import {
  buildTrophyList,
  buildWorldProgressItems,
  computeXpBarPercent,
} from '../utils/profileUtils'

export default function Profile() {
  const { user, status: authStatus } = useAuth()
  const [progress, setProgress] = useState(null)
  const [loadStatus, setLoadStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined
    let cancelled = false

    async function load() {
      setLoadStatus('loading')
      setErrorMessage('')
      try {
        const data = await getMyProgress()
        if (cancelled) return
        setProgress(data || null)
        setLoadStatus('ready')
      } catch (err) {
        if (cancelled) return
        const parsed = parseAuthError(err)
        setErrorMessage(parsed.banner || 'Unable to load your profile. Please try again.')
        setLoadStatus('error')
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [authStatus, reloadCount])

  if (authStatus === 'loading' || loadStatus === 'loading') {
    return (
      <section aria-label="Loading Profile" role="status" aria-live="polite" className="space-y-gutter-lg">
        <div className="arcade-card p-gutter-lg h-32 animate-pulse motion-reduce:animate-none" />
        <div className="arcade-card p-gutter-lg h-48 animate-pulse motion-reduce:animate-none" />
      </section>
    )
  }

  if (loadStatus === 'error') {
    return (
      <section
        aria-labelledby="profile-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Load Failed
        </p>
        <h1 id="profile-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to load Profile
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div>
          <button
            type="button"
            onClick={handleRetry}
            className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  const level = progress?.level ?? 1
  const totalXp = progress?.totalXp ?? 0
  const xpIntoLevel = progress?.xpIntoLevel ?? 0
  const xpForNextLevel = progress?.xpForNextLevel ?? 40
  const xpPercent = computeXpBarPercent(xpIntoLevel, xpForNextLevel)
  const clears = progress?.clears ?? 0
  const totalMissions = progress?.totalMissions ?? 0
  const trophies = buildTrophyList(progress?.trophies)
  const worldsProgress = buildWorldProgressItems(progress?.worldsProgress)

  return (
    <section aria-labelledby="profile-heading" className="space-y-gutter-xl">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 font-label text-xs uppercase tracking-wider text-neon-cyan nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded"
        >
          <span aria-hidden="true">&larr;</span> Back to Hero HQ
        </Link>
      </div>

      <header className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-label text-xs uppercase tracking-widest text-neon-cyan">
              Hero Profile
            </p>
            <h1 id="profile-heading" className="font-headline text-3xl sm:text-4xl text-text-primary">
              {user?.username || 'Hero'}
            </h1>
            <p className="font-body text-sm text-text-secondary">{user?.email || 'No email on file'}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Level</p>
              <p className="font-label text-base text-neon-gold tabular-nums">LV {level}</p>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Total XP</p>
              <p className="font-label text-base text-neon-cyan tabular-nums">{totalXp}</p>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Cleared</p>
              <p className="font-label text-base text-neon-emerald tabular-nums">
                {clears} / {totalMissions}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-label text-xs">
            <span className="text-text-secondary">Level {level} Progress</span>
            <span className="text-neon-cyan tabular-nums">
              {xpIntoLevel} / {xpForNextLevel} XP
            </span>
          </div>
          <div
            className="xp-bar-track h-2.5 w-full"
            role="progressbar"
            aria-valuenow={xpIntoLevel}
            aria-valuemin={0}
            aria-valuemax={xpForNextLevel}
            aria-label="Level XP progress"
          >
            <div
              className="xp-bar-fill h-full motion-reduce:transition-none"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </header>

      <section aria-labelledby="profile-trophies-heading" className="arcade-card p-gutter-lg space-y-gutter-md">
        <h2 id="profile-trophies-heading" className="font-headline text-2xl text-text-primary">
          Trophies
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {trophies.map((trophy) => (
            <div
              key={trophy.id}
              className={`rounded-md border p-3.5 space-y-1 ${
                trophy.unlocked
                  ? 'border-neon-gold/70 bg-surface-low text-neon-gold'
                  : 'border-outline-variant bg-surface-lowest text-text-muted opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-label text-xs">
                  <span aria-hidden="true">{trophy.unlocked ? '🏆 ' : '🔒 '}</span>
                  {trophy.title}
                </p>
                <span className="font-label text-[10px] uppercase">
                  {trophy.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <p className="font-body text-xs text-text-secondary">{trophy.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="profile-worlds-heading" className="arcade-card p-gutter-lg space-y-gutter-md">
        <h2 id="profile-worlds-heading" className="font-headline text-2xl text-text-primary">
          Progress per World
        </h2>
        {worldsProgress.length === 0 ? (
          <p className="font-body text-sm text-text-secondary">No world progress recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {worldsProgress.map((w) => (
              <li
                key={w._id}
                className="rounded-md bg-surface-low border border-outline-variant/70 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-headline text-lg text-text-primary">{w.name}</span>
                  <div className="flex items-center gap-3 font-label text-xs">
                    <span className={w.unlocked ? 'text-neon-cyan' : 'text-text-muted'}>
                      {w.unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                    <span className="text-neon-gold tabular-nums">
                      {w.completed} / {w.total}
                    </span>
                  </div>
                </div>
                <div
                  className="xp-bar-track h-2 w-full"
                  role="progressbar"
                  aria-valuenow={w.completed}
                  aria-valuemin={0}
                  aria-valuemax={w.total}
                  aria-label={`${w.name} progress`}
                >
                  <div
                    className="xp-bar-fill h-full motion-reduce:transition-none"
                    style={{ width: `${w.percent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}

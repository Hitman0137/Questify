import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getMyProgress } from '../services/missionService'
import { parseAuthError } from '../utils/authError'
import {
  buildTrophyList,
  computeXpBarPercent,
  resolveContinueQuestTarget,
} from '../utils/profileUtils'

export default function HeroHQ() {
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
        setErrorMessage(parsed.banner || 'Unable to load Hero HQ progress. Please try again.')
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
      <section aria-label="Loading Hero HQ" role="status" aria-live="polite" className="space-y-gutter-lg">
        <div className="arcade-card p-gutter-lg h-28 animate-pulse motion-reduce:animate-none" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <div className="arcade-card p-gutter-lg h-44 animate-pulse motion-reduce:animate-none" />
          <div className="arcade-card p-gutter-lg h-44 animate-pulse motion-reduce:animate-none" />
        </div>
      </section>
    )
  }

  if (loadStatus === 'error') {
    return (
      <section
        aria-labelledby="hero-hq-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Telemetry Offline
        </p>
        <h1 id="hero-hq-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to load Hero HQ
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

  const heroName = user?.displayName || user?.username || 'Hero'
  const level = progress?.level ?? 1
  const totalXp = progress?.totalXp ?? 0
  const xpIntoLevel = progress?.xpIntoLevel ?? 0
  const xpForNextLevel = progress?.xpForNextLevel ?? 40
  const xpPercent = computeXpBarPercent(xpIntoLevel, xpForNextLevel)
  const clears = progress?.clears ?? 0
  const totalMissions = progress?.totalMissions ?? 0
  const nextQuest = progress?.nextQuest || null
  const trophies = buildTrophyList(progress?.trophies)
  const unlockedTrophyCount = trophies.filter((t) => t.unlocked).length
  const streak = Math.max(0, Number(user?.streak) || 0)
  const continueTarget = resolveContinueQuestTarget(nextQuest)

  return (
    <section aria-labelledby="hero-hq-heading" className="space-y-gutter-xl">
      <header className="arcade-card p-gutter-lg sm:p-gutter-xl flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-lg">
        <div className="space-y-2">
          <p className="font-label text-xs uppercase tracking-widest text-neon-cyan">
            Hero HQ — Command Center
          </p>
          <h1
            id="hero-hq-heading"
            className="font-headline text-3xl sm:text-4xl text-text-primary drop-shadow-[0_0_14px_rgba(34,211,238,0.28)]"
          >
            Welcome back, {heroName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-lg">
          <div className="space-y-1.5 min-w-[220px]">
            <div className="flex items-center justify-between font-label text-xs gap-3">
              <span className="text-neon-gold">LV {level}</span>
              <span className="text-neon-cyan tabular-nums">
                {xpIntoLevel} / {xpForNextLevel} XP ({totalXp} total)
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

          <div className="px-4 py-2 rounded-md bg-surface-low border border-neon-gold/50 text-center">
            <p className="font-label text-[10px] uppercase text-text-muted">Streak</p>
            <p className="font-label text-sm text-neon-gold tabular-nums">
              <span aria-hidden="true">🔥</span> {streak}d
            </p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
        <article className="arcade-card p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="space-y-2">
            <span className="font-label text-xs uppercase text-neon-cyan">
              Continue Quest
            </span>
            {nextQuest ? (
              <>
                {nextQuest.worldName && (
                  <p className="font-label text-[11px] text-neon-gold">{nextQuest.worldName}</p>
                )}
                <h2 className="font-headline text-2xl text-text-primary">{nextQuest.title}</h2>
                {nextQuest.gameName && (
                  <p className="font-body text-xs text-text-secondary">{nextQuest.gameName}</p>
                )}
              </>
            ) : totalMissions > 0 && clears >= totalMissions ? (
              <>
                <h2 className="font-headline text-2xl text-neon-emerald">All Quests Cleared!</h2>
                <p className="font-body text-sm text-text-secondary">
                  You have completed every published quest. Replay any mission from the World Map.
                </p>
              </>
            ) : (
              <>
                <h2 className="font-headline text-2xl text-text-primary">No Quests Available</h2>
                <p className="font-body text-sm text-text-secondary">
                  Check the World Map to view available quests.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={continueTarget}
              className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              {nextQuest ? 'Continue Quest' : 'Open World Map'}
            </Link>
            <Link
              to="/profile"
              className="inline-block font-label text-xs uppercase tracking-wider px-4 py-2.5 rounded-md border border-outline-variant text-text-secondary hover:border-neon-cyan hover:text-neon-cyan transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              View Profile
            </Link>
          </div>
        </article>

        <article className="arcade-card p-gutter-lg space-y-gutter-md">
          <h2 className="font-headline text-xl text-text-primary">Hero Stats</h2>
          <dl className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="rounded-md bg-surface-low border border-outline-variant p-3">
              <dt className="font-label text-[10px] text-text-muted uppercase">Cleared</dt>
              <dd className="font-label text-sm text-text-primary mt-1 tabular-nums">
                {clears} / {totalMissions}
              </dd>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant p-3">
              <dt className="font-label text-[10px] text-text-muted uppercase">Total XP</dt>
              <dd className="font-label text-sm text-neon-cyan mt-1 tabular-nums">{totalXp}</dd>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant p-3">
              <dt className="font-label text-[10px] text-text-muted uppercase">Trophies</dt>
              <dd className="font-label text-sm text-neon-gold mt-1 tabular-nums">
                {unlockedTrophyCount} / {trophies.length}
              </dd>
            </div>
          </dl>
          {clears === 0 && (
            <p className="font-body text-xs text-text-secondary">
              0 quests cleared yet — start your first quest to earn XP and unlock trophies.
            </p>
          )}
        </article>

        <article className="arcade-card p-gutter-lg space-y-gutter-md md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-xl text-text-primary">Trophy Shelf</h2>
            <Link
              to="/profile"
              className="font-label text-xs uppercase tracking-wider text-neon-cyan hover:underline"
            >
              All Stats &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {trophies.map((trophy) => (
              <div
                key={trophy.id}
                className={`rounded-md border px-3 py-2.5 space-y-1 ${
                  trophy.unlocked
                    ? 'border-neon-gold/70 bg-surface-low text-neon-gold'
                    : 'border-outline-variant bg-surface-lowest text-text-muted opacity-75'
                }`}
              >
                <p className="font-label text-xs">
                  <span aria-hidden="true">{trophy.unlocked ? '🏆 ' : '🔒 '}</span>
                  {trophy.title}
                </p>
                <p className="font-body text-xs text-text-secondary">{trophy.description}</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  )
}

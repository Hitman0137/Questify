import { Link } from 'react-router-dom'
import FormMessage from '../components/FormMessage'
import { DASHBOARD_PLACEHOLDER } from '../data/dashboardPlaceholder'
import { useAuth } from '../hooks/useAuth'

// Display-only constant for the Hero HQ XP bar; authoritative level/XP rules come from the server on Day 20.
const XP_PER_LEVEL = 100

function SampleTag() {
  return (
    <span className="font-label text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-outline-variant text-text-muted">
      Sample Data
    </span>
  )
}

export default function HeroHQ() {
  const { user, status } = useAuth()

  // Placeholder data is static on Day 6; error/loading/empty states are designed per WIREFRAMES.md.
  const isLoading = status === 'loading'
  const errorMessage = null

  const heroName = user?.username || 'Hero'
  const level = user?.level ?? 1
  const totalXp = Math.max(0, Number(user?.xp) || 0)
  const xpInLevel = totalXp % XP_PER_LEVEL
  const xpPercent = Math.round((xpInLevel / XP_PER_LEVEL) * 100)
  const streak = Math.max(0, Number(user?.streak) || 0)

  const { dailyQuest, continueQuest, recommendedQuests, trophies, stats } = DASHBOARD_PLACEHOLDER
  const hasAnyPlaceholder =
    Boolean(dailyQuest) || Boolean(continueQuest) || recommendedQuests.length > 0

  if (isLoading) {
    return (
      <section aria-label="Loading Hero HQ" className="space-y-gutter-lg">
        <div className="arcade-card p-gutter-lg h-28 animate-pulse motion-reduce:animate-none" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <div className="arcade-card p-gutter-lg h-44 animate-pulse motion-reduce:animate-none" />
          <div className="arcade-card p-gutter-lg h-44 animate-pulse motion-reduce:animate-none" />
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="hero-hq-heading" className="space-y-gutter-xl">
      {errorMessage && <FormMessage type="error" message={errorMessage} />}

      {/* Real AuthContext Hero Header (no wrapper frame around page) */}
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
          <div className="space-y-1.5 min-w-[200px]">
            <div className="flex items-center justify-between font-label text-xs">
              <span className="text-neon-gold">LV {level}</span>
              <span className="text-neon-cyan tabular-nums">
                {xpInLevel} / {XP_PER_LEVEL} XP ({totalXp} total)
              </span>
            </div>
            <div
              className="xp-bar-track h-2.5 w-full"
              role="progressbar"
              aria-valuenow={xpInLevel}
              aria-valuemin={0}
              aria-valuemax={XP_PER_LEVEL}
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

      {!hasAnyPlaceholder ? (
        <div className="arcade-card p-gutter-xl text-center space-y-gutter-md">
          <p className="font-body text-sm text-text-secondary">
            0 Quests Cleared — Begin Quest 1: Variables &amp; Data Types!
          </p>
          <Link
            to="/missions/1"
            className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            Enter Quest Arena
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {/* PLACEHOLDER: Continue Your Quest */}
          <article className="arcade-card p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-xs uppercase text-neon-cyan">
                  Continue Your Quest
                </span>
                <SampleTag />
              </div>
              <p className="font-label text-[11px] text-text-muted">{continueQuest.questLabel}</p>
              <h2 className="font-headline text-2xl text-text-primary">
                {continueQuest.title}
              </h2>
              <p className="font-body text-xs text-text-secondary">{continueQuest.gameName}</p>
              <div className="xp-bar-track h-2 w-full mt-2" aria-hidden="true">
                <div
                  className="xp-bar-fill h-full motion-reduce:transition-none"
                  style={{ width: `${continueQuest.progressPercent}%` }}
                />
              </div>
            </div>

            <div>
              <Link
                to={continueQuest.to}
                className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
              >
                {continueQuest.ctaLabel}
              </Link>
            </div>
          </article>

          {/* PLACEHOLDER: Daily Quest Card */}
          <article className="arcade-card p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-xs uppercase text-neon-gold">
                  Daily Quest
                </span>
                <SampleTag />
              </div>
              <h2 className="font-headline text-2xl text-text-primary">{dailyQuest.title}</h2>
              <p className="font-body text-sm text-text-secondary">{dailyQuest.objective}</p>
              <p className="font-label text-xs text-neon-emerald">+{dailyQuest.rewardXp} XP</p>
            </div>

            <div>
              <Link
                to={dailyQuest.to}
                className="inline-block rounded-md bg-surface-high border-2 border-neon-gold/60 font-label text-xs uppercase px-4 py-2.5 text-neon-gold hover:border-neon-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
              >
                {dailyQuest.ctaLabel}
              </Link>
            </div>
          </article>

          {/* PLACEHOLDER: Recommended Next Quests */}
          <article className="arcade-card p-gutter-lg space-y-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-xl text-text-primary">Recommended Next</h2>
              <SampleTag />
            </div>
            <ul className="space-y-2.5">
              {recommendedQuests.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="block rounded-md bg-surface-low border border-outline-variant hover:border-neon-cyan p-3 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[10px] text-neon-cyan">{item.tag}</span>
                      <span className="font-label text-[10px] text-text-muted">Open -&gt;</span>
                    </div>
                    <p className="font-body text-sm font-medium text-text-primary mt-1">
                      {item.title}
                    </p>
                    <p className="font-body text-xs text-text-muted">{item.detail}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </article>

          {/* PLACEHOLDER: Trophy Shelf & Stats Block */}
          <div className="space-y-gutter-lg">
            <article className="arcade-card p-gutter-lg space-y-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-xl text-text-primary">Trophy Shelf</h2>
                <SampleTag />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {trophies.map((trophy) => (
                  <div
                    key={trophy.id}
                    className={`rounded-md border px-3 py-2 font-label text-[11px] ${
                      trophy.unlocked
                        ? 'border-neon-gold/70 bg-surface-low text-neon-gold'
                        : 'border-outline-variant bg-surface-lowest text-text-muted opacity-70'
                    }`}
                  >
                    <span aria-hidden="true">{trophy.unlocked ? '🏆 ' : '🔒 '}</span>
                    {trophy.title}
                  </div>
                ))}
              </div>
            </article>

            <article className="arcade-card p-gutter-lg space-y-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-xl text-text-primary">Arena Stats</h2>
                <SampleTag />
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="rounded-md bg-surface-low border border-outline-variant p-2.5">
                  <dt className="font-label text-[10px] text-text-muted uppercase">Quests</dt>
                  <dd className="font-label text-xs text-text-primary mt-1 tabular-nums">
                    {stats.questsCleared}
                  </dd>
                </div>
                <div className="rounded-md bg-surface-low border border-outline-variant p-2.5">
                  <dt className="font-label text-[10px] text-text-muted uppercase">World</dt>
                  <dd className="font-label text-xs text-neon-cyan mt-1 tabular-nums">
                    {stats.worldProgress}
                  </dd>
                </div>
                <div className="rounded-md bg-surface-low border border-outline-variant p-2.5">
                  <dt className="font-label text-[10px] text-text-muted uppercase">Accuracy</dt>
                  <dd className="font-label text-xs text-neon-emerald mt-1 tabular-nums">
                    {stats.accuracy}
                  </dd>
                </div>
              </dl>
            </article>
          </div>
        </div>
      )}
    </section>
  )
}

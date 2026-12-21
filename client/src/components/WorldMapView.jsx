import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useWarpNavigate } from '../game/transition/useWarpNavigate'
import {
  countCompleted,
  findCurrentQuest,
  getMissionStatus,
  worldProgress,
} from '../utils/worldMapUtils'

function LockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="w-4 h-4 shrink-0"
    >
      <path
        fillRule="evenodd"
        d="M10 2a4 4 0 00-4 4v2H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-1V6a4 4 0 00-4-4zm-2 6V6a2 2 0 114 0v2H8z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="w-4 h-4 shrink-0"
    >
      <path
        fillRule="evenodd"
        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function BossIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="w-4 h-4 shrink-0"
    >
      <path d="M3 14l1.5-8L8 9l2-5 2 5 3.5-3L17 14H3zm1 2h12v1.5a.5.5 0 01-.5.5h-11a.5.5 0 01-.5-.5V16z" />
    </svg>
  )
}

function MissionNode({
  mission,
  worldOrder,
  isCurrent,
  currentQuestRef,
  isLockedMessageVisible,
  onLockedClick,
  onOpenMission,
}) {
  const status = getMissionStatus(mission)
  const isLocked = status === 'locked'
  const isCompleted = status === 'completed'
  const isBoss = Boolean(mission.isBoss)
  const displayName = mission.title || mission.gameName || 'Untitled Quest'
  const nodeKindLabel = isBoss ? 'Boss Battle' : `Quest ${mission.order}`
  const ariaLabel = `${nodeKindLabel}, ${displayName}, ${status}`

  let cardClasses =
    'group relative flex flex-col justify-between gap-3 rounded-lg p-4 text-left transition-transform duration-150 motion-reduce:transition-none min-w-0 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base'

  if (isLocked) {
    cardClasses += isBoss
      ? ' bg-surface-lowest/85 border border-neon-crimson/35 text-text-muted opacity-70 cursor-not-allowed'
      : ' bg-surface-lowest/85 border border-outline-variant/60 text-text-muted opacity-65 cursor-not-allowed'
  } else if (isBoss) {
    cardClasses +=
      ' bg-surface-low/95 border border-neon-magenta shadow-[0_0_22px_rgba(244,114,182,0.28)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0'
  } else if (isCompleted) {
    cardClasses +=
      ' bg-surface-low/95 border border-neon-emerald/75 shadow-[0_0_16px_rgba(78,222,163,0.2)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0'
  } else {
    cardClasses +=
      ' bg-surface/95 border border-neon-cyan shadow-[0_0_22px_rgba(34,211,238,0.32)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0'
  }

  const tags = Array.isArray(mission.topicTags) ? mission.topicTags : []

  const content = (
    <>
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`font-label text-[11px] uppercase tracking-wider ${
              isBoss
                ? 'text-neon-magenta'
                : isCompleted
                  ? 'text-neon-emerald'
                  : isLocked
                    ? 'text-text-muted'
                    : 'text-neon-cyan'
            }`}
          >
            {isBoss ? 'Boss Battle' : `Quest ${mission.order}`}
          </span>

          <span className="inline-flex items-center gap-1 font-label text-[10px] uppercase tracking-wider">
            {isLocked && (
              <span className="inline-flex items-center gap-1 text-text-muted">
                <LockIcon />
                Locked
              </span>
            )}
            {isCompleted && (
              <span className="inline-flex items-center gap-1 text-neon-emerald">
                <CheckIcon />
                Completed
              </span>
            )}
            {!isLocked && !isCompleted && (
              <span className={isBoss ? 'text-neon-magenta' : 'text-neon-cyan'}>
                {isBoss ? <BossIcon /> : null}
                Unlocked
              </span>
            )}
          </span>
        </div>

        {isCurrent && (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-neon-cyan/15 border border-neon-cyan text-neon-cyan font-label text-[10px] uppercase tracking-widest animate-pulse motion-reduce:animate-none">
            YOU ARE HERE
          </div>
        )}

        <h3 className="font-headline text-lg text-text-primary break-words">
          {mission.gameName || displayName}
        </h3>
        {mission.gameName && mission.title && mission.gameName !== mission.title && (
          <p className="font-body text-xs text-text-secondary break-words">{mission.title}</p>
        )}
      </div>

      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 font-label text-[11px]">
          <span className={isLocked ? 'text-text-muted' : 'text-neon-gold'}>
            +{mission.xpReward ?? 0} XP
          </span>
          {!isLocked && (
            <span className={isBoss ? 'text-neon-magenta' : 'text-neon-cyan'}>
              {isCompleted ? 'Replay ->' : 'Enter ->'}
            </span>
          )}
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="font-code text-[10px] px-2 py-0.5 rounded bg-surface-highest/70 text-text-secondary border border-outline-variant/50 break-words"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {isLocked && isLockedMessageVisible && (
          <p
            role="status"
            aria-live="polite"
            className="font-body text-xs text-error pt-1 border-t border-outline-variant/40"
          >
            Complete the previous quest to unlock this one
          </p>
        )}
      </div>
    </>
  )

  if (isLocked) {
    return (
      <button
        ref={isCurrent ? currentQuestRef : undefined}
        type="button"
        aria-label={ariaLabel}
        aria-disabled="true"
        onClick={() => onLockedClick(mission._id)}
        className={cardClasses}
      >
        {content}
      </button>
    )
  }

  return (
    <Link
      ref={isCurrent ? currentQuestRef : undefined}
      to={`/missions/${mission._id}`}
      onClick={(e) => onOpenMission(e, mission, worldOrder)}
      aria-label={ariaLabel}
      className={cardClasses}
    >
      {content}
    </Link>
  )
}

export default function WorldMapView({ worlds = [], finalProjectUnlocked = false }) {
  const warpNavigate = useWarpNavigate()
  const [lockedNoticeId, setLockedNoticeId] = useState(null)
  const currentQuestRef = useRef(null)

  const currentQuest = findCurrentQuest(worlds)
  const totalMissions = worlds.reduce(
    (sum, world) => sum + (Array.isArray(world?.missions) ? world.missions.length : 0),
    0
  )
  const totalCompleted = countCompleted(worlds)

  useEffect(() => {
    if (!currentQuest?._id || !currentQuestRef.current) {
      return
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    currentQuestRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'instant' : 'smooth',
      block: 'center',
    })
  }, [currentQuest?._id])

  const handleLockedClick = (missionId) => {
    setLockedNoticeId(missionId)
  }

  const handleOpenMission = (e, mission, worldOrder) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return
    }
    e.preventDefault()
    const orderNum = Number.isInteger(worldOrder) && worldOrder >= 1 && worldOrder <= 5 ? worldOrder : 1
    warpNavigate(`/missions/${mission._id}`, {
      world: `w${orderNum}`,
      variant: mission.isBoss ? 'boss' : 'default',
    })
  }

  return (
    <div className="space-y-gutter-xl overflow-x-hidden">
      <header className="space-y-2">
        <p className="font-label text-xs uppercase tracking-widest text-neon-cyan">
          JavaScript Realm
        </p>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <h1 className="font-headline text-3xl sm:text-4xl text-text-primary drop-shadow-[0_0_14px_rgba(34,211,238,0.28)]">
            World Map
          </h1>
          <p className="font-label text-xs uppercase tracking-wider text-neon-emerald tabular-nums">
            {totalCompleted} of {totalMissions} quests completed
          </p>
        </div>
      </header>

      <div className="space-y-gutter-xl">
        {worlds.map((world) => {
          const { completed, total } = worldProgress(world)
          const missions = Array.isArray(world.missions) ? world.missions : []
          const regularQuests = missions.filter((m) => !m.isBoss)
          const bossMission = missions.find((m) => m.isBoss)

          return (
            <section
              key={world._id || world.order}
              aria-labelledby={`world-heading-${world._id || world.order}`}
              className="space-y-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-outline-variant/50">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-label text-[11px] uppercase tracking-widest text-neon-gold">
                    World {world.order}
                  </p>
                  <h2
                    id={`world-heading-${world._id || world.order}`}
                    className="font-headline text-2xl text-text-primary break-words"
                  >
                    {world.gameName || world.name}
                  </h2>
                </div>
                <p className="font-label text-xs text-text-secondary tabular-nums shrink-0">
                  {completed} of {total} quests completed
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {regularQuests.map((mission, index) => {
                  const isOddDesktopOffset = index % 2 === 1
                  return (
                    <div
                      key={mission._id || mission.order}
                      className={`min-w-0 ${isOddDesktopOffset ? 'sm:translate-y-2' : ''}`}
                    >
                      <MissionNode
                        mission={mission}
                        worldOrder={world.order}
                        isCurrent={currentQuest?._id === mission._id}
                        currentQuestRef={currentQuestRef}
                        isLockedMessageVisible={lockedNoticeId === mission._id}
                        onLockedClick={handleLockedClick}
                        onOpenMission={handleOpenMission}
                      />
                    </div>
                  )
                })}
              </div>

              {bossMission && (
                <div className="pt-2">
                  <MissionNode
                    mission={bossMission}
                    worldOrder={world.order}
                    isCurrent={currentQuest?._id === bossMission._id}
                    currentQuestRef={currentQuestRef}
                    isLockedMessageVisible={lockedNoticeId === bossMission._id}
                    onLockedClick={handleLockedClick}
                    onOpenMission={handleOpenMission}
                  />
                </div>
              )}
            </section>
          )
        })}
      </div>

      <section
        aria-label="Final Boss Project"
        className={`rounded-lg p-5 border ${
          finalProjectUnlocked
            ? 'bg-surface-low/95 border-neon-gold shadow-[0_0_24px_rgba(255,185,95,0.3)]'
            : 'bg-surface-lowest/85 border-outline-variant/60 opacity-70'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
              Capstone
            </p>
            <h2 className="font-headline text-2xl text-text-primary">
              Final Boss Project
            </h2>
            <p className="font-body text-sm text-text-secondary">
              {finalProjectUnlocked
                ? 'Coming later'
                : 'Complete all 5 World Bosses to unlock the Final Boss Project.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-label text-xs uppercase tracking-wider text-text-muted shrink-0">
            {!finalProjectUnlocked && <LockIcon />}
            {finalProjectUnlocked ? 'Coming later' : 'Locked'}
          </span>
        </div>
      </section>
    </div>
  )
}

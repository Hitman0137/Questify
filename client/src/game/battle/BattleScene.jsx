import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../engine/scaling'
import Hearts from '../ui/Hearts'
import SpecialMeter from '../ui/SpecialMeter'
import WaveBattleStage from './WaveBattleStage'
import { getWorldArtConfig, getWorldEnemySpec } from './worldThemes'

function readReducedMotionPreference() {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
  } catch {
    // Ignore matchMedia errors in restricted environments
  }
  return false
}

function subscribeReducedMotion(onStoreChange) {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {}
    }
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onStoreChange)
      return () => mql.removeEventListener('change', onStoreChange)
    }
  } catch {
    // Ignore matchMedia errors in restricted environments
  }
  return () => {}
}

function getReducedMotionServerSnapshot() {
  return false
}

export class BattleSceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch() {
    // Scene failure must never block the quest controls
  }

  render() {
    if (this.state.hasError) {
      return null
    }
    return this.props.children
  }
}

export default function BattleScene({
  lives = 3,
  maxLives = 3,
  waveIndex = 1,
  totalWaves = 1,
  enemyHp = 100,
  enemyMaxHp = 100,
  enemyName = null,
  defeated = false,
  cleared = false,
  battleEvent = null,
  isBoss = false,
  bossHp = null,
  bossMaxHp = 3,
  streak = 0,
  worldConfig = null,
  outcomeProvider = null,
  onAnimatingChange = null,
  onAnimationFinished = null,
  onEnemyDead = null,
  overlay = null,
}) {
  const wrapperRef = useRef(null)
  const directorRef = useRef(null)
  const pendingSyncRef = useRef(null)
  const lastEventIdRef = useRef(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [expanded, setExpanded] = useState(true)
  const [activeWave, setActiveWave] = useState(waveIndex)
  const [resetNonce, setResetNonce] = useState(0)

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotionPreference,
    getReducedMotionServerSnapshot
  )

  useEffect(() => {
    setActiveWave(waveIndex)
  }, [waveIndex])

  const art = getWorldArtConfig(worldConfig)
  const enemySpec = getWorldEnemySpec(worldConfig, activeWave, isBoss)
  const heroLabel = worldConfig?.heroName || art.heroName || 'Hero'
  const resolvedEnemyName = enemyName || enemySpec.name

  const handleDirectorReady = useCallback(
    ({ director }) => {
      directorRef.current = director
      const pending = pendingSyncRef.current
      if (pending) {
        pendingSyncRef.current = null
        if (Number.isInteger(pending.totalWaves) && pending.totalWaves > 0) {
          director.state.totalQuests = pending.totalWaves
        }
        if (pending.defeated) {
          director.forceDefeated()
        } else if (pending.cleared) {
          director.forceCleared()
        } else {
          director.resetDirector({
            lives: pending.lives ?? lives,
            questIndex: pending.waveIndex ?? waveIndex,
            enemyHp: isBoss ? (pending.enemyHp ?? bossMaxHp) : 1,
          })
        }
        return
      }
      if (defeated) {
        director.forceDefeated()
      } else if (cleared) {
        director.forceCleared()
      }
    },
    [bossMaxHp, cleared, defeated, isBoss, lives, waveIndex]
  )

  const handleStageStateChange = useCallback(
    (st) => {
      setActiveWave(st.questIndex)
      const isBusy = st.busy || st.phase === 'APPROACH'
      onAnimatingChange?.(isBusy)
    },
    [onAnimatingChange]
  )

  useEffect(() => {
    const dir = directorRef.current
    if (!dir) return
    if (defeated && dir.state.phase === 'ENGAGED') {
      dir.forceDefeated()
    } else if (cleared && dir.state.phase === 'ENGAGED') {
      dir.forceCleared()
    }
  }, [cleared, defeated])

  useEffect(() => {
    if (!battleEvent || typeof battleEvent !== 'object') return
    if (battleEvent.id !== undefined && battleEvent.id === lastEventIdRef.current) return
    lastEventIdRef.current = battleEvent.id ?? null

    const dir = directorRef.current
    const events = Array.isArray(battleEvent.events) ? battleEvent.events : []

    if (!dir) {
      const pendingSync = events.find((e) => e?.type === 'SYNC')
      if (pendingSync) {
        pendingSyncRef.current = pendingSync
      }
      if (events.some((e) => e?.type === 'RESET')) {
        setResetNonce((n) => n + 1)
      }
      return
    }

    const syncEv = events.find((e) => e?.type === 'SYNC')
    if (syncEv) {
      if (Number.isInteger(syncEv.totalWaves) && syncEv.totalWaves > 0) {
        dir.state.totalQuests = syncEv.totalWaves
      }
      if (syncEv.defeated) {
        dir.forceDefeated()
      } else if (syncEv.cleared) {
        dir.forceCleared()
      } else {
        dir.resetDirector({
          lives: syncEv.lives ?? lives,
          questIndex: syncEv.waveIndex ?? waveIndex,
          enemyHp: isBoss ? (syncEv.enemyHp ?? bossMaxHp) : 1,
        })
      }
      return
    }

    const resetEv = events.find((e) => e?.type === 'RESET')
    if (resetEv) {
      dir.resetDirector({
        lives: resetEv.lives ?? lives,
        questIndex: resetEv.waveIndex ?? waveIndex,
        enemyHp: isBoss ? (resetEv.enemyHp ?? bossMaxHp) : 1,
      })
      return
    }

    const heroAtk = events.find((e) => e?.type === 'HERO_ATTACK')
    if (heroAtk) {
      if (dir.state.phase === 'APPROACH') {
        dir.state.phase = 'ENGAGED'
      }
      const bossDmg = events.find((e) => e?.type === 'BOSS_DAMAGE')
      const useSpecial = Boolean(heroAtk.special)
      dir.submitOutcome({
        correct: true,
        kind: useSpecial ? 'special' : 'normal',
        specialMeter: useSpecial ? 0 : Math.min(5, Math.max(0, streak)),
        cleared: Boolean(heroAtk.cleared),
        enemyHp: bossDmg ? bossDmg.bossHp : isBoss ? bossHp : null,
      })
      return
    }

    const enemyAtk = events.find((e) => e?.type === 'ENEMY_ATTACK')
    if (enemyAtk) {
      if (dir.state.phase === 'APPROACH') {
        dir.state.phase = 'ENGAGED'
      }
      const heartEv = events.find((e) => e?.type === 'HEART_LOST')
      dir.submitOutcome({
        correct: false,
        defeated: Boolean(enemyAtk.defeated),
        lives: heartEv ? heartEv.lives : lives,
      })
      return
    }

    if (events.some((e) => e?.type === 'ENEMY_DOWN' || e?.type === 'CLEARED')) {
      dir.forceCleared()
    } else if (events.some((e) => e?.type === 'HERO_DOWN')) {
      dir.forceDefeated()
    }
  }, [battleEvent, bossHp, bossMaxHp, isBoss, lives, streak, waveIndex])

  useEffect(() => {
    const el = wrapperRef.current
    if (!el) return undefined

    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (Number.isFinite(rect.width) && rect.width > 0) {
        setContainerWidth(Math.floor(rect.width))
      }
    }
    measure()

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const displayEnemyHp = isBoss && Number.isInteger(bossHp) ? (cleared ? 0 : bossHp) : enemyHp
  const displayEnemyMaxHp = isBoss && Number.isInteger(bossMaxHp) && bossMaxHp > 0 ? bossMaxHp : enemyMaxHp
  const enemyRatio = displayEnemyMaxHp > 0 ? Math.max(0, Math.min(1, displayEnemyHp / displayEnemyMaxHp)) : 0
  const safeTotalWaves = Number.isInteger(totalWaves) && totalWaves > 0 ? totalWaves : 1

  const ariaLabel = `Battle scene: ${heroLabel} ${lives} of ${maxLives} hearts, ${resolvedEnemyName} ${displayEnemyHp} of ${displayEnemyMaxHp} HP${
    defeated ? ', Hero defeated' : cleared ? ', Victory! Enemy defeated' : ''
  }`

  const isMobileFit = containerWidth > 0 && containerWidth < STAGE_WIDTH
  const maxScale = expanded
    ? Math.min(4, Math.max(1, Math.floor((containerWidth || STAGE_WIDTH) / STAGE_WIDTH)))
    : 1
  const wrapperHeightStyle =
    !isMobileFit && expanded ? { height: `${STAGE_HEIGHT * maxScale}px` } : undefined

  return (
    <div className="w-full rounded-md border border-outline-variant/70 bg-[#070b14] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 bg-[#0b1020] border-b border-outline-variant/60">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-label text-[11px] uppercase tracking-wider text-neon-cyan truncate">
            {heroLabel}
          </span>
          <Hearts lives={lives} maxLives={maxLives} />
          <span className="font-label text-[11px] text-text-secondary tabular-nums">
            {lives}/{maxLives}
          </span>
          <SpecialMeter value={Math.min(5, Math.max(0, streak))} max={5} className="hidden sm:inline-flex" />
        </div>

        <div className="flex items-center gap-2 min-w-0 ml-auto">
          <span className="font-label text-[11px] uppercase tracking-wider text-neon-gold truncate">
            {resolvedEnemyName}
          </span>
          <div
            role="progressbar"
            aria-label={`${resolvedEnemyName} HP`}
            aria-valuenow={displayEnemyHp}
            aria-valuemin={0}
            aria-valuemax={displayEnemyMaxHp}
            className="w-20 sm:w-32 h-3 rounded-sm border border-[#1B1F1A] bg-[#1e293b] overflow-hidden shrink-0"
          >
            <div
              className="h-full bg-neon-crimson transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${Math.round(enemyRatio * 100)}%` }}
            />
          </div>
          <span className="font-label text-[11px] text-text-secondary tabular-nums shrink-0">
            {displayEnemyHp}/{displayEnemyMaxHp}
          </span>
        </div>
      </div>

      <div
        ref={wrapperRef}
        style={wrapperHeightStyle}
        className={`relative w-full bg-[#070b14] overflow-hidden ${
          isMobileFit ? 'aspect-video' : expanded ? '' : 'aspect-video max-h-[270px]'
        }`}
      >
        <WaveBattleStage
          worldConfig={worldConfig}
          totalQuests={safeTotalWaves}
          initialQuestIndex={waveIndex}
          isBoss={isBoss}
          initialEnemyHp={isBoss ? (Number.isInteger(bossHp) ? bossHp : bossMaxHp) : 1}
          enemyMaxHp={isBoss ? bossMaxHp : 1}
          initialLives={lives}
          initialStatus={defeated ? 'defeated' : cleared ? 'cleared' : 'active'}
          includeBossAtEnd={false}
          autoRestartOnFail={false}
          pauseOnBossIncoming={false}
          outcomeProvider={outcomeProvider}
          reducedMotion={reducedMotion}
          resetNonce={resetNonce}
          onDirectorReady={handleDirectorReady}
          onStateChange={handleStageStateChange}
          onAnimationFinished={onAnimationFinished}
          onEnemyDead={onEnemyDead}
          ariaLabel={ariaLabel}
          className={`!bg-[#070b14] ${isMobileFit ? '[&_canvas]:!w-full [&_canvas]:!h-auto' : ''}`}
        />
        <button
          type="button"
          aria-pressed={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="absolute bottom-2 right-2 z-10 px-2.5 py-1 rounded border border-neon-cyan/60 bg-[#070b14]/90 font-label text-[10px] uppercase tracking-wider text-neon-cyan hover:bg-neon-cyan/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
        >
          {expanded ? 'Shrink' : 'Expand'}
        </button>
      </div>
      {overlay && (
        <div className="border-t border-outline-variant/60 bg-[#070b14]/95 p-3 sm:p-4 min-w-0">
          {overlay}
        </div>
      )}
    </div>
  )
}

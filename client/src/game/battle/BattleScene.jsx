import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Hearts from '../ui/Hearts'
import SpecialMeter from '../ui/SpecialMeter'
import WaveBattleStage from './WaveBattleStage'
import { isWavePhaseBusy } from './canvasDraw'
import {
  createBattleEventQueue,
  enqueueBattleEvent,
  shiftBattleEvent,
} from './serverBattleAdapter'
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

function isDiagEnabled() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).get('diag') === '1'
  } catch {
    return false
  }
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
  serverOutcomes = null,
  onAnimatingChange = null,
  onAnimationFinished = null,
  onEnemyDead = null,
  stageOverlay = null,
  overlay = null,
}) {
  const wrapperRef = useRef(null)
  const directorRef = useRef(null)
  const eventQueueRef = useRef(createBattleEventQueue())
  const [stageWave, setStageWave] = useState({ forProp: waveIndex, value: waveIndex })
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onFsChange = () => {
      setIsFullscreen(Boolean(wrapperRef.current && document.fullscreenElement === wrapperRef.current))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const handleToggleFullscreen = useCallback(() => {
    const el = wrapperRef.current
    if (!el || typeof document === 'undefined') return
    if (document.fullscreenElement === el) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      el.requestFullscreen?.().catch(() => {})
    }
  }, [])

  const diagEnabled = isDiagEnabled()
  const diagStatsRef = useRef({ frames: 0, lastSampleMs: 0, fps: 0, mountCount: 0, lastEvents: [] })
  const [diagSnapshot, setDiagSnapshot] = useState(() => ({
    fps: 0,
    mountCount: 0,
    queueLength: 0,
    lastEvents: [],
  }))

  const latestPropsRef = useRef({
    lives,
    maxLives,
    waveIndex,
    bossHp,
    bossMaxHp,
    isBoss,
    cleared,
    defeated,
    streak,
    onAnimatingChange,
    onAnimationFinished,
  })

  useEffect(() => {
    latestPropsRef.current = {
      lives,
      maxLives,
      waveIndex,
      bossHp,
      bossMaxHp,
      isBoss,
      cleared,
      defeated,
      streak,
      onAnimatingChange,
      onAnimationFinished,
    }
  }, [
    bossHp,
    bossMaxHp,
    cleared,
    defeated,
    isBoss,
    lives,
    maxLives,
    onAnimatingChange,
    onAnimationFinished,
    streak,
    waveIndex,
  ])

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotionPreference,
    getReducedMotionServerSnapshot
  )

  const activeWave = stageWave.forProp === waveIndex ? stageWave.value : waveIndex
  const art = getWorldArtConfig(worldConfig)
  const enemySpec = getWorldEnemySpec(worldConfig, activeWave, isBoss)
  const heroLabel = worldConfig?.heroName || art.heroName || 'Hero'
  const resolvedEnemyName = enemyName || enemySpec.name

  const applyEventsToDirector = useCallback((dir, events) => {
    const props = latestPropsRef.current

    if (diagEnabled) {
      const types = events.map((e) => e?.type).filter(Boolean)
      diagStatsRef.current.lastEvents = [...diagStatsRef.current.lastEvents, ...types].slice(-8)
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
          lives: syncEv.lives ?? props.lives,
          questIndex: syncEv.waveIndex ?? props.waveIndex,
          enemyHp: props.isBoss ? (syncEv.enemyHp ?? props.bossMaxHp) : 1,
        })
      }
      return
    }

    const resetEv = events.find((e) => e?.type === 'RESET')
    if (resetEv) {
      dir.resetDirector({
        lives: resetEv.lives ?? props.lives,
        questIndex: resetEv.waveIndex ?? props.waveIndex,
        enemyHp: props.isBoss ? (resetEv.enemyHp ?? props.bossMaxHp) : 1,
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
        specialMeter: useSpecial ? 0 : Math.min(5, Math.max(0, props.streak)),
        cleared: Boolean(heroAtk.cleared),
        enemyHp: bossDmg ? bossDmg.bossHp : props.isBoss ? props.bossHp : null,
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
        lives: heartEv ? heartEv.lives : props.lives,
      })
      return
    }

    if (events.some((e) => e?.type === 'ENEMY_DOWN' || e?.type === 'CLEARED')) {
      dir.forceCleared()
    } else if (events.some((e) => e?.type === 'HERO_DOWN')) {
      dir.forceDefeated()
    }
  }, [diagEnabled])

  const flushEventQueue = useCallback(() => {
    const dir = directorRef.current
    if (!dir) return

    while (eventQueueRef.current.items.length > 0) {
      const head = eventQueueRef.current.items[0]
      const isSyncOrReset = head.events.some((e) => e?.type === 'SYNC' || e?.type === 'RESET')
      if (!isSyncOrReset && isWavePhaseBusy(dir.state.phase)) {
        break
      }
      const { next, queue } = shiftBattleEvent(eventQueueRef.current)
      eventQueueRef.current = queue
      if (!next) break
      applyEventsToDirector(dir, next.events)
    }
  }, [applyEventsToDirector])

  const handleDirectorReady = useCallback(
    ({ director }) => {
      directorRef.current = director
      if (diagEnabled) {
        diagStatsRef.current.mountCount += 1
      }
      const props = latestPropsRef.current
      if (eventQueueRef.current.items.length > 0) {
        flushEventQueue()
        return
      }
      if (props.defeated) {
        director.forceDefeated()
      } else if (props.cleared) {
        director.forceCleared()
      }
    },
    [diagEnabled, flushEventQueue]
  )

  const handleStageStateChange = useCallback((st) => {
    const props = latestPropsRef.current
    setStageWave({ forProp: props.waveIndex, value: st.questIndex })
    const isBusy = st.busy || st.phase === 'APPROACH'
    props.onAnimatingChange?.(isBusy)
  }, [])

  const handleAnimationFinished = useCallback(
    (info) => {
      if (directorRef.current && Number.isInteger(latestPropsRef.current.lives)) {
        directorRef.current.state.displayLives = latestPropsRef.current.lives
      }
      flushEventQueue()
      latestPropsRef.current.onAnimationFinished?.(info)
    },
    [flushEventQueue]
  )

  const handleFrameTick = useCallback(() => {
    if (!diagEnabled) return
    diagStatsRef.current.frames += 1
  }, [diagEnabled])

  useEffect(() => {
    if (!diagEnabled) return undefined
    diagStatsRef.current.lastSampleMs = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      const elapsedSec = Math.max(0.1, (now - diagStatsRef.current.lastSampleMs) / 1000)
      const fps = Math.round(diagStatsRef.current.frames / elapsedSec)
      diagStatsRef.current.frames = 0
      diagStatsRef.current.lastSampleMs = now
      diagStatsRef.current.fps = fps
      setDiagSnapshot({
        fps,
        mountCount: diagStatsRef.current.mountCount,
        queueLength: eventQueueRef.current.items.length,
        lastEvents: [...diagStatsRef.current.lastEvents],
      })
    }, 500)
    return () => clearInterval(timer)
  }, [diagEnabled])

  useEffect(() => {
    if (!battleEvent || typeof battleEvent !== 'object') return
    eventQueueRef.current = enqueueBattleEvent(eventQueueRef.current, battleEvent)
    flushEventQueue()
  }, [battleEvent, flushEventQueue])

  const displayEnemyHp = isBoss && Number.isInteger(bossHp) ? (cleared ? 0 : Math.max(1, bossHp)) : enemyHp
  const displayEnemyMaxHp = isBoss && Number.isInteger(bossMaxHp) && bossMaxHp > 0 ? bossMaxHp : enemyMaxHp
  const enemyRatio = displayEnemyMaxHp > 0 ? Math.max(0, Math.min(1, displayEnemyHp / displayEnemyMaxHp)) : 0
  const safeTotalWaves = Number.isInteger(totalWaves) && totalWaves > 0 ? totalWaves : 1

  const ariaLabel = `Battle scene: ${heroLabel} ${lives} of ${maxLives} hearts, ${resolvedEnemyName} ${displayEnemyHp} of ${displayEnemyMaxHp} HP${
    defeated ? ', Hero defeated' : cleared ? ', Victory! Enemy defeated' : ''
  }`

  return (
    <div className="w-full h-full flex flex-col rounded-md border border-outline-variant/70 bg-[#070b14] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 bg-[#0b1020] border-b border-outline-variant/60">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-label text-[11px] uppercase tracking-wider text-neon-cyan truncate">
            {heroLabel}
          </span>
          <Hearts lives={lives} maxLives={maxLives} />
          <span className="font-label text-[11px] text-text-secondary tabular-nums">
            {lives}/{maxLives}
          </span>
          <SpecialMeter value={Math.min(5, Math.max(0, streak))} max={5} className="inline-flex" />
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
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="ml-1 px-2 py-0.5 rounded border border-outline-variant/80 font-label text-[10px] uppercase tracking-wider text-neon-cyan hover:border-neon-cyan hover:bg-neon-cyan/10 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            {isFullscreen ? 'Exit' : 'Full'}
          </button>
        </div>
      </div>

      <div
        ref={wrapperRef}
        className={`relative w-full bg-[#070b14] overflow-hidden ${
          isFullscreen
            ? 'flex items-center justify-center min-h-screen'
            : 'flex-1 min-h-[240px]'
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
          serverOutcomes={serverOutcomes}
          reducedMotion={reducedMotion}
          onDirectorReady={handleDirectorReady}
          onStateChange={handleStageStateChange}
          onAnimationFinished={handleAnimationFinished}
          onFrameTick={diagEnabled ? handleFrameTick : null}
          onEnemyDead={onEnemyDead}
          ariaLabel={ariaLabel}
          fillWidth
          fillContainer={!isFullscreen}
          showStageHud={false}
          showGroundProps={false}
          className="!bg-[#070b14]"
        />
        {stageOverlay && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto">
            <div className="w-full max-w-md">{stageOverlay}</div>
          </div>
        )}
        {diagEnabled && (
          <div className="pointer-events-none absolute top-2 left-2 rounded bg-black/80 border border-neon-cyan/50 px-2.5 py-1.5 font-code text-[10px] text-neon-cyan space-y-0.5">
            <div>
              FPS: {diagSnapshot.fps} | Wave: {activeWave}/{safeTotalWaves} | Mounts: {diagSnapshot.mountCount} | Queue: {diagSnapshot.queueLength}
            </div>
            <div className="text-text-secondary">
              Events: {diagSnapshot.lastEvents.length > 0 ? diagSnapshot.lastEvents.join(' -> ') : 'none'}
            </div>
          </div>
        )}
      </div>
      {overlay && (
        <div className="border-t border-outline-variant/60 bg-[#070b14]/95 p-3 sm:p-4 min-w-0">
          {overlay}
        </div>
      )}
    </div>
  )
}

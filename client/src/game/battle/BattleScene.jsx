import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import GameCanvas from '../engine/GameCanvas'
import { roundPos, STAGE_HEIGHT, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling'
import { createBattleSceneState, reduce } from './battleSceneState'
import { getWorldTheme } from './worldThemes'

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

function drawHeroSprite(ctx, x, y, phase, defeated, reducedMotion, elapsed, theme) {
  if (defeated || phase === 'defeated') {
    // Hero down pose on the ground
    const downY = WALKING_LINE_Y - 16
    ctx.fillStyle = '#1b1f1a'
    ctx.fillRect(x - 6, downY, 44, 16)
    ctx.fillStyle = '#3a4048'
    ctx.fillRect(x - 4, downY + 2, 26, 12)
    ctx.fillStyle = '#4f5e32'
    ctx.fillRect(x + 22, downY + 3, 14, 10)
    ctx.fillStyle = '#6b7480'
    ctx.fillRect(x + 2, downY + 5, 8, 5)
    return
  }

  const isHurt = phase === 'hero_hurt'
  const isAttack = phase === 'hero_attack'
  const shakeX = isHurt && !reducedMotion ? (Math.floor(elapsed * 40) % 2 === 0 ? -3 : 3) : 0
  const drawX = roundPos(x + shakeX)
  const drawY = roundPos(y)

  // Outline
  ctx.fillStyle = '#1b1f1a'
  ctx.fillRect(drawX, drawY - 46, 30, 46)

  // Helmet + body
  ctx.fillStyle = isHurt ? '#fb7185' : theme.heroPrimary
  ctx.fillRect(drawX + 2, drawY - 44, 26, 20)
  ctx.fillStyle = isHurt ? '#ffffff' : '#3a4048'
  ctx.fillRect(drawX + 3, drawY - 24, 24, 16)

  // Visor
  ctx.fillStyle = isHurt ? '#ffffff' : theme.heroAccent
  ctx.fillRect(drawX + 14, drawY - 39, 12, 8)

  // Boots
  ctx.fillStyle = '#2f3a25'
  ctx.fillRect(drawX + 4, drawY - 8, 9, 8)
  ctx.fillRect(drawX + 17, drawY - 8, 9, 8)

  // Blaster / weapon
  ctx.fillStyle = '#a5aeb8'
  ctx.fillRect(drawX + 26, drawY - 22, isAttack ? 14 : 10, 6)

  if (isAttack) {
    ctx.fillStyle = '#5fd3e8'
    ctx.fillRect(drawX + 42, drawY - 21, 18, 4)
  }
}

function drawEnemySprite(ctx, x, y, phase, reducedMotion, elapsed, theme) {
  const isHit = phase === 'enemy_hit'
  const isAttack = phase === 'enemy_attack'
  const shakeX = isHit && !reducedMotion ? (Math.floor(elapsed * 40) % 2 === 0 ? -4 : 4) : 0
  const drawX = roundPos(x + shakeX)
  const drawY = roundPos(y)

  // Outline
  ctx.fillStyle = '#1b1f1a'
  ctx.fillRect(drawX, drawY - 52, 38, 52)

  // Body
  ctx.fillStyle = isHit ? '#ffffff' : theme.enemyPrimary
  ctx.fillRect(drawX + 2, drawY - 50, 34, 42)
  ctx.fillStyle = isHit ? '#facc15' : theme.enemyAccent
  ctx.fillRect(drawX + 5, drawY - 46, 28, 28)

  // Eyes
  ctx.fillStyle = isHit ? '#1b1f1a' : '#facc15'
  ctx.fillRect(drawX + 9, drawY - 38, 7, 7)
  ctx.fillRect(drawX + 22, drawY - 38, 7, 7)

  // Base treads
  ctx.fillStyle = '#3a4048'
  ctx.fillRect(drawX + 4, drawY - 8, 30, 8)

  if (isAttack) {
    ctx.fillStyle = '#fb7185'
    ctx.fillRect(drawX - 22, drawY - 30, 18, 5)
  }
}

function drawBossSprite(ctx, x, y, phase, reducedMotion, elapsed, theme) {
  const isHit = phase === 'enemy_hit'
  const isAttack = phase === 'enemy_attack'
  const shakeX = isHit && !reducedMotion ? (Math.floor(elapsed * 40) % 2 === 0 ? -5 : 5) : 0
  const drawX = roundPos(x + shakeX)
  const drawY = roundPos(y)

  // Larger boss outline (64x84 vs normal enemy 38x52)
  ctx.fillStyle = '#1b1f1a'
  ctx.fillRect(drawX - 10, drawY - 84, 64, 84)

  // Armored core
  ctx.fillStyle = isHit ? '#ffffff' : theme.bossPrimary
  ctx.fillRect(drawX - 7, drawY - 81, 58, 70)
  ctx.fillStyle = isHit ? '#facc15' : theme.bossAccent
  ctx.fillRect(drawX - 2, drawY - 74, 48, 46)

  // Crown horns
  ctx.fillStyle = '#facc15'
  ctx.fillRect(drawX - 4, drawY - 90, 10, 8)
  ctx.fillRect(drawX + 38, drawY - 90, 10, 8)

  // Boss eyes
  ctx.fillStyle = isHit ? '#1b1f1a' : '#22d3ee'
  ctx.fillRect(drawX + 6, drawY - 62, 10, 10)
  ctx.fillRect(drawX + 28, drawY - 62, 10, 10)

  // Heavy treads
  ctx.fillStyle = '#334155'
  ctx.fillRect(drawX - 4, drawY - 12, 52, 12)

  if (isAttack) {
    ctx.fillStyle = '#fb7185'
    ctx.fillRect(drawX - 34, drawY - 46, 26, 8)
  }
}

function drawHealthBars(ctx, state, { isBoss = false, bossHp = null, bossMaxHp = 3, theme, worldConfig = null } = {}) {
  // Hero bar: segmented into thirds (server lives)
  const heroBarX = 20
  const heroBarY = 24
  const heroBarW = 120
  const heroBarH = 12
  const segments = Math.max(1, state.heroMaxHp)
  const gap = 3
  const segW = Math.floor((heroBarW - gap * (segments - 1)) / segments)

  const heroLabel = worldConfig?.heroName ? String(worldConfig.heroName).toUpperCase() : 'HERO'
  ctx.font = 'bold 10px monospace'
  ctx.fillStyle = theme.labelColor
  ctx.fillText(`${heroLabel} ${state.heroHp}/${state.heroMaxHp}`, heroBarX, heroBarY - 6)

  for (let i = 0; i < segments; i += 1) {
    const sx = heroBarX + i * (segW + gap)
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(sx - 1, heroBarY - 1, segW + 2, heroBarH + 2)
    if (i < state.heroHp) {
      ctx.fillStyle = state.heroHp === 1 ? '#fb7185' : '#34d399'
    } else {
      ctx.fillStyle = '#1e293b'
    }
    ctx.fillRect(sx, heroBarY, segW, heroBarH)
  }

  // Enemy bar: boss HP thirds in boss mode, visual-only HP bar otherwise
  const enemyBarW = 120
  const enemyBarH = 12
  const enemyBarX = STAGE_WIDTH - enemyBarW - 20
  const enemyBarY = 24
  const displayEnemyHp = isBoss && Number.isInteger(bossHp) ? bossHp : state.enemyHp
  const displayEnemyMaxHp = isBoss && Number.isInteger(bossMaxHp) && bossMaxHp > 0 ? bossMaxHp : state.enemyMaxHp
  const ratio = displayEnemyMaxHp > 0 ? Math.max(0, Math.min(1, displayEnemyHp / displayEnemyMaxHp)) : 0
  const fillW = Math.round(enemyBarW * ratio)

  const enemyLabel = isBoss
    ? (worldConfig?.bossName ? String(worldConfig.bossName).toUpperCase() : 'BOSS')
    : (worldConfig?.enemyNames?.[0] ? String(worldConfig.enemyNames[0]).toUpperCase() : 'ENEMY')
  ctx.fillStyle = '#facc15'
  ctx.fillText(
    `${enemyLabel} ${displayEnemyHp}/${displayEnemyMaxHp}`,
    enemyBarX,
    enemyBarY - 6
  )

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(enemyBarX - 1, enemyBarY - 1, enemyBarW + 2, enemyBarH + 2)
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(enemyBarX, enemyBarY, enemyBarW, enemyBarH)
  if (fillW > 0) {
    ctx.fillStyle = '#fb7185'
    ctx.fillRect(enemyBarX, enemyBarY, fillW, enemyBarH)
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
    // Scene failure must never block the code editor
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
  defeated = false,
  battleEvent = null,
  isBoss = false,
  bossHp = null,
  bossMaxHp = 3,
  worldConfig = null,
}) {
  const wrapperRef = useRef(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [expanded, setExpanded] = useState(true)

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotionPreference,
    getReducedMotionServerSnapshot
  )
  const reducedMotionRef = useRef(reducedMotion)

  const stateRef = useRef(null)
  const lastEventIdRef = useRef(null)

  const [hud, setHud] = useState(() => {
    const initial = createBattleSceneState({ lives, maxLives, defeated })
    return {
      heroHp: initial.heroHp,
      heroMaxHp: initial.heroMaxHp,
      enemyHp: initial.enemyHp,
      enemyMaxHp: initial.enemyMaxHp,
      defeated: initial.defeated,
    }
  })

  const syncHudIfChanged = useCallback((next) => {
    setHud((prev) => {
      if (
        prev.heroHp === next.heroHp &&
        prev.heroMaxHp === next.heroMaxHp &&
        prev.enemyHp === next.enemyHp &&
        prev.enemyMaxHp === next.enemyMaxHp &&
        prev.defeated === next.defeated
      ) {
        return prev
      }
      return {
        heroHp: next.heroHp,
        heroMaxHp: next.heroMaxHp,
        enemyHp: next.enemyHp,
        enemyMaxHp: next.enemyMaxHp,
        defeated: next.defeated,
      }
    })
  }, [])

  useEffect(() => {
    reducedMotionRef.current = reducedMotion
  }, [reducedMotion])

  useEffect(() => {
    if (!stateRef.current) {
      stateRef.current = createBattleSceneState({ lives, maxLives, defeated })
    } else {
      stateRef.current = reduce(stateRef.current, {
        type: 'SYNC_LIVES',
        lives,
        maxLives,
        defeated,
      })
    }
    syncHudIfChanged(stateRef.current)
  }, [lives, maxLives, defeated, syncHudIfChanged])

  useEffect(() => {
    if (!battleEvent || typeof battleEvent !== 'object') return
    if (battleEvent.id !== undefined && battleEvent.id === lastEventIdRef.current) return
    lastEventIdRef.current = battleEvent.id ?? null

    if (battleEvent.type === 'attack') {
      stateRef.current = reduce(stateRef.current, {
        type: 'ATTACK_RESULT',
        allPassed: Boolean(battleEvent.allPassed),
        passedCount: battleEvent.passedCount,
        total: battleEvent.total,
      })
      syncHudIfChanged(stateRef.current)
    } else if (battleEvent.type === 'reset') {
      stateRef.current = reduce(stateRef.current, {
        type: 'RESET',
        lives,
        maxLives,
      })
      syncHudIfChanged(stateRef.current)
    }
  }, [battleEvent, lives, maxLives, syncHudIfChanged])

  const handleUpdate = useCallback(
    (dt) => {
      if (!stateRef.current) return
      const next = reduce(stateRef.current, { type: 'TICK', dt })
      stateRef.current = next
      syncHudIfChanged(next)
    },
    [syncHudIfChanged]
  )

  const handleRender = useCallback((ctx) => {
    const state = stateRef.current
    if (!state) return
    const noMotion = reducedMotionRef.current
    const theme = getWorldTheme(worldConfig)

    // Background sky
    ctx.fillStyle = theme.skyColor
    ctx.fillRect(0, 0, STAGE_WIDTH, WALKING_LINE_Y)

    // Subtle pixel stars
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(48, 56, 2, 2)
    ctx.fillRect(142, 42, 2, 2)
    ctx.fillRect(236, 70, 2, 2)
    ctx.fillRect(320, 48, 2, 2)
    ctx.fillRect(422, 64, 2, 2)

    // Flat ground strip
    ctx.fillStyle = theme.groundColor
    ctx.fillRect(0, WALKING_LINE_Y, STAGE_WIDTH, STAGE_HEIGHT - WALKING_LINE_Y)
    ctx.fillStyle = theme.groundLineColor
    ctx.fillRect(0, WALKING_LINE_Y, STAGE_WIDTH, 2)

    // Idle bobbing & attack lunges (disabled when prefers-reduced-motion)
    const heroBob = noMotion || state.defeated ? 0 : roundPos(Math.sin(state.elapsed * 4) * 2)
    const enemyBob = noMotion ? 0 : roundPos(Math.sin(state.elapsed * 3.5 + 1.2) * 2)

    const heroLunge = !noMotion && state.phase === 'hero_attack' ? 28 : 0
    const enemyLunge = !noMotion && state.phase === 'enemy_attack' ? -28 : 0

    drawHeroSprite(
      ctx,
      104 + heroLunge,
      WALKING_LINE_Y + heroBob,
      state.phase,
      state.defeated,
      noMotion,
      state.elapsed,
      theme
    )
    if (isBoss) {
      drawBossSprite(
        ctx,
        328 + enemyLunge,
        WALKING_LINE_Y + enemyBob,
        state.phase,
        noMotion,
        state.elapsed,
        theme
      )
    } else {
      drawEnemySprite(
        ctx,
        336 + enemyLunge,
        WALKING_LINE_Y + enemyBob,
        state.phase,
        noMotion,
        state.elapsed,
        theme
      )
    }

    drawHealthBars(ctx, state, { isBoss, bossHp, bossMaxHp, theme, worldConfig })
  }, [isBoss, bossHp, bossMaxHp, worldConfig])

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

  const ariaLabel = `Battle scene: Hero ${hud.heroHp} of ${hud.heroMaxHp} HP, Enemy ${hud.enemyHp} of ${hud.enemyMaxHp} HP${
    hud.defeated ? ', Hero defeated' : ''
  }`

  const isMobileFit = containerWidth > 0 && containerWidth < STAGE_WIDTH
  const maxScale = expanded
    ? Math.min(4, Math.max(1, Math.floor((containerWidth || STAGE_WIDTH) / STAGE_WIDTH)))
    : 1
  const wrapperHeightStyle =
    !isMobileFit && expanded ? { height: `${STAGE_HEIGHT * maxScale}px` } : undefined

  return (
    <div
      ref={wrapperRef}
      style={wrapperHeightStyle}
      className={`relative w-full rounded-md border border-outline-variant/70 bg-[#070b14] overflow-hidden ${
        isMobileFit ? 'aspect-video' : expanded ? '' : 'aspect-video max-h-[270px]'
      }`}
    >
      <GameCanvas
        onUpdate={handleUpdate}
        onRender={handleRender}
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
  )
}

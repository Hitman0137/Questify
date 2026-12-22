import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createAnimPlayer, loadWorldManifest } from '../assets/manifestLoader'
import { createCombatAnimPlayer } from '../combat/combatAnim'
import {
  BULLET_SPEED,
  HERO_MINUS_ONE_MS,
  HERO_SCREEN_X,
  MUZZLE_OFFSET_X,
  MUZZLE_OFFSET_Y,
} from '../combat/combatConfig'
import {
  createBulletPool,
  despawnBullet,
  getActiveBullets,
  spawnBullet,
  stepBulletPool,
} from '../combat/projectiles'
import { createWorldProps } from '../combat/worldScroll'
import { roundPos, STAGE_HEIGHT, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling'
import Hearts from '../ui/Hearts'
import CombatStageCanvas, {
  drawCombatEnemy,
  drawCombatHero,
  drawCombatProjectiles,
  drawCombatStageBackground,
} from './CombatStageCanvas'
import { getWorldArtConfig, getWorldTheme } from './worldThemes'

const ENEMY_SCREEN_X = 340
const BOSS_SCREEN_X = 330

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
  enemyHp = 100,
  enemyMaxHp = 100,
  enemyName = null,
  defeated = false,
  cleared = false,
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

  const art = getWorldArtConfig(worldConfig)
  const theme = getWorldTheme(worldConfig)
  const enemySpriteKey = isBoss ? art.bossSprite : art.enemySprite
  const enemyX = isBoss ? BOSS_SCREEN_X : ENEMY_SCREEN_X

  const bundleRef = useRef(null)
  const playersRef = useRef(null)
  const heroTintCanvasRef = useRef(null)
  const propsRef = useRef(createWorldProps(1337, 6, 95))
  const lastEventIdRef = useRef(null)

  const animRef = useRef({
    pool: createBulletPool(16),
    heroHurtFlashFrames: 0,
    heroMinusOneTimerMs: 0,
    shakeFrames: 0,
    hitSpark: null,
    pendingCleared: false,
    pendingDefeated: false,
    defeated: Boolean(defeated),
    cleared: Boolean(cleared),
  })

  useEffect(() => {
    reducedMotionRef.current = reducedMotion
  }, [reducedMotion])

  useEffect(() => {
    animRef.current.defeated = Boolean(defeated)
    animRef.current.cleared = Boolean(cleared)

    const players = playersRef.current
    if (!players) return
    if (defeated && !animRef.current.pendingDefeated && players.hero.animName !== 'die') {
      players.hero.playOneShot('die', { holdLastFrame: true })
    }
    if (cleared && !animRef.current.pendingCleared && players.enemy.animName !== 'die') {
      players.enemy.playOneShot('die', { holdLastFrame: true })
    }
    if (!defeated && !cleared) {
      if (players.hero.animName === 'die') players.hero.playLoop('idle')
      if (players.enemy.animName === 'die') players.enemy.playLoop('idle')
    }
  }, [defeated, cleared])

  useEffect(() => {
    let active = true
    loadWorldManifest(art.manifestWorld).then((bundle) => {
      if (!active) return
      bundleRef.current = bundle
      const initialHeroAnim = animRef.current.defeated ? 'die' : 'idle'
      const initialEnemyAnim = animRef.current.cleared ? 'die' : 'idle'
      const heroPlayer = createCombatAnimPlayer(bundle.getSprite(art.heroSprite), initialHeroAnim)
      const enemyPlayer = createCombatAnimPlayer(bundle.getSprite(enemySpriteKey), initialEnemyAnim)
      if (initialHeroAnim === 'die') heroPlayer.playOneShot('die', { holdLastFrame: true })
      if (initialEnemyAnim === 'die') enemyPlayer.playOneShot('die', { holdLastFrame: true })

      playersRef.current = {
        hero: heroPlayer,
        enemy: enemyPlayer,
        hitSpark: createAnimPlayer(bundle.getSprite(art.fxHitSpark), 'idle', { loop: false }),
        shockwave: createAnimPlayer(bundle.getSprite(art.fxShockwave), 'idle', { loop: true }),
      }
    })
    return () => {
      active = false
    }
  }, [art.manifestWorld, art.heroSprite, art.fxHitSpark, art.fxShockwave, enemySpriteKey])

  const applySceneEvents = useCallback(
    (events) => {
      const players = playersRef.current
      const st = animRef.current
      const noMotion = reducedMotionRef.current

      for (const ev of events) {
        if (!ev || typeof ev !== 'object') continue
        if (ev.type === 'RESET') {
          st.pool = createBulletPool(16)
          st.heroHurtFlashFrames = 0
          st.heroMinusOneTimerMs = 0
          st.shakeFrames = 0
          st.hitSpark = null
          st.pendingCleared = false
          st.pendingDefeated = false
          st.defeated = false
          st.cleared = false
          if (players) {
            players.hero.playLoop('idle')
            players.enemy.playLoop('idle')
          }
        } else if (ev.type === 'HERO_ATTACK') {
          st.pendingCleared = Boolean(ev.cleared)
          if (noMotion) {
            if (players) {
              if (ev.cleared) {
                players.enemy.playOneShot('die', { holdLastFrame: true })
                st.pendingCleared = false
              } else {
                players.enemy.playOneShot('hurt', { holdLastFrame: false, returnTo: 'idle' })
              }
            }
          } else {
            if (players) {
              players.hero.playOneShot('attack', { holdLastFrame: false, returnTo: 'idle' })
            }
            spawnBullet(st.pool, {
              owner: 'hero',
              x: HERO_SCREEN_X + MUZZLE_OFFSET_X,
              y: WALKING_LINE_Y + MUZZLE_OFFSET_Y,
              dirX: 1,
              dirY: 0,
              speed: BULLET_SPEED,
              kind: 'normal',
            })
          }
        } else if (ev.type === 'ENEMY_ATTACK') {
          st.pendingDefeated = Boolean(ev.defeated)
          if (noMotion) {
            st.heroMinusOneTimerMs = HERO_MINUS_ONE_MS
            if (players) {
              if (ev.defeated) {
                players.hero.playOneShot('die', { holdLastFrame: true })
                st.pendingDefeated = false
              } else {
                players.hero.playOneShot('hurt', { holdLastFrame: false, returnTo: 'idle' })
              }
            }
          } else {
            if (players) {
              players.enemy.playOneShot('attack', { holdLastFrame: false, returnTo: 'idle' })
            }
            spawnBullet(st.pool, {
              owner: 'enemy',
              x: enemyX - 18,
              y: WALKING_LINE_Y - 28,
              dirX: -1,
              dirY: 0,
              speed: isBoss ? 180 : 240,
              kind: isBoss ? 'golem_wave' : 'enemy',
            })
          }
        } else if (ev.type === 'ENEMY_DOWN') {
          st.cleared = true
          st.pendingCleared = false
          if (players) {
            players.enemy.playOneShot('die', { holdLastFrame: true })
          }
        } else if (ev.type === 'HERO_DOWN') {
          st.defeated = true
          st.pendingDefeated = false
          if (players) {
            players.hero.playOneShot('die', { holdLastFrame: true })
          }
        }
      }
    },
    [enemyX, isBoss]
  )

  useEffect(() => {
    if (!battleEvent || typeof battleEvent !== 'object') return
    if (battleEvent.id !== undefined && battleEvent.id === lastEventIdRef.current) return
    lastEventIdRef.current = battleEvent.id ?? null

    if (Array.isArray(battleEvent.events)) {
      applySceneEvents(battleEvent.events)
      return
    }

    // Legacy event shape fallback
    if (battleEvent.type === 'reset') {
      applySceneEvents([{ type: 'RESET' }])
    } else if (battleEvent.type === 'attack') {
      applySceneEvents([
        battleEvent.allPassed
          ? { type: 'HERO_ATTACK', cleared: Boolean(cleared) }
          : { type: 'ENEMY_ATTACK', defeated: Boolean(defeated) },
      ])
    }
  }, [battleEvent, applySceneEvents, cleared, defeated])

  const handleUpdate = useCallback(
    (dt) => {
      const players = playersRef.current
      const bundle = bundleRef.current
      const st = animRef.current
      if (!players || !bundle) return

      players.hero.step(dt)
      players.enemy.step(dt)
      players.shockwave.step(dt)

      stepBulletPool(st.pool, dt, 0)

      for (const b of getActiveBullets(st.pool)) {
        if (b.owner === 'hero' && b.x >= enemyX - 16) {
          despawnBullet(b)
          st.shakeFrames = reducedMotionRef.current ? 0 : 4
          players.hitSpark.reset()
          st.hitSpark = { x: enemyX - 6, y: WALKING_LINE_Y - 26 }
          if (st.pendingCleared || st.cleared) {
            st.pendingCleared = false
            players.enemy.playOneShot('die', { holdLastFrame: true })
          } else {
            players.enemy.playOneShot('hurt', { holdLastFrame: false, returnTo: 'idle' })
          }
        } else if (b.owner === 'enemy' && b.x <= HERO_SCREEN_X + 12) {
          despawnBullet(b)
          st.shakeFrames = reducedMotionRef.current ? 0 : 4
          st.heroHurtFlashFrames = reducedMotionRef.current ? 0 : 3
          st.heroMinusOneTimerMs = HERO_MINUS_ONE_MS
          if (st.pendingDefeated || st.defeated) {
            st.pendingDefeated = false
            players.hero.playOneShot('die', { holdLastFrame: true })
          } else {
            players.hero.playOneShot('hurt', { holdLastFrame: false, returnTo: 'idle' })
          }
        }
      }

      if (st.hitSpark) {
        players.hitSpark.step(dt)
        if (players.hitSpark.finished) {
          st.hitSpark = null
        }
      }
      if (st.shakeFrames > 0) st.shakeFrames -= 1
      if (st.heroHurtFlashFrames > 0) st.heroHurtFlashFrames -= 1
      if (st.heroMinusOneTimerMs > 0) {
        st.heroMinusOneTimerMs = Math.max(0, st.heroMinusOneTimerMs - dt * 1000)
      }
    },
    [enemyX]
  )

  const handleRender = useCallback(
    (ctx) => {
      const bundle = bundleRef.current
      const players = playersRef.current
      const st = animRef.current
      const noMotion = reducedMotionRef.current

      const shakeX = !noMotion && st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 2 : -1) : 0
      const shakeY = !noMotion && st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 1 : -1) : 0

      // 1. Background layers + scrolling ground + W1 props
      drawCombatStageBackground(ctx, {
        bundle,
        art,
        theme,
        cameraX: 0,
        shakeX,
        shakeY,
        props: propsRef.current,
      })

      if (!bundle || !players) return

      // 2. Hero sprite + floating -1
      drawCombatHero(ctx, {
        bundle,
        heroSpriteKey: art.heroSprite,
        heroPlayer: players.hero,
        heroX: HERO_SCREEN_X,
        shakeX,
        shakeY,
        heroHurtFlashFrames: st.heroHurtFlashFrames,
        reducedMotion: noMotion,
        tintCanvasRef: heroTintCanvasRef,
        heroMinusOneTimerMs: st.heroMinusOneTimerMs,
      })

      // 3. Enemy / Boss sprite
      drawCombatEnemy(ctx, {
        bundle,
        enemySpriteKey,
        enemyPlayer: players.enemy,
        enemyScreenX: enemyX,
        shakeX,
        shakeY,
      })

      // 4. Projectiles
      drawCombatProjectiles(ctx, {
        bundle,
        pool: st.pool,
        shockwaveSpriteKey: art.fxShockwave,
        shockwavePlayer: players.shockwave,
        cameraX: 0,
      })

      // 5. Hit spark FX
      if (st.hitSpark) {
        const sparkSp = bundle.getSprite(art.fxHitSpark)
        if (sparkSp?.image) {
          ctx.drawImage(
            sparkSp.image,
            players.hitSpark.frameIndex * sparkSp.frameWidth,
            0,
            sparkSp.frameWidth,
            sparkSp.frameHeight,
            roundPos(st.hitSpark.x - sparkSp.pivot.x),
            roundPos(st.hitSpark.y - sparkSp.pivot.y),
            sparkSp.frameWidth,
            sparkSp.frameHeight
          )
        }
      }
    },
    [art, enemySpriteKey, enemyX, theme]
  )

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
  const heroLabel = worldConfig?.heroName || 'Hero'
  const resolvedEnemyName =
    enemyName ||
    (isBoss ? worldConfig?.bossName || 'Boss' : worldConfig?.enemyNames?.[0] || 'Bug Enemy')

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
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-label text-[11px] uppercase tracking-wider text-neon-cyan truncate">
            {heroLabel}
          </span>
          <Hearts lives={lives} maxLives={maxLives} />
          <span className="font-label text-[11px] text-text-secondary tabular-nums">
            {lives}/{maxLives}
          </span>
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
            className="w-24 sm:w-32 h-3 rounded-sm border border-[#1B1F1A] bg-[#1e293b] overflow-hidden shrink-0"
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
        <CombatStageCanvas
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
    </div>
  )
}

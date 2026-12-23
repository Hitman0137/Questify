import { useCallback, useEffect, useRef } from 'react'
import { createAnimPlayer, loadWorldManifest, W1_PALETTE } from '../assets/manifestLoader'
import { createCombatAnimPlayer } from '../combat/combatAnim'
import {
  computeBeamEdgeRipple,
  computeBeamFadeProgress,
  computeBeamFlowOffset,
  computeBeamOrbDiameter,
  computeBeamThicknessScale,
  createBeamDustParticles,
  createBeamGroundCracks,
  createBeamSustainSparks,
} from '../combat/beamFx'
import {
  HERO_HURT_FPS_SCALE,
  HERO_SCREEN_X,
  MAX_DISPLAY_LIVES,
  SPECIAL_BANNER_MS,
  SPECIAL_BEAM_AURA_COUNT,
  SPECIAL_BEAM_CHARGE_MS,
  SPECIAL_BEAM_CHARGE_SMOKE_COUNT,
  SPECIAL_BEAM_SMOKE_PER_100MS,
  SPECIAL_BEAM_THICKNESS,
  SPECIAL_BOLT_CROSSFADE_MS,
  SPECIAL_BOLT_INTERVAL_MS,
  SPECIAL_CHARGE_MS,
  SPECIAL_IMPACT_SCALE,
  SPECIAL_PROJECTILE_SCALE,
  SPECIAL_STYLE,
  SPECIAL_ULTIMATE_FPS_SCALE,
  TOTAL_QUEST_COUNT,
} from '../combat/combatConfig'
import { createEncounterDirector } from '../combat/encounterDirector'
import { computeOpaqueBoundsFromPixels } from '../combat/hitboxes'
import { drawEnemyProjectile, drawNormalBullet, getActiveBullets } from '../combat/projectiles'
import {
  computeChargeGroundEllipse,
  computeSpecialDimAlpha,
  createChargeAuraParticles,
  createFizzleDots,
  createImpactShards,
  createTrailEmbers,
  generateSpecialBoltSet,
  sampleChargeAuraParticle,
} from '../combat/specialFx'
import { createWorldProps, worldToScreenX } from '../combat/worldScroll'
import { roundPos, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling'
import { drawHealthBar } from '../ui/visualHelpers'
import CombatStageCanvas, { drawCombatEnemy, drawCombatHero, drawCombatStageBackground } from './CombatStageCanvas'
import { getWorldArtConfig, getWorldTheme } from './worldThemes'

function extractIdleFrameBounds(sprite) {
  if (!sprite?.image || typeof document === 'undefined') return null
  try {
    const off = document.createElement('canvas')
    off.width = sprite.frameWidth
    off.height = sprite.frameHeight
    const octx = off.getContext('2d')
    if (!octx) return null
    const idleStart = sprite.animations?.idle?.start || 0
    octx.drawImage(
      sprite.image,
      idleStart * sprite.frameWidth,
      0,
      sprite.frameWidth,
      sprite.frameHeight,
      0,
      0,
      sprite.frameWidth,
      sprite.frameHeight
    )
    const imgData = octx.getImageData(0, 0, sprite.frameWidth, sprite.frameHeight)
    return computeOpaqueBoundsFromPixels(imgData.data, sprite.frameWidth, sprite.frameHeight)
  } catch {
    return null
  }
}

export function drawNineSlicePanel(ctx, sprite, x, y, w, h, border = 8) {
  if (!sprite?.image) {
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = W1_PALETTE.steel_dark
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4)
    return
  }
  const img = sprite.image
  const sw = sprite.frameWidth || 48
  const sh = sprite.frameHeight || 48
  const b = Math.min(border, Math.floor(sw / 3), Math.floor(sh / 3))
  const midSrcW = sw - b * 2
  const midSrcH = sh - b * 2
  const midDstW = Math.max(1, w - b * 2)
  const midDstH = Math.max(1, h - b * 2)

  ctx.drawImage(img, 0, 0, b, b, x, y, b, b)
  ctx.drawImage(img, b, 0, midSrcW, b, x + b, y, midDstW, b)
  ctx.drawImage(img, sw - b, 0, b, b, x + w - b, y, b, b)

  ctx.drawImage(img, 0, b, b, midSrcH, x, y + b, b, midDstH)
  ctx.drawImage(img, b, b, midSrcW, midSrcH, x + b, y + b, midDstW, midDstH)
  ctx.drawImage(img, sw - b, b, b, midSrcH, x + w - b, y + b, b, midDstH)

  ctx.drawImage(img, 0, sh - b, b, b, x, y + h - b, b, b)
  ctx.drawImage(img, b, sh - b, midSrcW, b, x + b, y + h - b, midDstW, b)
  ctx.drawImage(img, sw - b, sh - b, b, b, x + w - b, y + h - b, b, b)
}

const BUSY_PHASES = new Set([
  'FIRE',
  'FLIGHT',
  'IMPACT',
  'RETALIATE',
  'HOLD',
  'ADVANCE',
  'HERO_DYING',
  'SPECIAL_CHARGE',
  'BEAM_CHARGE',
  'BEAM_EXTEND',
  'BEAM_SUSTAIN',
  'BEAM_FADE',
])

export function isWavePhaseBusy(phase) {
  return BUSY_PHASES.has(phase)
}

export default function WaveBattleStage({
  worldConfig = null,
  totalQuests = TOTAL_QUEST_COUNT,
  initialQuestIndex = 1,
  isBoss = false,
  initialEnemyHp = null,
  enemyMaxHp = 1,
  initialLives = MAX_DISPLAY_LIVES,
  initialStatus = 'active',
  includeBossAtEnd = false,
  autoRestartOnFail = false,
  pauseOnBossIncoming = false,
  reducedMotion = false,
  timeScale = 1,
  ariaLabel = 'Battle stage',
  className = '',
  fillWidth = false,
  resetNonce = 0,
  onDirectorReady = null,
  onStateChange = null,
  onFrameTick = null,
  onAnimationFinished = null,
  onEnemyDead = null,
  outcomeProvider = null,
  renderOverlay = null,
}) {
  const art = getWorldArtConfig(worldConfig)
  const theme = getWorldTheme(worldConfig)

  const bundleRef = useRef(null)
  const directorRef = useRef(null)
  const playersRef = useRef({})
  const fxListRef = useRef([])
  const auraParticlesRef = useRef([])
  const particleFxRef = useRef([])
  const beamCracksRef = useRef([])
  const beamSmokeClockRef = useRef(0)
  const boltStateRef = useRef({ lastGenIdx: -1, lastSwitchMs: 0, prevSet: null, currSet: null, clockMs: 0 })
  const heroTintCanvasRef = useRef(null)
  const propsRef = useRef(createWorldProps())
  const timeScaleRef = useRef(timeScale)
  const reducedMotionRef = useRef(reducedMotion)
  const onDirectorReadyRef = useRef(onDirectorReady)
  const onStateChangeRef = useRef(onStateChange)
  const onFrameTickRef = useRef(onFrameTick)
  const onAnimationFinishedRef = useRef(onAnimationFinished)
  const onEnemyDeadRef = useRef(onEnemyDead)
  const outcomeProviderRef = useRef(outcomeProvider)
  const renderOverlayRef = useRef(renderOverlay)
  const lastReportedRef = useRef('')
  const prevPhaseRef = useRef(null)
  const prevDeadQuestRef = useRef(null)

  useEffect(() => {
    timeScaleRef.current = Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1
  }, [timeScale])

  useEffect(() => {
    reducedMotionRef.current = Boolean(reducedMotion)
    if (directorRef.current) {
      directorRef.current.state.reducedMotion = Boolean(reducedMotion)
    }
  }, [reducedMotion])

  useEffect(() => {
    onDirectorReadyRef.current = onDirectorReady
  }, [onDirectorReady])

  useEffect(() => {
    onStateChangeRef.current = onStateChange
  }, [onStateChange])

  useEffect(() => {
    onFrameTickRef.current = onFrameTick
  }, [onFrameTick])

  useEffect(() => {
    onAnimationFinishedRef.current = onAnimationFinished
  }, [onAnimationFinished])

  useEffect(() => {
    onEnemyDeadRef.current = onEnemyDead
  }, [onEnemyDead])

  useEffect(() => {
    outcomeProviderRef.current = outcomeProvider
  }, [outcomeProvider])

  useEffect(() => {
    renderOverlayRef.current = renderOverlay
  }, [renderOverlay])

  const initOptsRef = useRef({
    totalQuests,
    initialQuestIndex,
    isBoss,
    initialEnemyHp,
    enemyMaxHp,
    initialLives,
    initialStatus,
    includeBossAtEnd,
    autoRestartOnFail,
    pauseOnBossIncoming,
  })
  useEffect(() => {
    initOptsRef.current = {
      totalQuests,
      initialQuestIndex,
      isBoss,
      initialEnemyHp,
      enemyMaxHp,
      initialLives,
      initialStatus,
      includeBossAtEnd,
      autoRestartOnFail,
      pauseOnBossIncoming,
    }
  }, [
    autoRestartOnFail,
    enemyMaxHp,
    includeBossAtEnd,
    initialEnemyHp,
    initialLives,
    initialQuestIndex,
    initialStatus,
    isBoss,
    pauseOnBossIncoming,
    totalQuests,
  ])

  const initDirector = useCallback(
    (bundle) => {
      const opts = initOptsRef.current
      const spriteKeys = [
        art.heroSprite,
        ...(Array.isArray(art.enemySprites) ? art.enemySprites : [art.enemySprite]),
        art.bossSprite,
      ].filter(Boolean)

      const sidecars = {}
      const pixelBoundsBySprite = {}
      const players = {}

      for (const k of spriteKeys) {
        const sp = bundle.getSprite(k)
        sidecars[k] = sp
        pixelBoundsBySprite[k] = extractIdleFrameBounds(sp)
        if (k === art.heroSprite) {
          players.hero = createCombatAnimPlayer(sp, opts.initialStatus === 'defeated' ? 'die' : 'idle')
          if (opts.initialStatus === 'defeated') {
            players.hero.playOneShot('die', { holdLastFrame: true })
          }
        } else {
          players[k] = createCombatAnimPlayer(sp, 'idle')
        }
      }

      players.projSpecial = createAnimPlayer(
        bundle.getSprite(art.fxSpecialProj || 'fx_special_byte_proj'),
        'idle',
        { loop: true }
      )
      players.shockwave = createAnimPlayer(bundle.getSprite(art.fxShockwave || 'fx_shockwave'), 'idle', {
        loop: true,
      })

      const dir = createEncounterDirector({
        sidecars,
        pixelBoundsBySprite,
        reducedMotion: reducedMotionRef.current,
        specialStyle: SPECIAL_STYLE,
        totalQuests: opts.totalQuests,
        initialQuestIndex: opts.initialQuestIndex,
        isBoss: opts.isBoss,
        initialEnemyHp: opts.initialEnemyHp,
        enemyMaxHp: opts.enemyMaxHp,
        initialLives: opts.initialLives,
        initialStatus: opts.initialStatus,
        includeBossAtEnd: opts.includeBossAtEnd,
        autoRestartOnFail: opts.autoRestartOnFail,
        pauseOnBossIncoming: opts.pauseOnBossIncoming,
        heroSpriteKey: art.heroSprite,
        enemySprites: art.enemySprites,
        enemyKinds: art.enemyKinds,
        bossSpriteKey: art.bossSprite,
      })

      directorRef.current = dir
      playersRef.current = players
      fxListRef.current = []
      auraParticlesRef.current = []
      particleFxRef.current = []
      beamCracksRef.current = []
      beamSmokeClockRef.current = 0
      boltStateRef.current = { lastGenIdx: -1, lastSwitchMs: 0, prevSet: null, currSet: null, clockMs: 0 }
      lastReportedRef.current = ''
      prevPhaseRef.current = dir.state.phase
      prevDeadQuestRef.current = null

      onDirectorReadyRef.current?.({ director: dir, bundle, outcomeProvider: outcomeProviderRef.current })
    },
    [
      art.bossSprite,
      art.enemyKinds,
      art.enemySprite,
      art.enemySprites,
      art.fxShockwave,
      art.fxSpecialProj,
      art.heroSprite,
    ]
  )

  useEffect(() => {
    let active = true
    loadWorldManifest(art.manifestWorld).then((bundle) => {
      if (!active) return
      bundleRef.current = bundle
      initDirector(bundle)
    })
    return () => {
      active = false
    }
  }, [art.manifestWorld, initDirector, resetNonce])

  const onUpdate = useCallback((rawDt) => {
    const dir = directorRef.current
    const bundle = bundleRef.current
    const players = playersRef.current
    if (!dir || !bundle || !players.hero) return

    const dt = rawDt * timeScaleRef.current
    const st = dir.state
    const enemyPlayer = players[st.enemy.spriteKey]

    onFrameTickRef.current?.({ dir, bundle, players })

    if (st.heroAnim === 'die' || st.heroAnim === 'ultimate' || st.heroAnim === 'hurt') {
      players.hero.playOneShot(st.heroAnim, { holdLastFrame: true })
    } else if (st.heroAnim === 'attack') {
      players.hero.playOneShot(st.heroAnim, { holdLastFrame: false, returnTo: 'idle' })
    } else {
      players.hero.playLoop(st.heroAnim)
    }
    const heroDt =
      st.heroAnim === 'ultimate'
        ? dt * SPECIAL_ULTIMATE_FPS_SCALE
        : st.heroAnim === 'hurt'
          ? dt * HERO_HURT_FPS_SCALE
          : dt
    players.hero.step(heroDt)

    if (enemyPlayer) {
      if (st.enemyAnim === 'die') {
        enemyPlayer.playOneShot('die', { holdLastFrame: true })
      } else if (st.enemyAnim === 'hurt' || st.enemyAnim === 'attack') {
        enemyPlayer.playOneShot(st.enemyAnim, { holdLastFrame: false, returnTo: 'idle' })
      } else {
        enemyPlayer.playLoop(st.enemyAnim)
      }
      enemyPlayer.step(dt)
    }
    players.projSpecial.step(dt)
    players.shockwave.step(dt)

    dir.step(dt, {
      enemyDieFinished: Boolean(enemyPlayer?.finished && enemyPlayer.animName === 'die'),
      heroDieFinished: Boolean(players.hero?.finished && players.hero.animName === 'die'),
    })

    for (const ev of st.fxEvents) {
      if (ev.type === 'deflect_spark') {
        fxListRef.current.push({ kind: 'deflect_spark', worldX: ev.worldX, y: ev.y, timer: 0.18 })
      } else if (ev.type === 'beam_charge_start') {
        auraParticlesRef.current = createChargeAuraParticles(
          101 + st.questIndex,
          ev.worldX,
          ev.y,
          SPECIAL_BEAM_AURA_COUNT
        )
        particleFxRef.current.push(...createBeamDustParticles(202 + st.questIndex, ev.worldX, WALKING_LINE_Y))
        beamCracksRef.current = []
        beamSmokeClockRef.current = 0
        for (let s = 0; s < SPECIAL_BEAM_CHARGE_SMOKE_COUNT; s++) {
          fxListRef.current.push({
            kind: 'smoke_rise',
            spriteKey: 'fx_smoke_puff',
            player: createAnimPlayer(bundle.getSprite('fx_smoke_puff'), 'idle', { loop: false }),
            worldX: ev.worldX + (s - 3) * 5,
            y: WALKING_LINE_Y,
            vx: (s - 3) * 6,
            vy: -22 - (s % 3) * 6,
          })
        }
      } else if (ev.type === 'beam_sustain_start') {
        beamCracksRef.current = createBeamGroundCracks(404 + st.questIndex, ev.worldX, WALKING_LINE_Y)
        particleFxRef.current.push(...createBeamSustainSparks(303 + st.questIndex, ev.worldX, ev.y))
        for (let s = 0; s < 2; s++) {
          fxListRef.current.push({
            kind: 'smoke_rise',
            spriteKey: 'fx_smoke_puff',
            player: createAnimPlayer(bundle.getSprite('fx_smoke_puff'), 'idle', { loop: false }),
            worldX: ev.worldX - s * 8,
            y: ev.y + 8,
            vx: -24,
            vy: -18,
          })
        }
      } else if (ev.type === 'special_charge_start') {
        auraParticlesRef.current = createChargeAuraParticles(101 + st.questIndex, ev.worldX, ev.y)
        boltStateRef.current = { lastGenIdx: -1, lastSwitchMs: 0, prevSet: null, currSet: null, clockMs: 0 }
      } else if (ev.type === 'fizzle') {
        const dots = createFizzleDots(505 + st.questIndex, ev.worldX, ev.y)
        particleFxRef.current.push(...dots.map((d) => ({ ...d, size: 2 })))
      } else if (ev.type === 'special_barrage_impact') {
        fxListRef.current.push({
          kind: 'sprite',
          spriteKey: 'fx_special_byte_hit',
          player: createAnimPlayer(bundle.getSprite('fx_special_byte_hit'), 'idle', { loop: false }),
          worldX: ev.worldX,
          y: ev.y,
          scale: SPECIAL_IMPACT_SCALE,
        })
        fxListRef.current.push({
          kind: 'shockwave_slide',
          spriteKey: 'fx_shockwave',
          player: createAnimPlayer(bundle.getSprite('fx_shockwave'), 'idle', { loop: true }),
          worldX: ev.enemyWorldX || ev.worldX,
          y: WALKING_LINE_Y,
          vx: 85,
          timer: 0.55,
          scale: SPECIAL_IMPACT_SCALE,
        })
        particleFxRef.current.push(...createImpactShards(909 + st.questIndex, ev.worldX, ev.y))
      } else {
        const key =
          ev.type === 'special_hit'
            ? 'fx_special_byte_hit'
            : ev.type === 'smoke_puff'
              ? 'fx_smoke_puff'
              : 'fx_hit_spark'
        fxListRef.current.push({
          kind: 'sprite',
          spriteKey: key,
          player: createAnimPlayer(bundle.getSprite(key), 'idle', { loop: false }),
          worldX: ev.worldX,
          y: ev.y,
          scale: 1,
        })
      }
    }

    if (st.phase === 'BEAM_EXTEND' || st.phase === 'BEAM_SUSTAIN') {
      beamSmokeClockRef.current += dt * 1000
      if (beamSmokeClockRef.current >= 100) {
        beamSmokeClockRef.current -= 100
        const muzzle = dir.getMuzzleWorldPos()
        for (let s = 0; s < SPECIAL_BEAM_SMOKE_PER_100MS; s++) {
          const frac = (s + 1) / (SPECIAL_BEAM_SMOKE_PER_100MS + 1)
          fxListRef.current.push({
            kind: 'smoke_rise',
            spriteKey: 'fx_smoke_puff',
            player: createAnimPlayer(bundle.getSprite('fx_smoke_puff'), 'idle', { loop: false }),
            worldX: muzzle.x + Math.round(st.beamLength * frac),
            y: muzzle.y + 8,
            vx: -28,
            vy: -20,
          })
        }
      }
    }

    const activeSpecialBullets = getActiveBullets(st.pool).filter((b) => b.owner === 'hero' && b.kind === 'special')
    if (activeSpecialBullets.length > 0) {
      boltStateRef.current.clockMs += dt * 1000
      const lead = activeSpecialBullets[0]
      for (let i = 0; i < activeSpecialBullets.length; i++) {
        const b = activeSpecialBullets[i]
        const embers = createTrailEmbers(Math.floor(boltStateRef.current.clockMs) + i * 31, b.x, b.y, 2)
        particleFxRef.current.push(...embers)
      }
      if (!st.reducedMotion) {
        const genIdx = Math.floor(boltStateRef.current.clockMs / SPECIAL_BOLT_INTERVAL_MS)
        if (genIdx !== boltStateRef.current.lastGenIdx) {
          const muzzle = dir.getMuzzleWorldPos()
          boltStateRef.current.prevSet = boltStateRef.current.currSet
          boltStateRef.current.currSet = generateSpecialBoltSet({
            seed: 707 + genIdx * 41,
            x0: worldToScreenX(muzzle.x, st.cameraX),
            y0: muzzle.y,
            x1: worldToScreenX(lead.x, st.cameraX),
            y1: lead.y,
            groundY: WALKING_LINE_Y,
          })
          boltStateRef.current.lastGenIdx = genIdx
          boltStateRef.current.lastSwitchMs = boltStateRef.current.clockMs
        }
      }
    } else if (boltStateRef.current.currSet) {
      boltStateRef.current.currSet = null
      boltStateRef.current.prevSet = null
    }

    const dtMs = dt * 1000
    particleFxRef.current = particleFxRef.current.filter((p) => {
      p.ageMs += dtMs
      p.x += p.vx * dt
      p.y += p.vy * dt
      return p.ageMs < p.lifetimeMs
    })

    fxListRef.current = fxListRef.current.filter((fx) => {
      if (fx.kind === 'deflect_spark') {
        fx.timer -= dt
        return fx.timer > 0
      }
      if (fx.kind === 'smoke_rise') {
        fx.worldX += fx.vx * dt
        fx.y += fx.vy * dt
        fx.player.step(dt)
        return !fx.player.finished
      }
      if (fx.kind === 'shockwave_slide') {
        fx.timer -= dt
        fx.worldX += fx.vx * dt
        fx.player.step(dt)
        return fx.timer > 0
      }
      fx.player.step(dt)
      return !fx.player.finished
    })

    const busy = isWavePhaseBusy(st.phase)
    const prevPhase = prevPhaseRef.current
    if (prevPhase !== st.phase) {
      if (
        (st.phase === 'HOLD' || st.phase === 'CLEARED') &&
        st.enemy?.state === 'removed' &&
        prevDeadQuestRef.current !== st.questIndex
      ) {
        prevDeadQuestRef.current = st.questIndex
        onEnemyDeadRef.current?.({
          questIndex: st.questIndex,
          totalQuests: st.totalQuests,
          isBoss: Boolean(st.enemy?.isBoss),
          cleared: st.phase === 'CLEARED',
        })
      }
      if (
        isWavePhaseBusy(prevPhase) &&
        !busy &&
        (st.phase === 'ENGAGED' || st.phase === 'CLEARED' || st.phase === 'DEFEATED')
      ) {
        onAnimationFinishedRef.current?.({
          phase: st.phase,
          questIndex: st.questIndex,
          displayLives: st.displayLives,
          cleared: st.phase === 'CLEARED',
          defeated: st.phase === 'DEFEATED',
        })
      }
      prevPhaseRef.current = st.phase
    }
    const sig = `${st.questIndex}|${st.phase}|${st.displayLives}|${st.specialMeter}|${st.enemy.hp}|${busy}`
    if (sig !== lastReportedRef.current) {
      lastReportedRef.current = sig
      onStateChangeRef.current?.({
        questIndex: st.questIndex,
        totalQuests: st.totalQuests,
        phase: st.phase,
        displayLives: st.displayLives,
        specialMeter: st.specialMeter,
        enemyHp: st.enemy.hp,
        enemyMaxHp: st.enemy.maxHp,
        busy,
      })
    }
  }, [])

  const onRender = useCallback(
    (ctx) => {
      const dir = directorRef.current
      const bundle = bundleRef.current
      const players = playersRef.current
      if (!dir || !bundle || !players.hero) return

      const st = dir.state
      const noMotion = st.reducedMotion
      const shakeMag = st.shakePx || 2
      const shakeX =
        !noMotion && st.shakeFrames > 0
          ? st.shakeFrames % 2 === 0
            ? shakeMag
            : -Math.max(1, Math.floor(shakeMag / 2))
          : 0
      const shakeY =
        (noMotion ? 0 : st.stageShakeY || 0) +
        (!noMotion && st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 1 : -1) : 0)

      drawCombatStageBackground(ctx, {
        bundle,
        art,
        theme,
        cameraX: st.cameraX,
        shakeX,
        shakeY,
        props: propsRef.current,
      })

      const dimAlpha = computeSpecialDimAlpha({
        active: st.specialDimActive,
        elapsedMs: st.specialDimElapsedMs,
        fadeOutElapsedMs: st.specialDimFadeOutMs,
        reducedMotion: noMotion,
      })
      if (dimAlpha > 0) {
        ctx.save()
        ctx.globalAlpha = dimAlpha
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, STAGE_WIDTH, 270)
        ctx.restore()
      }

      if (
        st.phase === 'SPECIAL_CHARGE' ||
        st.phase === 'BEAM_CHARGE' ||
        (st.specialDimActive && (st.phase === 'FIRE' || st.phase === 'BEAM_EXTEND' || st.phase === 'BEAM_SUSTAIN'))
      ) {
        const chargeProg =
          st.phase === 'BEAM_CHARGE'
            ? Math.min(1, st.beamElapsedMs / Math.max(1, SPECIAL_BEAM_CHARGE_MS))
            : st.phase === 'SPECIAL_CHARGE'
              ? Math.min(1, st.specialChargeElapsedMs / Math.max(1, SPECIAL_CHARGE_MS))
              : 1
        const el = computeChargeGroundEllipse(chargeProg)
        for (let dy = -el.ry; dy <= el.ry; dy++) {
          const rowY = WALKING_LINE_Y + dy
          if (rowY < WALKING_LINE_Y - 2 || rowY > WALKING_LINE_Y + 4) continue
          const halfW = Math.floor(el.rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (el.ry * el.ry + 0.1))))
          for (let dx = -halfW; dx <= halfW; dx++) {
            if ((dx + dy) % 2 === 0) {
              ctx.fillStyle = (dx + dy) % 4 === 0 ? W1_PALETTE.light_orange : W1_PALETTE.orange
              ctx.fillRect(HERO_SCREEN_X + dx, rowY, 1, 1)
            }
          }
        }
      }

      drawCombatHero(ctx, {
        bundle,
        heroSpriteKey: st.heroSpriteKey,
        heroPlayer: players.hero,
        heroX: HERO_SCREEN_X + (st.heroRecoilX || 0) + (st.heroKnockbackX || 0),
        shakeX,
        shakeY,
        heroHurtFlashFrames: st.heroHurtFlashFrames,
        reducedMotion: noMotion,
        tintCanvasRef: heroTintCanvasRef,
        heroMinusOneTimerMs: st.heroMinusOneTimerMs,
      })

      const enemy = st.enemy
      const enemyPlayer = players[enemy.spriteKey]
      if (enemy && enemy.state !== 'removed' && enemyPlayer) {
        const exScreen = worldToScreenX(enemy.worldX, st.cameraX)
        drawCombatEnemy(ctx, {
          bundle,
          enemySpriteKey: enemy.spriteKey,
          enemyPlayer,
          enemyScreenX: exScreen,
          yOff: st.motion.yOff,
          forceIdle0: st.motion.forceIdle0,
          shakeX,
          shakeY,
        })

        const hb = dir.getEnemyHurtbox()
        if (hb && enemy.hp > 0) {
          const barX = worldToScreenX(hb.x + hb.width / 2, st.cameraX) - 18
          const barY = Math.max(26, hb.y - 10)
          drawHealthBar(ctx, barX, barY, 36, 5, enemy.hp, enemy.maxHp, W1_PALETTE.orange)
        }
      }

      for (const b of getActiveBullets(st.pool)) {
        if (b.owner === 'enemy') {
          if (b.kind === 'golem_wave') {
            const sp = bundle.getSprite('fx_shockwave')
            if (sp?.image) {
              ctx.drawImage(
                sp.image,
                players.shockwave.frameIndex * sp.frameWidth,
                0,
                sp.frameWidth,
                sp.frameHeight,
                worldToScreenX(b.x, st.cameraX) - Math.round(sp.frameWidth / 4),
                roundPos(WALKING_LINE_Y - sp.pivot.y),
                sp.frameWidth,
                sp.frameHeight
              )
              continue
            }
          }
          drawEnemyProjectile(ctx, b, st.cameraX)
          continue
        }
        if (b.kind === 'special') {
          const sp = bundle.getSprite('fx_special_byte_proj')
          if (sp?.image) {
            const dw = sp.frameWidth * SPECIAL_PROJECTILE_SCALE
            const dh = sp.frameHeight * SPECIAL_PROJECTILE_SCALE
            ctx.drawImage(
              sp.image,
              players.projSpecial.frameIndex * sp.frameWidth,
              0,
              sp.frameWidth,
              sp.frameHeight,
              worldToScreenX(b.x, st.cameraX),
              roundPos(b.y - dh / 2),
              dw,
              dh
            )
            continue
          }
        }
        drawNormalBullet(ctx, b, st.cameraX)
      }

      if (st.phase === 'BEAM_CHARGE') {
        const chargeProg = Math.min(1, st.beamElapsedMs / Math.max(1, SPECIAL_BEAM_CHARGE_MS))
        if (auraParticlesRef.current.length > 0) {
          if (noMotion) {
            ctx.strokeStyle = W1_PALETTE.light_orange
            ctx.strokeRect(HERO_SCREEN_X - 18, WALKING_LINE_Y - 62, 36, 36)
          } else {
            for (const p of auraParticlesRef.current) {
              const pt = sampleChargeAuraParticle(p, chargeProg)
              ctx.fillStyle = pt.color
              ctx.fillRect(pt.x, pt.y, pt.size, pt.size)
            }
          }
        }
        const muzzle = dir.getMuzzleWorldPos()
        const mx = worldToScreenX(muzzle.x, st.cameraX)
        const orbD = computeBeamOrbDiameter(chargeProg)
        const half = Math.floor(orbD / 2)
        ctx.fillStyle = W1_PALETTE.visor_cyan
        ctx.fillRect(mx - half - 1, muzzle.y - half - 1, orbD + 2, orbD + 2)
        ctx.fillStyle = W1_PALETTE.orange
        ctx.fillRect(mx - half, muzzle.y - half, orbD, orbD)
        ctx.fillStyle = W1_PALETTE.light_orange
        ctx.fillRect(
          mx - Math.max(1, half - 2),
          muzzle.y - Math.max(1, half - 2),
          Math.max(2, orbD - 4),
          Math.max(2, orbD - 4)
        )
        ctx.fillStyle = W1_PALETTE.cream
        ctx.fillRect(
          mx - Math.max(1, Math.floor(half / 2)),
          muzzle.y - Math.max(1, Math.floor(half / 2)),
          Math.max(2, half),
          Math.max(2, half)
        )
      }

      if (st.phase === 'BEAM_EXTEND' || st.phase === 'BEAM_SUSTAIN' || st.phase === 'BEAM_FADE') {
        const muzzle = dir.getMuzzleWorldPos()
        const mx = worldToScreenX(muzzle.x, st.cameraX) + (st.heroRecoilX || 0)
        const my = muzzle.y + shakeY
        const len = Math.max(0, st.beamLength)
        const prog =
          st.phase === 'BEAM_EXTEND'
            ? Math.min(1, len / Math.max(1, st.beamTargetLength || 1))
            : st.phase === 'BEAM_FADE'
              ? computeBeamFadeProgress(st.beamElapsedMs)
              : 1
        const scaleT = computeBeamThicknessScale(st.phase, prog)
        const outerH = Math.max(2, roundPos(SPECIAL_BEAM_THICKNESS.outer * scaleT))
        const midH = Math.max(1, roundPos(SPECIAL_BEAM_THICKNESS.mid * scaleT))
        const coreH = Math.max(1, roundPos(SPECIAL_BEAM_THICKNESS.core * scaleT))
        const centreH = Math.max(1, roundPos(SPECIAL_BEAM_THICKNESS.centre * scaleT))
        const flowOff = computeBeamFlowOffset(st.beamElapsedMs, noMotion)

        if (len > 0 && outerH > 0) {
          for (let xOff = 0; xOff < len; xOff += 4) {
            const rip = computeBeamEdgeRipple(xOff, st.beamElapsedMs, noMotion)
            const segW = Math.min(4, len - xOff)
            ctx.fillStyle = W1_PALETTE.visor_cyan
            ctx.fillRect(mx + xOff, my - Math.floor(outerH / 2) - 1 + rip, segW, 1)
            ctx.fillRect(mx + xOff, my + Math.ceil(outerH / 2) + rip, segW, 1)
          }
          ctx.fillStyle = W1_PALETTE.orange
          ctx.fillRect(mx, my - Math.floor(outerH / 2), len, outerH)
          ctx.fillStyle = W1_PALETTE.light_orange
          ctx.fillRect(mx, my - Math.floor(midH / 2), len, midH)

          for (let sx = 0; sx < len; sx += 2) {
            if (((sx - flowOff) & 7) < 3) {
              ctx.fillStyle = W1_PALETTE.cream
              ctx.fillRect(mx + sx, my - Math.floor(midH / 2) + (sx % 4 === 0 ? 1 : 0), 1, Math.max(1, midH - 2))
            }
          }

          ctx.fillStyle = W1_PALETTE.cream
          ctx.fillRect(mx, my - Math.floor(coreH / 2), len, coreH)
          ctx.fillStyle = W1_PALETTE.white
          ctx.fillRect(mx, my - Math.floor(centreH / 2), len, centreH)

          const tipR = Math.max(3, Math.floor(outerH / 2) + 1)
          ctx.fillStyle = W1_PALETTE.visor_cyan
          ctx.fillRect(mx + len - tipR - 1, my - tipR - 1, tipR * 2 + 2, tipR * 2 + 2)
          ctx.fillStyle = W1_PALETTE.cream
          ctx.fillRect(mx + len - tipR, my - tipR, tipR * 2, tipR * 2)
          ctx.fillStyle = W1_PALETTE.white
          ctx.fillRect(
            mx + len - Math.max(1, tipR - 2),
            my - Math.max(1, tipR - 2),
            Math.max(2, tipR),
            Math.max(2, tipR)
          )
        }

        if (st.phase === 'BEAM_SUSTAIN' && beamCracksRef.current.length > 0) {
          ctx.strokeStyle = W1_PALETTE.outline
          ctx.lineWidth = 1
          for (const cr of beamCracksRef.current) {
            ctx.beginPath()
            ctx.moveTo(worldToScreenX(cr.x0, st.cameraX), cr.y0)
            ctx.lineTo(worldToScreenX(cr.x1, st.cameraX), cr.y1)
            ctx.stroke()
          }
        }
      }

      if (st.phase === 'SPECIAL_CHARGE' && auraParticlesRef.current.length > 0) {
        const chargeProg = Math.min(1, st.specialChargeElapsedMs / Math.max(1, SPECIAL_CHARGE_MS))
        if (noMotion) {
          ctx.strokeStyle = W1_PALETTE.light_orange
          ctx.strokeRect(HERO_SCREEN_X - 18, WALKING_LINE_Y - 62, 36, 36)
        } else {
          for (const p of auraParticlesRef.current) {
            const pt = sampleChargeAuraParticle(p, chargeProg)
            ctx.fillStyle = pt.color
            ctx.fillRect(pt.x, pt.y, pt.size, pt.size)
          }
        }
      }

      for (const p of particleFxRef.current) {
        const lifeRatio = 1 - p.ageMs / p.lifetimeMs
        const sz = p.size && p.size > 1 && lifeRatio < 0.45 ? 1 : p.size || 1
        ctx.fillStyle = p.color
        ctx.fillRect(worldToScreenX(p.x, st.cameraX), roundPos(p.y), sz, sz)
      }

      if (!noMotion && boltStateRef.current.currSet) {
        const elapsedSinceSwitch = boltStateRef.current.clockMs - boltStateRef.current.lastSwitchMs
        const crossT = boltStateRef.current.prevSet
          ? Math.min(1, elapsedSinceSwitch / SPECIAL_BOLT_CROSSFADE_MS)
          : 1
        const drawBoltSet = (set, alpha) => {
          if (!set || alpha <= 0.05) return
          ctx.save()
          ctx.globalAlpha = alpha
          for (const bolt of set) {
            for (let i = 0; i < bolt.points.length - 1; i++) {
              const a = bolt.points[i]
              const b = bolt.points[i + 1]
              ctx.strokeStyle = W1_PALETTE.visor_cyan
              ctx.lineWidth = 1
              ctx.beginPath()
              ctx.moveTo(a.x + 1, a.y)
              ctx.lineTo(b.x + 1, b.y)
              ctx.stroke()

              ctx.strokeStyle = W1_PALETTE.cream
              ctx.beginPath()
              ctx.moveTo(a.x, a.y)
              ctx.lineTo(b.x, b.y)
              ctx.stroke()
            }
          }
          ctx.restore()
        }
        if (boltStateRef.current.prevSet && crossT < 1) {
          drawBoltSet(boltStateRef.current.prevSet, 1 - crossT)
        }
        drawBoltSet(boltStateRef.current.currSet, crossT)
      }

      for (const fx of fxListRef.current) {
        const sx = worldToScreenX(fx.worldX, st.cameraX)
        if (fx.kind === 'deflect_spark') {
          ctx.fillStyle = W1_PALETTE.visor_cyan
          ctx.fillRect(sx - 3, roundPos(fx.y) - 1, 6, 2)
          ctx.fillRect(sx - 1, roundPos(fx.y) - 3, 2, 6)
        } else {
          const sp = bundle.getSprite(fx.spriteKey)
          if (sp?.image) {
            const sc = fx.scale || 1
            ctx.drawImage(
              sp.image,
              fx.player.frameIndex * sp.frameWidth,
              0,
              sp.frameWidth,
              sp.frameHeight,
              roundPos(sx - sp.pivot.x * sc),
              roundPos(fx.y - sp.pivot.y * sc),
              sp.frameWidth * sc,
              sp.frameHeight * sc
            )
          }
        }
      }

      // Top HUD bar (y 0..24): Q x/N pips
      const totalPips = st.includeBossAtEnd ? st.totalQuests + 1 : st.totalQuests
      const hudWidth = Math.max(82, 62 + totalPips * 11)
      ctx.fillStyle = W1_PALETTE.outline
      ctx.fillRect(8, 5, hudWidth, 15)
      ctx.fillStyle = W1_PALETTE.steel_dark
      ctx.fillRect(9, 6, hudWidth - 2, 13)
      ctx.fillStyle = W1_PALETTE.cream
      ctx.font = '8px monospace'
      const qLabel =
        st.enemy?.isBoss || st.questIndex > st.totalQuests
          ? 'BOSS'
          : `Q ${Math.min(st.questIndex, st.totalQuests)}/${st.totalQuests}`
      ctx.fillText(qLabel, 13, 15)

      for (let i = 1; i <= totalPips; i++) {
        const px = 62 + (i - 1) * 11
        const isBossPip = st.includeBossAtEnd && i === st.totalQuests + 1
        ctx.fillStyle =
          st.phase === 'CLEARED' || i < st.questIndex
            ? W1_PALETTE.light_olive
            : i === st.questIndex
              ? isBossPip || st.enemy?.isBoss
                ? W1_PALETTE.orange
                : W1_PALETTE.visor_cyan
              : W1_PALETTE.steel
        ctx.fillRect(px, 9, 8, 7)
      }

      if (st.specialBannerTimerMs > 0) {
        const elapsedB = SPECIAL_BANNER_MS - st.specialBannerTimerMs
        const bAlpha =
          elapsedB < 150
            ? elapsedB / 150
            : st.specialBannerTimerMs < 200
              ? st.specialBannerTimerMs / 200
              : 1
        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, bAlpha))
        drawNineSlicePanel(ctx, bundle.getSprite('ui_question_panel'), 145, 28, 190, 24, 8)
        ctx.fillStyle = W1_PALETTE.cream
        ctx.font = '8px monospace'
        ctx.fillText(st.specialBannerName || 'SEMICOLON BARRAGE', 184, 43)
        ctx.restore()
      }

      if (st.phase === 'QUEST_FAILED') {
        ctx.fillStyle = W1_PALETTE.outline
        ctx.fillRect(175, 84, 130, 22)
        ctx.fillStyle = W1_PALETTE.orange
        ctx.fillRect(177, 86, 126, 18)
        ctx.fillStyle = W1_PALETTE.white
        ctx.fillText('QUEST FAILED', 202, 98)
      } else if (st.phase === 'BOSS_INCOMING') {
        ctx.fillStyle = W1_PALETTE.outline
        ctx.fillRect(175, 84, 130, 22)
        ctx.fillStyle = W1_PALETTE.steel_dark
        ctx.fillRect(177, 86, 126, 18)
        ctx.fillStyle = W1_PALETTE.light_orange
        ctx.fillText('BOSS INCOMING', 198, 98)
      } else if (st.bannerText) {
        if (st.bannerText === 'SPECIAL HIT!') {
          ctx.save()
          const ex = worldToScreenX(st.enemy.worldX, st.cameraX)
          ctx.translate(Math.max(40, Math.min(340, ex - 48)), 76)
          ctx.scale(2, 2)
          ctx.fillStyle = W1_PALETTE.outline
          ctx.fillText('SPECIAL HIT!', 1, 1)
          ctx.fillStyle = W1_PALETTE.light_orange
          ctx.fillText('SPECIAL HIT!', 0, 0)
          ctx.restore()
        } else {
          ctx.fillStyle = W1_PALETTE.outline
          ctx.fillRect(175, 48, 130, 20)
          ctx.fillStyle = W1_PALETTE.orange
          ctx.fillRect(177, 50, 126, 16)
          ctx.fillStyle = W1_PALETTE.white
          ctx.fillText(st.bannerText, 198, 61)
        }
      }

      renderOverlayRef.current?.(ctx, { dir, state: st, bundle, players })
    },
    [art, theme]
  )

  return (
    <CombatStageCanvas
      onUpdate={onUpdate}
      onRender={onRender}
      ariaLabel={ariaLabel}
      className={className}
      fillWidth={fillWidth}
    />
  )
}

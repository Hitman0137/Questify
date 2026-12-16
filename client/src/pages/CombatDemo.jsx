import { useCallback, useEffect, useRef, useState } from 'react'
import { createAnimPlayer, loadWorldManifest, W1_PALETTE } from '../game/assets/manifestLoader'
import { createCombatAnimPlayer } from '../game/combat/combatAnim'
import {
  computeBeamEdgeRipple,
  computeBeamFadeProgress,
  computeBeamFlowOffset,
  computeBeamOrbDiameter,
  computeBeamThicknessScale,
  createBeamDustParticles,
  createBeamGroundCracks,
  createBeamSustainSparks,
} from '../game/combat/beamFx'
import {
  HERO_HURT_FPS_SCALE,
  HERO_MINUS_ONE_MS,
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
} from '../game/combat/combatConfig'
import { createEncounterDirector } from '../game/combat/encounterDirector'
import { computeOpaqueBoundsFromPixels } from '../game/combat/hitboxes'
import { createDemoOutcomeProvider } from '../game/combat/outcomeProvider'
import { drawEnemyProjectile, drawNormalBullet, getActiveBullets } from '../game/combat/projectiles'
import {
  computeChargeGroundEllipse,
  computeSpecialDimAlpha,
  createChargeAuraParticles,
  createFizzleDots,
  createImpactShards,
  createTrailEmbers,
  generateSpecialBoltSet,
  sampleChargeAuraParticle,
} from '../game/combat/specialFx'
import {
  createWorldProps,
  drawWorldProp,
  getGroundTileOffset,
  worldToScreenX,
} from '../game/combat/worldScroll'
import GameCanvas from '../game/engine/GameCanvas'
import {
  computeGroundedY,
  computeIntegerScale,
  GROUND_TILE_PERIOD,
  roundPos,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WALKING_LINE_Y,
} from '../game/engine/scaling'
import Hearts from '../game/ui/Hearts'
import SpecialMeter from '../game/ui/SpecialMeter'
import { drawHealthBar } from '../game/ui/visualHelpers'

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

function drawNineSlicePanel(ctx, sprite, x, y, w, h, border = 8) {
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

const QUESTION_BOX = { x: 60, y: 42, w: 360, h: 132 }
const OPTION_BOXES = [
  { x: 74, y: 84, w: 332, h: 22 },
  { x: 74, y: 110, w: 332, h: 22 },
  { x: 74, y: 136, w: 332, h: 22 },
]

/**
 * DEMO ONLY: Dev-only showcase for Day 20B combat hit detection & scrolling quest flow.
 * DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
 */
export default function CombatDemo() {
  const [questIndex, setQuestIndex] = useState(1)
  const [phase, setPhase] = useState('APPROACH')
  const [displayLives, setDisplayLives] = useState(MAX_DISPLAY_LIVES)
  const [specialMeter, setSpecialMeter] = useState(0)
  const [showHitboxes, setShowHitboxes] = useState(false)
  const [slowMotion, setSlowMotion] = useState(false)
  const [autoPlay, setAutoPlay] = useState(false)
  const [specialStyle, setSpecialStyle] = useState(SPECIAL_STYLE)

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
  const outcomeProviderRef = useRef(createDemoOutcomeProvider())
  const specialQuestionRef = useRef(null)
  const stageBoxRef = useRef(null)
  const showHitboxesRef = useRef(showHitboxes)
  const slowMotionRef = useRef(slowMotion)
  const autoPlayRef = useRef(autoPlay)
  const outcomeArmedQuestRef = useRef(null)

  useEffect(() => {
    showHitboxesRef.current = showHitboxes
  }, [showHitboxes])

  useEffect(() => {
    slowMotionRef.current = slowMotion
  }, [slowMotion])

  useEffect(() => {
    autoPlayRef.current = autoPlay
  }, [autoPlay])

  const initDirector = useCallback((bundle) => {
    const spriteKeys = [
      'hero_w1_sergeant',
      'enemy_w1_nan_slime',
      'enemy_w1_typo_bug',
      'boss_w1_syntax_golem',
    ]
    const sidecars = {}
    const pixelBoundsBySprite = {}
    for (const k of spriteKeys) {
      const sp = bundle.getSprite(k)
      sidecars[k] = sp
      pixelBoundsBySprite[k] = extractIdleFrameBounds(sp)
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    directorRef.current = createEncounterDirector({
      sidecars,
      pixelBoundsBySprite,
      reducedMotion,
    })

    playersRef.current = {
      hero: createCombatAnimPlayer(bundle.getSprite('hero_w1_sergeant'), 'idle'),
      enemy_w1_nan_slime: createCombatAnimPlayer(bundle.getSprite('enemy_w1_nan_slime'), 'idle'),
      enemy_w1_typo_bug: createCombatAnimPlayer(bundle.getSprite('enemy_w1_typo_bug'), 'idle'),
      boss_w1_syntax_golem: createCombatAnimPlayer(bundle.getSprite('boss_w1_syntax_golem'), 'idle'),
      projSpecial: createAnimPlayer(bundle.getSprite('fx_special_byte_proj'), 'idle', { loop: true }),
      shockwave: createAnimPlayer(bundle.getSprite('fx_shockwave'), 'idle', { loop: true }),
    }
    fxListRef.current = []
    auraParticlesRef.current = []
    particleFxRef.current = []
    beamCracksRef.current = []
    beamSmokeClockRef.current = 0
    boltStateRef.current = { lastGenIdx: -1, lastSwitchMs: 0, prevSet: null, currSet: null, clockMs: 0 }
    outcomeProviderRef.current.clear()
    specialQuestionRef.current = null
    outcomeArmedQuestRef.current = null
    setQuestIndex(1)
    setPhase('APPROACH')
    setDisplayLives(MAX_DISPLAY_LIVES)
    setSpecialMeter(0)
  }, [])

  useEffect(() => {
    let active = true
    const provider = outcomeProviderRef.current
    loadWorldManifest('w1').then((bundle) => {
      if (!active) return
      bundleRef.current = bundle
      initDirector(bundle)
    })
    return () => {
      active = false
      provider.clear()
    }
  }, [initDirector])

  const triggerOutcome = useCallback((correct) => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'ENGAGED') return
    outcomeProviderRef.current.resolveDemoOutcome(dir.state.questIndex, correct)
  }, [])

  const triggerSpecial = useCallback(() => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'ENGAGED' || dir.state.specialMeter < 5) return
    if (dir.enterSpecialQuestion()) {
      specialQuestionRef.current = outcomeProviderRef.current.getSpecialQuestion(dir.state.questIndex)
      setPhase('SPECIAL_QUESTION')
    }
  }, [])

  const answerSpecialQuestion = useCallback((choiceIndex) => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'SPECIAL_QUESTION') return
    outcomeProviderRef.current.requestSpecialOutcome(dir.state.questIndex, choiceIndex).then((res) => {
      specialQuestionRef.current = null
      dir.submitSpecialOutcome(res)
      setSpecialMeter(res.specialMeter)
    })
  }, [])

  const handleDebugFillMeter = useCallback(() => {
    const dir = directorRef.current
    const val = outcomeProviderRef.current.debugFillMeter()
    setSpecialMeter(val)
    if (dir) dir.setSpecialMeter(val)
  }, [])

  const handleToggleSpecialStyle = useCallback(() => {
    setSpecialStyle((prev) => {
      const next = prev === 'beam' ? 'barrage' : 'beam'
      directorRef.current?.setSpecialStyle(next)
      return next
    })
  }, [])

  const handleReset = useCallback(() => {
    if (bundleRef.current) {
      initDirector(bundleRef.current)
    }
  }, [initDirector])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      const key = e.key.toLowerCase()
      if (key === 'c') triggerOutcome(true)
      else if (key === 'w') triggerOutcome(false)
      else if (key === 's') triggerSpecial()
      else if (key === '1') answerSpecialQuestion(0)
      else if (key === '2') answerSpecialQuestion(1)
      else if (key === '3') answerSpecialQuestion(2)
      else if (key === 'h') setShowHitboxes((v) => !v)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [triggerOutcome, triggerSpecial, answerSpecialQuestion])

  const onUpdate = useCallback((rawDt) => {
    const dir = directorRef.current
    const bundle = bundleRef.current
    const players = playersRef.current
    if (!dir || !bundle || !players.hero) return

    const dt = slowMotionRef.current ? rawDt * 0.25 : rawDt
    const st = dir.state
    const enemyPlayer = players[st.enemy.spriteKey]

    // Arm DEMO OUTCOME PROVIDER once per ENGAGED turn
    if (st.phase === 'ENGAGED' && outcomeArmedQuestRef.current !== st.questIndex) {
      const armedQuest = st.questIndex
      outcomeArmedQuestRef.current = armedQuest
      outcomeProviderRef.current.requestAttackOutcome(armedQuest).then((res) => {
        outcomeArmedQuestRef.current = null
        dir.submitOutcome(res)
        setSpecialMeter(res.specialMeter)
      })
      if (autoPlayRef.current) {
        triggerOutcome(true)
      }
    } else if (st.phase === 'ENGAGED' && autoPlayRef.current && outcomeArmedQuestRef.current === st.questIndex) {
      triggerOutcome(true)
    }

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

    // Spawn visual FX events emitted by director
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
        auraParticlesRef.current = createChargeAuraParticles(
          101 + st.questIndex,
          ev.worldX,
          ev.y
        )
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

    // Beam extend/sustain smoke puffs along beam bottom edge (2-3 per 100 ms)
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

    // Fire trail embers & lightning bolt updates while special bullets are in flight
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

    setQuestIndex(Math.min(TOTAL_QUEST_COUNT + 1, st.questIndex))
    setPhase(st.phase)
    setDisplayLives(st.displayLives)
    setSpecialMeter(st.specialMeter)
  }, [triggerOutcome])

  const onRender = useCallback((ctx) => {
    const dir = directorRef.current
    const bundle = bundleRef.current
    const players = playersRef.current
    if (!dir || !bundle || !players.hero) return

    const st = dir.state
    const shakeMag = st.shakePx || 2
    const shakeX = st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? shakeMag : -Math.max(1, Math.floor(shakeMag / 2))) : 0
    const shakeY = (st.stageShakeY || 0) + (st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 1 : -1) : 0)

    // 1. Fixed far background + optional mid/near
    const farTex = bundle.getTexture('bg_w1_far')
    if (farTex?.image) ctx.drawImage(farTex.image, 0, shakeY)
    for (const midName of ['bg_w1_mid', 'bg_w1_near']) {
      const tex = bundle.getTexture(midName)
      if (tex?.image) ctx.drawImage(tex.image, 0, shakeY)
    }

    // 2. Ground band scrolling 1:1 with 32 px period
    const groundTex = bundle.getTexture('bg_w1_ground')
    const gx = getGroundTileOffset(st.cameraX)
    if (groundTex?.image) {
      ctx.drawImage(groundTex.image, -gx + shakeX, WALKING_LINE_Y + shakeY)
      if (gx > 0) {
        ctx.drawImage(
          groundTex.image,
          0,
          0,
          GROUND_TILE_PERIOD,
          70,
          STAGE_WIDTH - gx + shakeX,
          WALKING_LINE_Y + shakeY,
          GROUND_TILE_PERIOD,
          70
        )
      }
    } else {
      ctx.fillStyle = W1_PALETTE.olive
      ctx.fillRect(0, WALKING_LINE_Y + shakeY, STAGE_WIDTH, 70)
    }

    // 3. Deterministic props standing on y = 200
    for (const prop of propsRef.current) {
      const sx = worldToScreenX(prop.worldX, st.cameraX) + shakeX
      drawWorldProp(ctx, prop, sx, WALKING_LINE_Y + shakeY)
    }

    // 3b. Special dim overlay + charge dithered ellipse on ground
    const dimAlpha = computeSpecialDimAlpha({
      active: st.specialDimActive,
      elapsedMs: st.specialDimElapsedMs,
      fadeOutElapsedMs: st.specialDimFadeOutMs,
      reducedMotion: st.reducedMotion,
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

    // 4. Hero (fixed screen x = 72 + recoil + knockback)
    const heroSp = bundle.getSprite('hero_w1_sergeant')
    if (heroSp?.image) {
      const dx = roundPos(HERO_SCREEN_X + (st.heroRecoilX || 0) + (st.heroKnockbackX || 0) - heroSp.pivot.x) + shakeX
      const dy = computeGroundedY(heroSp.pivot.y, WALKING_LINE_Y) + shakeY
      if (st.heroHurtFlashFrames > 0 && !st.reducedMotion && typeof document !== 'undefined') {
        if (!heroTintCanvasRef.current) {
          heroTintCanvasRef.current = document.createElement('canvas')
        }
        const scratch = heroTintCanvasRef.current
        if (scratch.width !== heroSp.frameWidth || scratch.height !== heroSp.frameHeight) {
          scratch.width = heroSp.frameWidth
          scratch.height = heroSp.frameHeight
        }
        const sctx = scratch.getContext('2d')
        if (sctx) {
          sctx.clearRect(0, 0, heroSp.frameWidth, heroSp.frameHeight)
          sctx.globalCompositeOperation = 'source-over'
          sctx.globalAlpha = 1
          sctx.drawImage(
            heroSp.image,
            players.hero.frameIndex * heroSp.frameWidth,
            0,
            heroSp.frameWidth,
            heroSp.frameHeight,
            0,
            0,
            heroSp.frameWidth,
            heroSp.frameHeight
          )
          sctx.globalCompositeOperation = 'source-atop'
          sctx.globalAlpha = 0.6
          sctx.fillStyle = W1_PALETTE.white
          sctx.fillRect(0, 0, heroSp.frameWidth, heroSp.frameHeight)
          ctx.drawImage(scratch, dx, dy)
        }
      } else {
        ctx.drawImage(
          heroSp.image,
          players.hero.frameIndex * heroSp.frameWidth,
          0,
          heroSp.frameWidth,
          heroSp.frameHeight,
          dx,
          dy,
          heroSp.frameWidth,
          heroSp.frameHeight
        )
      }
    }

    // Floating "-1" heart text above hero for 700 ms
    if (st.heroMinusOneTimerMs > 0) {
      const rise = Math.round(((HERO_MINUS_ONE_MS - st.heroMinusOneTimerMs) / HERO_MINUS_ONE_MS) * 14)
      ctx.fillStyle = W1_PALETTE.outline
      ctx.font = '8px monospace'
      ctx.fillText('-1', HERO_SCREEN_X - 5, WALKING_LINE_Y - 76 - rise + 1)
      ctx.fillStyle = W1_PALETTE.orange
      ctx.fillText('-1', HERO_SCREEN_X - 6, WALKING_LINE_Y - 76 - rise)
    }

    // 5. Current enemy
    const enemy = st.enemy
    const enemySp = bundle.getSprite(enemy.spriteKey)
    const enemyPlayer = players[enemy.spriteKey]
    if (enemy && enemy.state !== 'removed' && enemySp?.image && enemyPlayer) {
      const exScreen = worldToScreenX(enemy.worldX, st.cameraX)
      const fIdx = st.motion.forceIdle0 ? 0 : enemyPlayer.frameIndex
      const dx = roundPos(exScreen - enemySp.pivot.x) + shakeX
      const dy = computeGroundedY(enemySp.pivot.y, WALKING_LINE_Y) + roundPos(st.motion.yOff) + shakeY
      ctx.drawImage(
        enemySp.image,
        fIdx * enemySp.frameWidth,
        0,
        enemySp.frameWidth,
        enemySp.frameHeight,
        dx,
        dy,
        enemySp.frameWidth,
        enemySp.frameHeight
      )

      // Runtime enemy health bar above enemy
      const hb = dir.getEnemyHurtbox()
      if (hb && enemy.hp > 0) {
        const barX = worldToScreenX(hb.x + hb.width / 2, st.cameraX) - 18
        const barY = Math.max(26, hb.y - 10)
        drawHealthBar(ctx, barX, barY, 36, 5, enemy.hp, enemy.maxHp, W1_PALETTE.orange)
      }
    }

    // 6. Projectiles (hero + enemy)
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

    // 7. FX (sprites, charge aura, beam, embers, shards, fizzle, lightning bolts)
    if (st.phase === 'BEAM_CHARGE') {
      const chargeProg = Math.min(1, st.beamElapsedMs / Math.max(1, SPECIAL_BEAM_CHARGE_MS))
      if (auraParticlesRef.current.length > 0) {
        if (st.reducedMotion) {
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
      ctx.fillRect(mx - Math.max(1, half - 2), muzzle.y - Math.max(1, half - 2), Math.max(2, orbD - 4), Math.max(2, orbD - 4))
      ctx.fillStyle = W1_PALETTE.cream
      ctx.fillRect(mx - Math.max(1, Math.floor(half / 2)), muzzle.y - Math.max(1, Math.floor(half / 2)), Math.max(2, half), Math.max(2, half))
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
      const flowOff = computeBeamFlowOffset(st.beamElapsedMs, st.reducedMotion)

      if (len > 0 && outerH > 0) {
        // 1px cyan edge lines + ripple
        for (let xOff = 0; xOff < len; xOff += 4) {
          const rip = computeBeamEdgeRipple(xOff, st.beamElapsedMs, st.reducedMotion)
          const segW = Math.min(4, len - xOff)
          ctx.fillStyle = W1_PALETTE.visor_cyan
          ctx.fillRect(mx + xOff, my - Math.floor(outerH / 2) - 1 + rip, segW, 1)
          ctx.fillRect(mx + xOff, my + Math.ceil(outerH / 2) + rip, segW, 1)
        }
        ctx.fillStyle = W1_PALETTE.orange
        ctx.fillRect(mx, my - Math.floor(outerH / 2), len, outerH)
        ctx.fillStyle = W1_PALETTE.light_orange
        ctx.fillRect(mx, my - Math.floor(midH / 2), len, midH)

        // Scrolling checker-dithered energy stripes inside mid band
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

        // Rounded tip orb at beam head
        const tipR = Math.max(3, Math.floor(outerH / 2) + 1)
        ctx.fillStyle = W1_PALETTE.visor_cyan
        ctx.fillRect(mx + len - tipR - 1, my - tipR - 1, tipR * 2 + 2, tipR * 2 + 2)
        ctx.fillStyle = W1_PALETTE.cream
        ctx.fillRect(mx + len - tipR, my - tipR, tipR * 2, tipR * 2)
        ctx.fillStyle = W1_PALETTE.white
        ctx.fillRect(mx + len - Math.max(1, tipR - 2), my - Math.max(1, tipR - 2), Math.max(2, tipR), Math.max(2, tipR))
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
      if (st.reducedMotion) {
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

    if (!st.reducedMotion && boltStateRef.current.currSet) {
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

    // 8. Top HUD bar (y 0..24): Q n/6 pips + boss pip
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(8, 5, 134, 15)
    ctx.fillStyle = W1_PALETTE.steel_dark
    ctx.fillRect(9, 6, 132, 13)
    ctx.fillStyle = W1_PALETTE.cream
    ctx.font = '8px monospace'
    const qLabel = st.questIndex > TOTAL_QUEST_COUNT ? 'BOSS' : `Q ${st.questIndex}/${TOTAL_QUEST_COUNT}`
    ctx.fillText(qLabel, 13, 15)

    for (let i = 1; i <= TOTAL_QUEST_COUNT + 1; i++) {
      const px = 62 + (i - 1) * 11
      const isBossPip = i === TOTAL_QUEST_COUNT + 1
      ctx.fillStyle =
        i < st.questIndex
          ? W1_PALETTE.light_olive
          : i === st.questIndex
            ? isBossPip
              ? W1_PALETTE.orange
              : W1_PALETTE.visor_cyan
            : W1_PALETTE.steel
      ctx.fillRect(px, 9, 8, 7)
    }

    // Special name banner ("SEMICOLON BARRAGE") at top centre for 800 ms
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

    // Status banners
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

    // Special question 9-slice overlay on canvas
    if (st.phase === 'SPECIAL_QUESTION' && specialQuestionRef.current) {
      const q = specialQuestionRef.current
      const panelSp = bundle.getSprite('ui_question_panel')
      drawNineSlicePanel(ctx, panelSp, QUESTION_BOX.x, QUESTION_BOX.y, QUESTION_BOX.w, QUESTION_BOX.h, 8)
      ctx.fillStyle = W1_PALETTE.cream
      ctx.font = '8px monospace'
      ctx.fillText('SPECIAL QUESTION (Press 1-3 or Click)', QUESTION_BOX.x + 14, QUESTION_BOX.y + 18)
      ctx.fillStyle = W1_PALETTE.white
      ctx.fillText(q.prompt.slice(0, 56), QUESTION_BOX.x + 14, QUESTION_BOX.y + 33)

      for (let i = 0; i < Math.min(3, q.options.length); i++) {
        const box = OPTION_BOXES[i]
        ctx.fillStyle = W1_PALETTE.outline
        ctx.fillRect(box.x, box.y, box.w, box.h)
        ctx.fillStyle = W1_PALETTE.steel_dark
        ctx.fillRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2)
        ctx.fillStyle = W1_PALETTE.cream
        ctx.fillText(`${i + 1}. ${q.options[i]}`, box.x + 8, box.y + 14)
      }
    }

    // 9. Optional Hitbox Debug Overlay (H)
    if (showHitboxesRef.current) {
      ctx.strokeStyle = W1_PALETTE.visor_cyan
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, WALKING_LINE_Y + 0.5)
      ctx.lineTo(STAGE_WIDTH, WALKING_LINE_Y + 0.5)
      ctx.stroke()

      const muzzle = dir.getMuzzleWorldPos()
      const mx = worldToScreenX(muzzle.x, st.cameraX)
      ctx.fillStyle = W1_PALETTE.white
      ctx.fillRect(mx - 1, muzzle.y - 1, 3, 3)

      const heroHb = dir.getHeroHurtbox()
      if (heroHb) {
        ctx.strokeStyle = W1_PALETTE.visor_cyan
        ctx.strokeRect(worldToScreenX(heroHb.x, st.cameraX) + 0.5, heroHb.y + 0.5, heroHb.width, heroHb.height)
      }

      const hb = dir.getEnemyHurtbox()
      if (hb) {
        ctx.strokeStyle = W1_PALETTE.light_olive
        ctx.strokeRect(worldToScreenX(hb.x, st.cameraX) + 0.5, hb.y + 0.5, hb.width, hb.height)
      }
      const db = dir.getEnemyDeflectBox()
      if (db) {
        ctx.strokeStyle = W1_PALETTE.orange
        ctx.strokeRect(worldToScreenX(db.x, st.cameraX) + 0.5, db.y + 0.5, db.width, db.height)
      }
      for (const b of getActiveBullets(st.pool)) {
        ctx.strokeStyle = W1_PALETTE.cream
        ctx.strokeRect(worldToScreenX(b.x, st.cameraX) + 0.5, roundPos(b.y) + 0.5, b.width, b.height)
      }

      ctx.fillStyle = W1_PALETTE.white
      ctx.font = '8px monospace'
      ctx.fillText(
        `hero anim: ${players.hero.animName} f${players.hero.localFrame + 1}/${players.hero.animCount} state: ${st.phase}`,
        8,
        32
      )
      ctx.fillText(`special style: ${st.specialStyle}`, 8, 42)
      ctx.fillText(
        `retaliate: spawn ${st.retaliateSpawnMs ?? 'none'} contact ${st.retaliateContactMs ?? 'none'} fallback ${st.retaliateFallbackUsed ? 'yes' : 'no'}`,
        8,
        52
      )
      if (st.heroHurtMissingWarning) {
        ctx.fillStyle = W1_PALETTE.light_orange
        ctx.fillText('warn: hero sidecar missing hurt anim (using idle+flash)', 8, 62)
      }
    }
  }, [])

  const handleStageClick = useCallback((e) => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'SPECIAL_QUESTION' || !stageBoxRef.current) return
    const rect = stageBoxRef.current.getBoundingClientRect()
    const scaleLayout = computeIntegerScale(rect.width, rect.height, STAGE_WIDTH, STAGE_HEIGHT)
    const sx = (e.clientX - rect.left - scaleLayout.offsetX) / scaleLayout.scale
    const sy = (e.clientY - rect.top - scaleLayout.offsetY) / scaleLayout.scale
    for (let i = 0; i < OPTION_BOXES.length; i++) {
      const b = OPTION_BOXES[i]
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
        answerSpecialQuestion(i)
        break
      }
    }
  }, [answerSpecialQuestion])

  const canUseSpecial = specialMeter >= 5 && phase === 'ENGAGED'

  return (
    <section className="space-y-3 py-4">
      <div className="p-3 border border-neon-amber/60 bg-surface-low rounded text-xs font-label text-neon-amber">
        DEMO ONLY — DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Hearts lives={displayLives} maxLives={MAX_DISPLAY_LIVES} />
        <span className="text-xs font-mono text-text-secondary px-2">
          {questIndex > TOTAL_QUEST_COUNT ? 'BOSS' : `Q${questIndex}/6`} · {phase}
        </span>
        <button
          type="button"
          onClick={() => triggerOutcome(true)}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-mint text-xs disabled:opacity-40"
        >
          Answer correct (C)
        </button>
        <button
          type="button"
          onClick={() => triggerOutcome(false)}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-coral text-xs disabled:opacity-40"
        >
          Answer wrong (W)
        </button>
        <button
          type="button"
          onClick={triggerSpecial}
          disabled={!canUseSpecial}
          className="px-2 py-1 border border-neon-amber text-xs disabled:opacity-40"
        >
          SPECIAL (S)
        </button>
        <button
          type="button"
          onClick={handleDebugFillMeter}
          className="px-2 py-1 border border-neon-amber/60 text-xs"
        >
          Debug: fill meter
        </button>
        <button
          type="button"
          onClick={handleToggleSpecialStyle}
          className="px-2 py-1 border border-neon-cyan/60 text-xs"
        >
          Toggle special style ({specialStyle})
        </button>
        <button
          type="button"
          onClick={() => setAutoPlay((v) => !v)}
          className="px-2 py-1 border border-neon-cyan text-xs"
        >
          Auto-play: {autoPlay ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={handleReset} className="px-2 py-1 border border-steel text-xs">
          Reset
        </button>
        <button
          type="button"
          onClick={() => setShowHitboxes((v) => !v)}
          className="px-2 py-1 border border-neon-cyan text-xs"
        >
          Show hitboxes (H): {showHitboxes ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setSlowMotion((v) => !v)}
          className="px-2 py-1 border border-steel text-xs"
        >
          Slow motion 0.25x: {slowMotion ? 'ON' : 'OFF'}
        </button>
      </div>

      <div
        ref={stageBoxRef}
        onClick={handleStageClick}
        className="relative w-full h-[62vh] min-h-[300px] border border-surface-high rounded overflow-hidden"
      >
        <GameCanvas onUpdate={onUpdate} onRender={onRender} ariaLabel="Combat Demo Stage" />
        <div className="absolute top-1 right-2 flex items-center gap-1.5 pointer-events-none">
          <span className="px-1 py-0.5 bg-black/80 border border-neon-amber/60 text-[9px] font-mono text-neon-amber">
            DEMO
          </span>
          <SpecialMeter value={specialMeter} max={5} />
        </div>
      </div>
    </section>
  )
}

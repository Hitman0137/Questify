import { STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import { sweptRectOverlap } from './aabb.js'
import { computeBeamLength } from './beamFx.js'
import {
  ADVANCE_DISTANCE,
  ADVANCE_SPEED,
  BULLET_SPEED,
  ENEMY_ATTACK_FRAME_BY_ENEMY,
  ENEMY_PROJECTILE_SPEED_BY_ENEMY,
  FAIL_RESTART_SCOPE,
  HERO_ATTACK_FRAME,
  HERO_HIT_SHAKE_PX,
  HERO_HIT_STOP_FRAMES,
  HERO_HURT_FLASH_FRAMES,
  HERO_HURT_MIN_MS,
  HERO_KNOCKBACK_PX,
  HERO_KNOCKBACK_RETURN_MS,
  HERO_MINUS_ONE_MS,
  HERO_SCREEN_X,
  HIT_SHAKE_FRAMES,
  HIT_SHAKE_PX,
  HIT_STOP_FRAMES,
  MAX_DISPLAY_LIVES,
  MUZZLE_OFFSET_X,
  MUZZLE_OFFSET_Y,
  QUEST_FAIL_HOLD_MS,
  QUEST_HOLD_AFTER_DEAD_MS,
  RETALIATE_CONTACT_DEADLINE_MS,
  RETALIATE_TIMEOUT_MS,
  SPECIAL_BANNER_MS,
  SPECIAL_BARRAGE_COUNT,
  SPECIAL_BARRAGE_INTERVAL_MS,
  SPECIAL_BARRAGE_SPREAD_Y,
  SPECIAL_BEAM_CHARGE_MS,
  SPECIAL_BEAM_FADE_MS,
  SPECIAL_BEAM_NAME_W1,
  SPECIAL_BEAM_RECOIL_PX,
  SPECIAL_BEAM_SHAKE_PX,
  SPECIAL_BEAM_SUSTAIN_MS,
  SPECIAL_CHARGE_MS,
  SPECIAL_DAMAGE_MULTIPLIER,
  SPECIAL_FIRE_FRAME,
  SPECIAL_HIT_STOP_FRAMES,
  SPECIAL_HIT_TEXT_MS,
  SPECIAL_NAME_W1,
  SPECIAL_SHAKE_FRAMES,
  SPECIAL_SHAKE_PX,
  SPECIAL_STYLE,
  TOTAL_QUEST_COUNT,
} from './combatConfig.js'
import { createEnemyMotionState, stepCombatEnemyMotion } from './enemyMotion.js'
import { applyDeflectToEnemy, applyHitToEnemy, createEnemyState, stepEnemyState } from './enemyState.js'
import { deriveDeflectBox, deriveHurtboxFromSidecar, resolveSafeEngageDistance } from './hitboxes.js'
import { createBulletPool, despawnBullet, getActiveBullets, getBulletRects, spawnBullet, stepBulletPool } from './projectiles.js'

export function resolveHeroHurtAnim(heroSidecar) {
  const anims = heroSidecar?.animations
  if (!anims) return { anim: 'hurt', fellBack: false }
  if (anims.hurt) return { anim: 'hurt', fellBack: false }
  return { anim: 'idle', fellBack: true }
}

export function resolveHeroSpecialAnim(heroSidecar) {
  const anims = heroSidecar?.animations
  if (!anims) return 'ultimate'
  if (anims.ultimate) return 'ultimate'
  if (anims.attack) return 'attack'
  return 'idle'
}

export function getQuestEnemySpec(
  questIndex,
  {
    totalQuests = TOTAL_QUEST_COUNT,
    includeBossAtEnd = true,
    isBoss = false,
    enemyMaxHp = 1,
    enemySprites = ['enemy_w1_nan_slime', 'enemy_w1_typo_bug'],
    enemyKinds = ['nan_slime', 'typo_bug'],
    bossSpriteKey = 'boss_w1_syntax_golem',
  } = {}
) {
  if (isBoss || (includeBossAtEnd && questIndex > totalQuests)) {
    const safeMaxHp = Number.isInteger(enemyMaxHp) && enemyMaxHp > 0 ? enemyMaxHp : 3
    return { kind: 'syntax_golem', spriteKey: bossSpriteKey, isBoss: true, maxHp: safeMaxHp }
  }
  const idx = Math.max(0, (Number.isInteger(questIndex) ? questIndex : 1) - 1)
  const spriteKey = enemySprites[idx % enemySprites.length] || 'enemy_w1_nan_slime'
  const kind = enemyKinds[idx % enemyKinds.length] || 'nan_slime'
  return { kind, spriteKey, isBoss: false, maxHp: 1 }
}

export function createEncounterDirector({
  sidecars = {},
  pixelBoundsBySprite = {},
  reducedMotion = false,
  failRestartScope = FAIL_RESTART_SCOPE,
  specialStyle = SPECIAL_STYLE,
  totalQuests = TOTAL_QUEST_COUNT,
  initialQuestIndex = 1,
  isBoss = false,
  initialEnemyHp = null,
  enemyMaxHp = 1,
  initialLives = MAX_DISPLAY_LIVES,
  initialStatus = 'active',
  includeBossAtEnd = true,
  autoRestartOnFail = true,
  pauseOnBossIncoming = true,
  heroSpriteKey = 'hero_w1_sergeant',
  enemySprites = ['enemy_w1_nan_slime', 'enemy_w1_typo_bug'],
  enemyKinds = ['nan_slime', 'typo_bug'],
  bossSpriteKey = 'boss_w1_syntax_golem',
} = {}) {
  const pool = createBulletPool()
  const safeTotalQuests = Number.isInteger(totalQuests) && totalQuests > 0 ? totalQuests : TOTAL_QUEST_COUNT
  const safeInitialQuest = Math.max(1, Number.isInteger(initialQuestIndex) ? initialQuestIndex : 1)
  const safeInitialLives = Number.isInteger(initialLives) ? Math.max(0, initialLives) : MAX_DISPLAY_LIVES
  const specConfig = {
    totalQuests: safeTotalQuests,
    includeBossAtEnd,
    isBoss,
    enemyMaxHp: isBoss ? (Number.isInteger(enemyMaxHp) && enemyMaxHp > 0 ? enemyMaxHp : 3) : 1,
    enemySprites,
    enemyKinds,
    bossSpriteKey,
  }

  const spawnQuestEnemy = (questIndex, cameraX, offscreenRightOffset = 36, overrideHp = null) => {
    const spec = getQuestEnemySpec(questIndex, specConfig)
    const worldX = Math.round(cameraX + STAGE_WIDTH + offscreenRightOffset)
    const enemy = createEnemyState({
      id: `q_${questIndex}_${spec.kind}`,
      kind: spec.kind,
      spriteKey: spec.spriteKey,
      worldX,
      maxHp: spec.maxHp,
      isBoss: spec.isBoss,
    })
    if (Number.isInteger(overrideHp)) {
      enemy.hp = Math.max(0, Math.min(enemy.maxHp, overrideHp))
    }
    const motion = createEnemyMotionState(worldX)
    return { enemy, motion }
  }

  const initial = spawnQuestEnemy(safeInitialQuest, 0, 28, initialEnemyHp)
  const startPhase =
    initialStatus === 'cleared'
      ? 'CLEARED'
      : initialStatus === 'defeated'
        ? 'DEFEATED'
        : 'APPROACH'

  if (startPhase === 'CLEARED') {
    initial.enemy.hp = 0
    initial.enemy.state = 'removed'
  }

  const state = {
    phase: startPhase,
    questIndex: safeInitialQuest,
    totalQuests: safeTotalQuests,
    includeBossAtEnd,
    autoRestartOnFail,
    pauseOnBossIncoming,
    heroSpriteKey,
    displayLives: safeInitialLives,
    specialMeter: 0,
    cameraX: 0,
    cameraRawX: 0,
    advanceRemaining: 0,
    nextSpawnedInAdvance: false,
    heroAnim: startPhase === 'DEFEATED' ? 'die' : 'idle',
    heroAttackFrameCount: 0,
    heroAttackElapsed: 0,
    enemyAnim: 'idle',
    enemyAttackElapsed: 0,
    enemyProjectileSpawned: false,
    enemy: initial.enemy,
    motion: initial.motion,
    pendingOutcome: null,
    bulletSpawnedForShot: false,
    flightElapsedMs: 0,
    hitStopFrames: 0,
    shakeFrames: 0,
    shakePx: HIT_SHAKE_PX,
    stageShakeY: 0,
    holdTimerMs: 0,
    retaliateTimerMs: 0,
    retaliateElapsedMs: 0,
    retaliateReactionFired: false,
    retaliateSpawnMs: null,
    retaliateContactMs: null,
    retaliateFallbackUsed: false,
    retaliateDeadlineMs: RETALIATE_CONTACT_DEADLINE_MS,
    pendingLivesDelta: 0,
    heroHurtHoldMs: 0,
    heroHurtFlashFrames: 0,
    heroKnockbackX: 0,
    heroKnockbackTimerMs: 0,
    heroMinusOneTimerMs: 0,
    heroHurtMissingWarning: false,
    failTimerMs: 0,
    bannerText: '',
    bannerTimerMs: 0,
    specialBannerName: SPECIAL_NAME_W1,
    specialBannerTimerMs: 0,
    specialChargeElapsedMs: 0,
    specialDimActive: false,
    specialDimElapsedMs: 0,
    specialDimFadeOutMs: -1,
    specialBarrageFired: 0,
    specialBarrageHits: 0,
    specialBarrageTimerMs: 0,
    specialStyle: specialStyle === 'barrage' ? 'barrage' : 'beam',
    beamElapsedMs: 0,
    beamLength: 0,
    beamTargetLength: 0,
    heroRecoilX: 0,
    fxEvents: [],
    reducedMotion: Boolean(reducedMotion),
    failRestartScope,
    sidecars,
    pixelBoundsBySprite,
    pool,
  }

  const getMuzzleWorldPos = () => ({
    x: Math.round(state.cameraX + HERO_SCREEN_X + MUZZLE_OFFSET_X),
    y: Math.round(WALKING_LINE_Y + MUZZLE_OFFSET_Y),
  })

  const getHeroHurtbox = () => {
    const sc = state.sidecars[state.heroSpriteKey]
    const pb = state.pixelBoundsBySprite[state.heroSpriteKey] || null
    const heroWorldX = Math.round(state.cameraX + HERO_SCREEN_X)
    return deriveHurtboxFromSidecar(sc, heroWorldX, WALKING_LINE_Y, pb, 0)
  }

  const getEnemyHurtbox = () => {
    if (!state.enemy || state.enemy.state === 'removed') return null
    const sc = state.sidecars[state.enemy.spriteKey]
    const pb = state.pixelBoundsBySprite[state.enemy.spriteKey] || null
    return deriveHurtboxFromSidecar(sc, state.enemy.worldX, WALKING_LINE_Y, pb, state.motion.yOff)
  }

  const getEnemyDeflectBox = () => {
    const hb = getEnemyHurtbox()
    return hb ? deriveDeflectBox(hb) : null
  }

  const setSpecialMeter = (meterValue) => {
    state.specialMeter = meterValue
  }

  const setSpecialStyle = (style) => {
    state.specialStyle = style === 'barrage' ? 'barrage' : 'beam'
  }

  const submitOutcome = ({
    correct,
    specialMeter,
    kind = 'normal',
    cleared = null,
    defeated = null,
    lives = null,
    enemyHp = null,
  }) => {
    if (state.phase !== 'ENGAGED') return false
    if (specialMeter !== undefined) {
      state.specialMeter = specialMeter
    }
    const isSpecial = kind === 'special' && Boolean(correct)
    state.pendingOutcome = {
      correct: Boolean(correct),
      kind: isSpecial ? 'special' : 'normal',
      cleared,
      defeated,
      lives,
      enemyHp,
    }
    if (isSpecial) {
      state.heroAnim = resolveHeroSpecialAnim(state.sidecars[state.heroSpriteKey])
      state.specialDimActive = true
      state.specialDimElapsedMs = 0
      state.specialDimFadeOutMs = -1
      state.specialBannerTimerMs = SPECIAL_BANNER_MS
      if (state.specialStyle === 'beam') {
        state.phase = 'BEAM_CHARGE'
        state.beamElapsedMs = 0
        state.beamLength = 0
        state.beamTargetLength = 0
        state.heroRecoilX = 0
        state.specialBannerName = SPECIAL_BEAM_NAME_W1
        state.fxEvents.push({
          type: 'beam_charge_start',
          worldX: Math.round(state.cameraX + HERO_SCREEN_X),
          y: WALKING_LINE_Y - 44,
        })
        return true
      }
      state.phase = 'SPECIAL_CHARGE'
      state.specialChargeElapsedMs = 0
      state.specialBannerName = SPECIAL_NAME_W1
      state.specialBarrageFired = 0
      state.specialBarrageHits = 0
      state.specialBarrageTimerMs = 0
      state.fxEvents.push({
        type: 'special_charge_start',
        worldX: Math.round(state.cameraX + HERO_SCREEN_X),
        y: WALKING_LINE_Y - 44,
      })
      return true
    }
    state.phase = 'FIRE'
    state.heroAnim = 'attack'
    state.heroAttackFrameCount = 0
    state.heroAttackElapsed = 0
    state.bulletSpawnedForShot = false
    return true
  }

  const resetDirector = ({
    lives = MAX_DISPLAY_LIVES,
    questIndex = 1,
    enemyHp = null,
  } = {}) => {
    for (const b of getActiveBullets(state.pool)) {
      despawnBullet(b)
    }
    state.questIndex = Math.max(1, Number.isInteger(questIndex) ? questIndex : 1)
    state.displayLives = Number.isInteger(lives) ? Math.max(0, lives) : MAX_DISPLAY_LIVES
    state.heroAnim = 'idle'
    state.enemyAnim = 'idle'
    state.pendingOutcome = null
    state.bannerText = ''
    state.bannerTimerMs = 0
    state.heroHurtHoldMs = 0
    state.heroHurtFlashFrames = 0
    state.heroKnockbackX = 0
    state.heroKnockbackTimerMs = 0
    state.heroMinusOneTimerMs = 0
    state.hitStopFrames = 0
    state.shakeFrames = 0
    state.stageShakeY = 0
    const next = spawnQuestEnemy(state.questIndex, state.cameraX, 28, enemyHp)
    state.enemy = next.enemy
    state.motion = next.motion
    state.phase = 'APPROACH'
  }

  const forceCleared = () => {
    state.pendingOutcome = null
    state.heroAnim = 'idle'
    if (state.enemy) {
      state.enemy.hp = 0
      state.enemy.state = 'removed'
    }
    state.phase = 'CLEARED'
  }

  const forceDefeated = () => {
    state.pendingOutcome = null
    state.displayLives = 0
    state.heroAnim = 'die'
    state.phase = 'DEFEATED'
  }

  const enterSpecialQuestion = () => {
    if (state.phase !== 'ENGAGED' || state.specialMeter < 5) return false
    state.phase = 'SPECIAL_QUESTION'
    return true
  }

  const submitSpecialOutcome = ({ correct, specialMeter }) => {
    if (state.phase !== 'SPECIAL_QUESTION') return false
    if (specialMeter !== undefined) {
      state.specialMeter = specialMeter
    }
    if (correct) {
      state.pendingOutcome = { correct: true, kind: 'special' }
      state.heroAnim = resolveHeroSpecialAnim(state.sidecars[state.heroSpriteKey])
      state.specialDimActive = true
      state.specialDimElapsedMs = 0
      state.specialDimFadeOutMs = -1
      state.specialBannerTimerMs = SPECIAL_BANNER_MS
      if (state.specialStyle === 'beam') {
        state.phase = 'BEAM_CHARGE'
        state.beamElapsedMs = 0
        state.beamLength = 0
        state.beamTargetLength = 0
        state.heroRecoilX = 0
        state.specialBannerName = SPECIAL_BEAM_NAME_W1
        state.fxEvents.push({
          type: 'beam_charge_start',
          worldX: Math.round(state.cameraX + HERO_SCREEN_X),
          y: WALKING_LINE_Y - 44,
        })
        return true
      }
      state.phase = 'SPECIAL_CHARGE'
      state.specialChargeElapsedMs = 0
      state.specialBannerName = SPECIAL_NAME_W1
      state.specialBarrageFired = 0
      state.specialBarrageHits = 0
      state.specialBarrageTimerMs = 0
      state.fxEvents.push({
        type: 'special_charge_start',
        worldX: Math.round(state.cameraX + HERO_SCREEN_X),
        y: WALKING_LINE_Y - 44,
      })
      return true
    }
    state.bannerText = 'Special failed'
    state.bannerTimerMs = 950
    state.heroAnim = 'idle'
    state.fxEvents.push({
      type: 'fizzle',
      worldX: Math.round(state.cameraX + HERO_SCREEN_X),
      y: WALKING_LINE_Y - 44,
    })
    state.phase = 'ENGAGED'
    return true
  }

  const spawnBarrageBullet = (index) => {
    const muzzle = getMuzzleWorldPos()
    const hb = getEnemyHurtbox()
    const spreadY = SPECIAL_BARRAGE_SPREAD_Y[index % SPECIAL_BARRAGE_SPREAD_Y.length] ?? 0
    const startY = muzzle.y + spreadY
    const targetY = hb ? hb.y + Math.floor(hb.height / 2) : muzzle.y
    const targetX = hb ? hb.x + Math.floor(hb.width / 2) : muzzle.x + 200
    spawnBullet(state.pool, {
      owner: 'hero',
      x: muzzle.x,
      y: startY,
      dirX: Math.max(1, targetX - muzzle.x),
      dirY: targetY - startY,
      speed: BULLET_SPEED,
      kind: 'special',
    })
  }

  const step = (dtSec, { enemyDieFinished = false, heroDieFinished = false } = {}) => {
    const dt = Math.max(0, dtSec)
    state.fxEvents = []

    if (state.bannerTimerMs > 0) {
      state.bannerTimerMs = Math.max(0, state.bannerTimerMs - dt * 1000)
      if (state.bannerTimerMs === 0) state.bannerText = ''
    }
    if (state.specialBannerTimerMs > 0) {
      state.specialBannerTimerMs = Math.max(0, state.specialBannerTimerMs - dt * 1000)
    }
    if (state.specialDimActive) {
      state.specialDimElapsedMs += dt * 1000
    }
    if (state.specialDimFadeOutMs >= 0) {
      state.specialDimFadeOutMs += dt * 1000
      if (state.specialDimFadeOutMs >= 200) {
        state.specialDimFadeOutMs = -1
        state.specialDimActive = false
      }
    }
    if (state.heroHurtFlashFrames > 0) {
      state.heroHurtFlashFrames -= 1
    }
    if (state.heroMinusOneTimerMs > 0) {
      state.heroMinusOneTimerMs = Math.max(0, state.heroMinusOneTimerMs - dt * 1000)
    }
    if (state.heroKnockbackTimerMs > 0) {
      state.heroKnockbackTimerMs = Math.max(0, state.heroKnockbackTimerMs - dt * 1000)
      if (state.heroKnockbackTimerMs === 0) {
        state.heroKnockbackX = 0
      } else {
        const ratio = state.heroKnockbackTimerMs / HERO_KNOCKBACK_RETURN_MS
        state.heroKnockbackX = state.reducedMotion ? 0 : -Math.round(HERO_KNOCKBACK_PX * ratio)
      }
    }
    if (state.heroHurtHoldMs > 0) {
      state.heroHurtHoldMs = Math.max(0, state.heroHurtHoldMs - dt * 1000)
    }

    if (state.shakeFrames > 0) {
      state.shakeFrames -= 1
    }
    if (state.hitStopFrames > 0) {
      state.hitStopFrames -= 1
      return state
    }

    if (state.phase === 'APPROACH') {
      state.heroAnim = 'idle'
      state.enemyAnim = 'idle'
      const hb0 = getEnemyHurtbox()
      const muzzle0 = getMuzzleWorldPos()
      const engageDist0 = resolveSafeEngageDistance(state.enemy.kind, hb0?.width)
      const targetHurtboxX0 = muzzle0.x + engageDist0

      if (state.reducedMotion && hb0) {
        const snapDelta = targetHurtboxX0 - hb0.x
        state.enemy.worldX += snapDelta
        state.motion.worldX = state.enemy.worldX
        state.motion.rawX = state.enemy.worldX
        state.motion.yOff = 0
        state.motion.forceIdle0 = false
        state.motion.stageShakeY = 0
        state.stageShakeY = 0
        state.phase = state.enemy.isBoss && state.pauseOnBossIncoming ? 'BOSS_INCOMING' : 'ENGAGED'
        return state
      }

      state.motion = stepCombatEnemyMotion(state.enemy.kind, state.motion, {
        dtSec: dt,
        reducedMotion: state.reducedMotion,
      })
      state.enemy.worldX = state.motion.worldX
      state.stageShakeY = state.motion.stageShakeY

      const hb = getEnemyHurtbox()
      const muzzle = getMuzzleWorldPos()
      const engageDist = resolveSafeEngageDistance(state.enemy.kind, hb?.width)
      const targetHurtboxX = muzzle.x + engageDist
      if (hb && hb.x <= targetHurtboxX) {
        // Clamp so enemy stops exactly at engage distance and never walks into the hero
        const overshoot = targetHurtboxX - hb.x
        state.enemy.worldX += overshoot
        state.motion.worldX = state.enemy.worldX
        state.motion.rawX = state.enemy.worldX
        state.motion.yOff = 0
        state.motion.forceIdle0 = false
        state.motion.stageShakeY = 0
        state.stageShakeY = 0
        state.phase = state.enemy.isBoss && state.pauseOnBossIncoming ? 'BOSS_INCOMING' : 'ENGAGED'
      }
      return state
    }

    if (
      state.phase === 'ENGAGED' ||
      state.phase === 'SPECIAL_QUESTION' ||
      state.phase === 'BOSS_INCOMING' ||
      state.phase === 'CLEARED' ||
      state.phase === 'DEFEATED'
    ) {
      state.heroAnim = state.phase === 'DEFEATED' ? 'die' : 'idle'
      state.enemyAnim = 'idle'
      return state
    }

    if (state.phase === 'BEAM_CHARGE') {
      state.beamElapsedMs += dt * 1000
      const chargeMs = state.reducedMotion ? 120 : SPECIAL_BEAM_CHARGE_MS
      if (state.beamElapsedMs >= chargeMs) {
        state.phase = 'BEAM_EXTEND'
        state.beamElapsedMs = 0
      }
      return state
    }

    if (state.phase === 'BEAM_EXTEND') {
      state.beamElapsedMs += dt * 1000
      const muzzle = getMuzzleWorldPos()
      const hb = getEnemyHurtbox()
      const { targetLen, currentLen } = computeBeamLength(muzzle.x, hb ? hb.x : muzzle.x + 200, state.beamElapsedMs)
      state.beamTargetLength = targetLen
      state.beamLength = currentLen
      if (currentLen >= targetLen) {
        state.phase = 'BEAM_SUSTAIN'
        state.beamElapsedMs = 0
        state.heroRecoilX = -SPECIAL_BEAM_RECOIL_PX
        state.fxEvents.push({
          type: 'beam_sustain_start',
          worldX: muzzle.x + targetLen,
          y: muzzle.y,
        })
      }
      return state
    }

    if (state.phase === 'BEAM_SUSTAIN') {
      state.beamElapsedMs += dt * 1000
      state.enemyAnim = 'hurt'
      state.heroRecoilX = state.reducedMotion ? 0 : -SPECIAL_BEAM_RECOIL_PX
      state.shakePx = SPECIAL_BEAM_SHAKE_PX
      state.shakeFrames = state.reducedMotion ? 0 : 2
      const sustainMs = state.reducedMotion ? 150 : SPECIAL_BEAM_SUSTAIN_MS
      if (state.beamElapsedMs >= sustainMs) {
        state.phase = 'BEAM_FADE'
        state.beamElapsedMs = 0
        state.heroRecoilX = 0
      }
      return state
    }

    if (state.phase === 'BEAM_FADE') {
      state.beamElapsedMs += dt * 1000
      state.heroRecoilX = 0
      const fadeMs = state.reducedMotion ? 80 : SPECIAL_BEAM_FADE_MS
      if (state.beamElapsedMs >= fadeMs) {
        const muzzle = getMuzzleWorldPos()
        const impactX = muzzle.x + state.beamLength
        const fps = state.sidecars[state.enemy.spriteKey]?.fps || 10
        applyHitToEnemy(state.enemy, SPECIAL_DAMAGE_MULTIPLIER, fps)
        if (state.pendingOutcome?.cleared === true) {
          state.enemy.hp = 0
        } else if (Number.isInteger(state.pendingOutcome?.enemyHp)) {
          state.enemy.hp = Math.max(state.pendingOutcome?.cleared === false ? 1 : 0, state.pendingOutcome.enemyHp)
        } else if (state.pendingOutcome?.cleared === false && state.enemy.hp <= 0) {
          state.enemy.hp = 1
        }
        state.enemyAnim = 'hurt'
        state.heroAnim = 'idle'
        state.hitStopFrames = state.reducedMotion ? 0 : SPECIAL_HIT_STOP_FRAMES
        state.shakePx = SPECIAL_SHAKE_PX
        state.shakeFrames = state.reducedMotion ? 0 : SPECIAL_SHAKE_FRAMES
        state.specialDimFadeOutMs = 0
        state.bannerText = 'SPECIAL HIT!'
        state.bannerTimerMs = SPECIAL_HIT_TEXT_MS
        state.fxEvents.push({
          type: 'special_barrage_impact',
          worldX: impactX,
          y: muzzle.y,
          enemyWorldX: state.enemy.worldX,
        })
        state.phase = 'IMPACT'
      }
      return state
    }

    if (state.phase === 'SPECIAL_CHARGE') {
      state.specialChargeElapsedMs += dt * 1000
      if (state.specialChargeElapsedMs >= SPECIAL_CHARGE_MS) {
        state.phase = 'FIRE'
        state.heroAttackFrameCount = 0
        state.heroAttackElapsed = 0
        state.bulletSpawnedForShot = false
      }
      return state
    }

    if (state.phase === 'FIRE') {
      state.heroAttackElapsed += dt
      const fps = state.sidecars[state.heroSpriteKey]?.fps || 10
      state.heroAttackFrameCount = Math.floor(state.heroAttackElapsed * fps)
      const isSpecial = state.pendingOutcome?.kind === 'special'
      const fireFrame = isSpecial ? SPECIAL_FIRE_FRAME : HERO_ATTACK_FRAME

      if (!state.bulletSpawnedForShot && state.heroAttackFrameCount >= fireFrame) {
        state.bulletSpawnedForShot = true
        state.flightElapsedMs = 0
        if (isSpecial) {
          spawnBarrageBullet(0)
          state.specialBarrageFired = 1
          state.specialBarrageTimerMs = SPECIAL_BARRAGE_INTERVAL_MS
        } else {
          const muzzle = getMuzzleWorldPos()
          const hb = getEnemyHurtbox()
          const targetBox = state.pendingOutcome?.correct ? hb : getEnemyDeflectBox()
          const targetY = targetBox ? targetBox.y + Math.floor(targetBox.height / 2) : muzzle.y
          const targetX = targetBox ? targetBox.x + Math.floor(targetBox.width / 2) : muzzle.x + 150
          spawnBullet(state.pool, {
            owner: 'hero',
            x: muzzle.x,
            y: muzzle.y,
            dirX: Math.max(1, targetX - muzzle.x),
            dirY: targetY - muzzle.y,
            speed: BULLET_SPEED,
            kind: 'normal',
          })
        }
        state.phase = 'FLIGHT'
      }
      return state
    }

    if (state.phase === 'FLIGHT') {
      state.flightElapsedMs += dt * 1000
      const isSpecial = state.pendingOutcome?.kind === 'special'
      if (isSpecial && state.specialBarrageFired < SPECIAL_BARRAGE_COUNT) {
        state.specialBarrageTimerMs -= dt * 1000
        if (state.specialBarrageTimerMs <= 0) {
          spawnBarrageBullet(state.specialBarrageFired)
          state.specialBarrageFired += 1
          state.specialBarrageTimerMs += SPECIAL_BARRAGE_INTERVAL_MS
        }
      }

      stepBulletPool(state.pool, dt, state.cameraX)
      const active = getActiveBullets(state.pool).filter((b) => b.owner === 'hero')
      const hb = getEnemyHurtbox()
      const db = getEnemyDeflectBox()

      for (let i = 0; i < active.length; i++) {
        const b = active[i]
        const { prevRect, nextRect } = getBulletRects(b)

        if (state.pendingOutcome?.correct) {
          if (hb && sweptRectOverlap(prevRect, nextRect, hb)) {
            const impactX = Math.round(b.x + b.width)
            const impactY = Math.round(b.y + b.height / 2)
            despawnBullet(b)

            if (isSpecial) {
              state.specialBarrageHits += 1
              state.fxEvents.push({ type: 'hit_spark', worldX: impactX, y: impactY })
              if (state.specialBarrageHits >= SPECIAL_BARRAGE_COUNT) {
                for (const rem of getActiveBullets(state.pool)) {
                  if (rem.owner === 'hero') despawnBullet(rem)
                }
                const fps = state.sidecars[state.enemy.spriteKey]?.fps || 10
                applyHitToEnemy(state.enemy, SPECIAL_DAMAGE_MULTIPLIER, fps)
                state.enemyAnim = 'hurt'
                state.heroAnim = 'idle'
                state.hitStopFrames = SPECIAL_HIT_STOP_FRAMES
                state.shakePx = SPECIAL_SHAKE_PX
                state.shakeFrames = state.reducedMotion ? 0 : SPECIAL_SHAKE_FRAMES
                state.specialDimFadeOutMs = 0
                state.bannerText = 'SPECIAL HIT!'
                state.bannerTimerMs = SPECIAL_HIT_TEXT_MS
                state.fxEvents.push({
                  type: 'special_barrage_impact',
                  worldX: impactX,
                  y: impactY,
                  enemyWorldX: state.enemy.worldX,
                })
                state.phase = 'IMPACT'
                return state
              }
              continue
            }

            const fps = state.sidecars[state.enemy.spriteKey]?.fps || 10
            applyHitToEnemy(state.enemy, b.damage, fps)
            if (state.pendingOutcome?.cleared === true) {
              state.enemy.hp = 0
            } else if (Number.isInteger(state.pendingOutcome?.enemyHp)) {
              state.enemy.hp = Math.max(state.pendingOutcome?.cleared === false ? 1 : 0, state.pendingOutcome.enemyHp)
            } else if (state.pendingOutcome?.cleared === false && state.enemy.hp <= 0) {
              state.enemy.hp = 1
            }
            state.enemyAnim = 'hurt'
            state.heroAnim = 'idle'
            state.hitStopFrames = state.reducedMotion ? 0 : HIT_STOP_FRAMES
            state.shakePx = HIT_SHAKE_PX
            state.shakeFrames = state.reducedMotion ? 0 : HIT_SHAKE_FRAMES
            state.fxEvents.push({ type: 'hit_spark', worldX: impactX, y: impactY })
            state.phase = 'IMPACT'
            return state
          }
        } else if (db && sweptRectOverlap(prevRect, nextRect, db)) {
          const sparkX = Math.round(b.x + b.width)
          const sparkY = Math.round(b.y + b.height / 2)
          despawnBullet(b)
          applyDeflectToEnemy(state.enemy)
          state.fxEvents.push({ type: 'deflect_spark', worldX: sparkX, y: sparkY })
          state.enemyAnim = 'attack'
          state.enemyAttackElapsed = 0
          state.enemyProjectileSpawned = false
          state.heroAnim = 'idle'
          // Outcome decides the lives delta; visual drop happens at contact/fallback reaction
          state.pendingLivesDelta = 1
          state.retaliateTimerMs = RETALIATE_TIMEOUT_MS
          state.retaliateElapsedMs = 0
          state.retaliateReactionFired = false
          state.retaliateSpawnMs = null
          state.retaliateContactMs = null
          state.retaliateFallbackUsed = false
          state.retaliateDeadlineMs = RETALIATE_CONTACT_DEADLINE_MS
          state.phase = 'RETALIATE'
          return state
        }
      }

      if (active.length === 0 || (state.pendingOutcome?.correct && state.flightElapsedMs >= 2500)) {
        if (state.pendingOutcome?.correct) {
          console.warn('Combat safety timeout: bullet collision did not occur; resolving hit once.')
          for (const rem of getActiveBullets(state.pool)) {
            if (rem.owner === 'hero') despawnBullet(rem)
          }
          const fps = state.sidecars[state.enemy.spriteKey]?.fps || 10
          applyHitToEnemy(state.enemy, isSpecial ? SPECIAL_DAMAGE_MULTIPLIER : 1, fps)
          if (state.pendingOutcome?.cleared === true) {
            state.enemy.hp = 0
          } else if (Number.isInteger(state.pendingOutcome?.enemyHp)) {
            state.enemy.hp = Math.max(state.pendingOutcome?.cleared === false ? 1 : 0, state.pendingOutcome.enemyHp)
          } else if (state.pendingOutcome?.cleared === false && state.enemy.hp <= 0) {
            state.enemy.hp = 1
          }
          state.enemyAnim = 'hurt'
          state.heroAnim = 'idle'
          state.hitStopFrames = state.reducedMotion ? 0 : HIT_STOP_FRAMES
          state.shakePx = HIT_SHAKE_PX
          state.shakeFrames = state.reducedMotion ? 0 : HIT_SHAKE_FRAMES
          state.phase = 'IMPACT'
          return state
        }
        state.heroAnim = 'idle'
        state.phase = 'ENGAGED'
      }
      return state
    }

    if (state.phase === 'IMPACT') {
      stepEnemyState(state.enemy, dt, {
        dieFinished: enemyDieFinished,
        onEnterDying: () => {
          state.enemyAnim = 'die'
        },
        onEnterAlive: () => {
          state.enemyAnim = 'idle'
          state.phase = 'ENGAGED'
        },
        onDeadSmoke: (enemy) => {
          state.fxEvents.push({ type: 'smoke_puff', worldX: enemy.worldX, y: WALKING_LINE_Y })
        },
      })
      if (state.enemy.state === 'removed') {
        state.holdTimerMs = QUEST_HOLD_AFTER_DEAD_MS
        state.phase = 'HOLD'
      }
      return state
    }

    if (state.phase === 'RETALIATE') {
      state.enemyAttackElapsed += dt
      state.retaliateElapsedMs += dt * 1000
      const enemyFps = state.sidecars[state.enemy.spriteKey]?.fps || 10
      const enemyLocalFrame = Math.floor(state.enemyAttackElapsed * enemyFps)
      const spawnFrame = ENEMY_ATTACK_FRAME_BY_ENEMY[state.enemy.kind] ?? 1
      const heroHb = getHeroHurtbox()

      const triggerHeroHurtReaction = ({ contactX, contactY, isFallback }) => {
        if (state.retaliateReactionFired) return
        state.retaliateReactionFired = true
        state.retaliateFallbackUsed = Boolean(isFallback)
        if (isFallback) {
          console.warn('Combat safety timeout: enemy attack collision did not occur; resolving hurt once.')
        }
        state.retaliateContactMs = isFallback ? null : Math.round(state.retaliateElapsedMs)

        const hurtResolved = resolveHeroHurtAnim(state.sidecars[state.heroSpriteKey])
        state.heroAnim = hurtResolved.anim
        if (hurtResolved.fellBack) state.heroHurtMissingWarning = true
        state.heroHurtHoldMs = HERO_HURT_MIN_MS
        state.heroHurtFlashFrames = state.reducedMotion ? 0 : HERO_HURT_FLASH_FRAMES
        state.heroKnockbackX = state.reducedMotion ? 0 : -HERO_KNOCKBACK_PX
        state.heroKnockbackTimerMs = state.reducedMotion ? 0 : HERO_KNOCKBACK_RETURN_MS
        state.heroMinusOneTimerMs = HERO_MINUS_ONE_MS
        state.hitStopFrames = state.reducedMotion ? 0 : HERO_HIT_STOP_FRAMES
        state.shakePx = HERO_HIT_SHAKE_PX
        state.shakeFrames = state.reducedMotion ? 0 : HIT_SHAKE_FRAMES
        if (Number.isInteger(state.pendingOutcome?.lives)) {
          state.displayLives = Math.max(0, state.pendingOutcome.lives)
        } else {
          state.displayLives = Math.max(0, state.displayLives - state.pendingLivesDelta)
        }
        state.pendingLivesDelta = 0
        state.fxEvents.push({ type: 'hit_spark', worldX: contactX, y: contactY })
      }

      if (!state.enemyProjectileSpawned && enemyLocalFrame >= spawnFrame) {
        state.enemyProjectileSpawned = true
        state.retaliateSpawnMs = Math.round(state.retaliateElapsedMs)
        const hb = getEnemyHurtbox()
        const speed = ENEMY_PROJECTILE_SPEED_BY_ENEMY[state.enemy.kind] ?? 160
        const kind =
          state.enemy.kind === 'typo_bug'
            ? 'bug_dart'
            : state.enemy.kind === 'syntax_golem'
              ? 'golem_wave'
              : 'slime_glob'
        const startX = hb ? hb.x - 6 : state.enemy.worldX - 16
        const startY =
          kind === 'golem_wave'
            ? WALKING_LINE_Y - 10
            : hb
              ? hb.y + Math.floor(hb.height * 0.45)
              : WALKING_LINE_Y - 20
        const targetX = heroHb ? heroHb.x + Math.floor(heroHb.width / 2) : state.cameraX + HERO_SCREEN_X
        const targetY =
          kind === 'golem_wave'
            ? WALKING_LINE_Y - 10
            : heroHb
              ? heroHb.y + Math.floor(heroHb.height * 0.5)
              : WALKING_LINE_Y - 24
        const flightTime = Math.max(0.2, Math.abs(targetX - startX) / speed)
        state.retaliateDeadlineMs = Math.max(RETALIATE_CONTACT_DEADLINE_MS, Math.round(flightTime * 1000) + 250)
        const slimeGravity = 120
        const slimeArcVy = (targetY - startY) / flightTime - 0.5 * slimeGravity * flightTime
        spawnBullet(state.pool, {
          owner: 'enemy',
          x: startX,
          y: startY,
          dirX: Math.min(-1, targetX - startX),
          dirY: kind === 'slime_glob' ? 0 : targetY - startY,
          speed,
          arcVy: kind === 'slime_glob' ? slimeArcVy : 0,
          gravity: kind === 'slime_glob' ? slimeGravity : 0,
          width: kind === 'golem_wave' ? 16 : kind === 'bug_dart' ? 8 : 6,
          height: kind === 'golem_wave' ? 8 : kind === 'bug_dart' ? 3 : 6,
          kind,
          lifetime: Math.max(2.0, flightTime + 0.8),
        })
      }

      stepBulletPool(state.pool, dt, state.cameraX)
      const enemyBullets = getActiveBullets(state.pool).filter((b) => b.owner === 'enemy')
      if (!state.retaliateReactionFired) {
        for (let i = 0; i < enemyBullets.length; i++) {
          const b = enemyBullets[i]
          const { prevRect, nextRect } = getBulletRects(b)
          if (heroHb && sweptRectOverlap(prevRect, nextRect, heroHb)) {
            despawnBullet(b)
            triggerHeroHurtReaction({
              contactX: Math.round(b.x),
              contactY: Math.round(b.y + b.height / 2),
              isFallback: false,
            })
            break
          }
        }
      }

      // Guaranteed fallback if projectile despawned or exceeded deadline without contact
      if (!state.retaliateReactionFired && state.enemyProjectileSpawned) {
        const sinceSpawnMs = state.retaliateElapsedMs - (state.retaliateSpawnMs ?? 0)
        const projectileMissing = enemyBullets.length === 0
        if (projectileMissing || sinceSpawnMs >= state.retaliateDeadlineMs) {
          triggerHeroHurtReaction({
            contactX: heroHb ? heroHb.x + heroHb.width : Math.round(state.cameraX + HERO_SCREEN_X + 16),
            contactY: heroHb ? heroHb.y + Math.floor(heroHb.height / 2) : WALKING_LINE_Y - 24,
            isFallback: true,
          })
        }
      }

      state.retaliateTimerMs -= dt * 1000
      if (state.retaliateReactionFired && state.heroHurtHoldMs <= 0) {
        for (const b of getActiveBullets(state.pool)) {
          if (b.owner === 'enemy') despawnBullet(b)
        }
        state.enemyAnim = 'idle'
        const isDefeated = Boolean(state.pendingOutcome?.defeated) || state.displayLives <= 0
        if (isDefeated) {
          state.heroAnim = 'die'
          state.phase = 'HERO_DYING'
        } else {
          state.heroAnim = 'idle'
          state.phase = 'ENGAGED'
        }
      }
      return state
    }

    if (state.phase === 'HERO_DYING') {
      state.heroAnim = 'die'
      if (heroDieFinished) {
        if (!state.autoRestartOnFail) {
          state.phase = 'DEFEATED'
          return state
        }
        state.failTimerMs = QUEST_FAIL_HOLD_MS
        state.bannerText = 'QUEST FAILED'
        state.phase = 'QUEST_FAILED'
      }
      return state
    }

    if (state.phase === 'QUEST_FAILED') {
      state.failTimerMs -= dt * 1000
      if (state.failTimerMs <= 0) {
        state.bannerText = ''
        state.displayLives = MAX_DISPLAY_LIVES
        state.heroAnim = 'idle'
        if (state.failRestartScope === 'all') {
          state.questIndex = 1
        }
        const restarted = spawnQuestEnemy(state.questIndex, state.cameraX, 24)
        state.enemy = restarted.enemy
        state.motion = restarted.motion
        state.enemyAnim = 'idle'
        state.phase = 'APPROACH'
      }
      return state
    }

    if (state.phase === 'HOLD') {
      state.holdTimerMs -= dt * 1000
      if (state.holdTimerMs <= 0) {
        const shouldClear =
          state.pendingOutcome?.cleared === true ||
          (!state.includeBossAtEnd && state.questIndex >= state.totalQuests)
        if (shouldClear) {
          state.heroAnim = 'idle'
          state.phase = 'CLEARED'
          return state
        }
        state.advanceRemaining = state.reducedMotion ? 0 : ADVANCE_DISTANCE
        state.nextSpawnedInAdvance = false
        state.heroAnim = state.reducedMotion ? 'idle' : 'run'
        state.phase = 'ADVANCE'
      }
      return state
    }

    if (state.phase === 'ADVANCE') {
      if (state.reducedMotion) {
        state.questIndex += 1
        const next = spawnQuestEnemy(state.questIndex, state.cameraX, 32)
        state.enemy = next.enemy
        state.motion = next.motion
        state.enemyAnim = 'idle'
        state.heroAnim = 'idle'
        state.phase = 'APPROACH'
        return state
      }
      const stepX = Math.min(state.advanceRemaining, ADVANCE_SPEED * dt)
      state.cameraRawX += stepX
      state.cameraX = Math.round(state.cameraRawX)
      state.advanceRemaining = Math.max(0, state.advanceRemaining - stepX)

      if (!state.nextSpawnedInAdvance && state.advanceRemaining <= ADVANCE_DISTANCE * 0.5) {
        state.nextSpawnedInAdvance = true
        state.questIndex += 1
        const next = spawnQuestEnemy(state.questIndex, state.cameraX, 32)
        state.enemy = next.enemy
        state.motion = next.motion
        state.enemyAnim = 'idle'
      }

      if (state.advanceRemaining <= 0) {
        state.heroAnim = 'idle'
        state.phase = 'APPROACH'
      }
      return state
    }

    return state
  }

  return {
    state,
    setSpecialMeter,
    setSpecialStyle,
    submitOutcome,
    enterSpecialQuestion,
    submitSpecialOutcome,
    resetDirector,
    forceCleared,
    forceDefeated,
    step,
    getMuzzleWorldPos,
    getHeroHurtbox,
    getEnemyHurtbox,
    getEnemyDeflectBox,
  }
}

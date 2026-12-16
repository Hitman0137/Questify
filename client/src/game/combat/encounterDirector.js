import { STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import { sweptRectOverlap } from './aabb.js'
import {
  ADVANCE_DISTANCE,
  ADVANCE_SPEED,
  BULLET_SPEED,
  ENEMY_ATTACK_FRAME_BY_ENEMY,
  ENEMY_HIT_SHAKE_PX,
  ENEMY_PROJECTILE_SPEED_BY_ENEMY,
  FAIL_RESTART_SCOPE,
  HERO_ATTACK_FRAME,
  HERO_SCREEN_X,
  HIT_SHAKE_FRAMES,
  HIT_SHAKE_PX,
  HIT_STOP_FRAMES,
  MAX_DISPLAY_LIVES,
  MUZZLE_OFFSET_X,
  MUZZLE_OFFSET_Y,
  QUEST_FAIL_HOLD_MS,
  QUEST_HOLD_AFTER_DEAD_MS,
  RETALIATE_TIMEOUT_MS,
  SPECIAL_FIRE_FRAME,
  SPECIAL_HIT_SHAKE_FRAMES,
  SPECIAL_HIT_SHAKE_PX,
  TOTAL_QUEST_COUNT,
} from './combatConfig.js'
import { createEnemyMotionState, stepCombatEnemyMotion } from './enemyMotion.js'
import { applyDeflectToEnemy, applyHitToEnemy, createEnemyState, stepEnemyState } from './enemyState.js'
import { deriveDeflectBox, deriveHurtboxFromSidecar, resolveSafeEngageDistance } from './hitboxes.js'
import { createBulletPool, despawnBullet, getActiveBullets, getBulletRects, spawnBullet, stepBulletPool } from './projectiles.js'

export function getQuestEnemySpec(questIndex) {
  if (questIndex > TOTAL_QUEST_COUNT) {
    return { kind: 'syntax_golem', spriteKey: 'boss_w1_syntax_golem', isBoss: true, maxHp: 3 }
  }
  const isOdd = questIndex % 2 === 1
  return isOdd
    ? { kind: 'nan_slime', spriteKey: 'enemy_w1_nan_slime', isBoss: false, maxHp: 1 }
    : { kind: 'typo_bug', spriteKey: 'enemy_w1_typo_bug', isBoss: false, maxHp: 1 }
}

export function createEncounterDirector({
  sidecars = {},
  pixelBoundsBySprite = {},
  reducedMotion = false,
  failRestartScope = FAIL_RESTART_SCOPE,
} = {}) {
  const pool = createBulletPool()

  const spawnQuestEnemy = (questIndex, cameraX, offscreenRightOffset = 36) => {
    const spec = getQuestEnemySpec(questIndex)
    const worldX = Math.round(cameraX + STAGE_WIDTH + offscreenRightOffset)
    const enemy = createEnemyState({
      id: `q_${questIndex}_${spec.kind}`,
      kind: spec.kind,
      spriteKey: spec.spriteKey,
      worldX,
      maxHp: spec.maxHp,
      isBoss: spec.isBoss,
    })
    const motion = createEnemyMotionState(worldX)
    return { enemy, motion }
  }

  const initial = spawnQuestEnemy(1, 0, 28)

  const state = {
    phase: 'APPROACH',
    questIndex: 1,
    displayLives: MAX_DISPLAY_LIVES,
    specialMeter: 0,
    cameraX: 0,
    cameraRawX: 0,
    advanceRemaining: 0,
    nextSpawnedInAdvance: false,
    heroAnim: 'idle',
    heroAttackFrameCount: 0,
    heroAttackElapsed: 0,
    enemyAnim: 'idle',
    enemyAttackElapsed: 0,
    enemyProjectileSpawned: false,
    enemy: initial.enemy,
    motion: initial.motion,
    pendingOutcome: null,
    bulletSpawnedForShot: false,
    hitStopFrames: 0,
    shakeFrames: 0,
    shakePx: HIT_SHAKE_PX,
    stageShakeY: 0,
    holdTimerMs: 0,
    retaliateTimerMs: 0,
    retaliateImpactDone: false,
    failTimerMs: 0,
    bannerText: '',
    bannerTimerMs: 0,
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
    const sc = state.sidecars.hero_w1_sergeant
    const pb = state.pixelBoundsBySprite.hero_w1_sergeant || null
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

  const submitOutcome = ({ correct, specialMeter, kind = 'normal' }) => {
    if (state.phase !== 'ENGAGED') return false
    if (specialMeter !== undefined) {
      state.specialMeter = specialMeter
    }
    state.pendingOutcome = { correct: Boolean(correct), kind: kind === 'special' ? 'special' : 'normal' }
    state.phase = 'FIRE'
    state.heroAnim = kind === 'special' ? 'ultimate' : 'attack'
    state.heroAttackFrameCount = 0
    state.heroAttackElapsed = 0
    state.bulletSpawnedForShot = false
    return true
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
      state.phase = 'FIRE'
      state.heroAnim = 'ultimate'
      state.heroAttackFrameCount = 0
      state.heroAttackElapsed = 0
      state.bulletSpawnedForShot = false
      state.bannerText = 'SPECIAL HIT!'
      state.bannerTimerMs = 1100
      return true
    }
    state.bannerText = 'Special failed'
    state.bannerTimerMs = 950
    state.heroAnim = 'idle'
    state.phase = 'ENGAGED'
    return true
  }

  const step = (dtSec, { enemyDieFinished = false, heroDieFinished = false } = {}) => {
    const dt = Math.max(0, dtSec)
    state.fxEvents = []

    if (state.bannerTimerMs > 0) {
      state.bannerTimerMs = Math.max(0, state.bannerTimerMs - dt * 1000)
      if (state.bannerTimerMs === 0) state.bannerText = ''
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
        state.phase = state.enemy.isBoss ? 'BOSS_INCOMING' : 'ENGAGED'
      }
      return state
    }

    if (state.phase === 'ENGAGED' || state.phase === 'SPECIAL_QUESTION' || state.phase === 'BOSS_INCOMING') {
      state.heroAnim = 'idle'
      state.enemyAnim = 'idle'
      return state
    }

    if (state.phase === 'FIRE') {
      state.heroAttackElapsed += dt
      const fps = state.sidecars.hero_w1_sergeant?.fps || 10
      state.heroAttackFrameCount = Math.floor(state.heroAttackElapsed * fps)
      const fireFrame = state.pendingOutcome?.kind === 'special' ? SPECIAL_FIRE_FRAME : HERO_ATTACK_FRAME

      if (!state.bulletSpawnedForShot && state.heroAttackFrameCount >= fireFrame) {
        state.bulletSpawnedForShot = true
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
          kind: state.pendingOutcome?.kind || 'normal',
        })
        state.phase = 'FLIGHT'
      }
      return state
    }

    if (state.phase === 'FLIGHT') {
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
            const fps = state.sidecars[state.enemy.spriteKey]?.fps || 10
            applyHitToEnemy(state.enemy, b.damage, fps)
            state.enemyAnim = 'hurt'
            state.heroAnim = 'idle'
            state.hitStopFrames = HIT_STOP_FRAMES
            const isSpecial = b.kind === 'special'
            state.shakePx = isSpecial ? SPECIAL_HIT_SHAKE_PX : HIT_SHAKE_PX
            state.shakeFrames = state.reducedMotion ? 0 : isSpecial ? SPECIAL_HIT_SHAKE_FRAMES : HIT_SHAKE_FRAMES
            state.fxEvents.push({
              type: isSpecial ? 'special_hit' : 'hit_spark',
              worldX: impactX,
              y: impactY,
            })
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
          // Lives decrease comes strictly from the wrong-answer outcome, never from collision
          state.displayLives = Math.max(0, state.displayLives - 1)
          state.retaliateTimerMs = RETALIATE_TIMEOUT_MS
          state.retaliateImpactDone = false
          state.phase = 'RETALIATE'
          return state
        }
      }

      if (active.length === 0) {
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
      const enemyFps = state.sidecars[state.enemy.spriteKey]?.fps || 10
      const enemyLocalFrame = Math.floor(state.enemyAttackElapsed * enemyFps)
      const spawnFrame = ENEMY_ATTACK_FRAME_BY_ENEMY[state.enemy.kind] ?? 1

      if (!state.enemyProjectileSpawned && enemyLocalFrame >= spawnFrame) {
        state.enemyProjectileSpawned = true
        const hb = getEnemyHurtbox()
        const heroHb = getHeroHurtbox()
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
        const slimeGravity = 120
        const slimeArcVy = -0.5 * slimeGravity * flightTime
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
          lifetime: Math.max(1.6, flightTime + 0.5),
        })
      }

      stepBulletPool(state.pool, dt, state.cameraX)
      const enemyBullets = getActiveBullets(state.pool).filter((b) => b.owner === 'enemy')
      const heroHb = getHeroHurtbox()
      for (let i = 0; i < enemyBullets.length; i++) {
        const b = enemyBullets[i]
        const { prevRect, nextRect } = getBulletRects(b)
        if (heroHb && sweptRectOverlap(prevRect, nextRect, heroHb)) {
          despawnBullet(b)
          state.retaliateImpactDone = true
          state.heroAnim = 'hurt'
          state.hitStopFrames = HIT_STOP_FRAMES
          state.shakePx = ENEMY_HIT_SHAKE_PX
          state.shakeFrames = state.reducedMotion ? 0 : HIT_SHAKE_FRAMES
          state.fxEvents.push({
            type: 'hit_spark',
            worldX: Math.round(b.x),
            y: Math.round(b.y + b.height / 2),
          })
          break
        }
      }

      state.retaliateTimerMs -= dt * 1000
      const done =
        (state.retaliateImpactDone && state.retaliateTimerMs <= RETALIATE_TIMEOUT_MS - 350) ||
        state.retaliateTimerMs <= 0
      if (done) {
        // Clear any leftover enemy projectiles cleanly
        for (const b of getActiveBullets(state.pool)) {
          if (b.owner === 'enemy') despawnBullet(b)
        }
        state.enemyAnim = 'idle'
        if (state.displayLives <= 0) {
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
        state.advanceRemaining = ADVANCE_DISTANCE
        state.nextSpawnedInAdvance = false
        state.heroAnim = 'run'
        state.phase = 'ADVANCE'
      }
      return state
    }

    if (state.phase === 'ADVANCE') {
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
    submitOutcome,
    enterSpecialQuestion,
    submitSpecialOutcome,
    step,
    getMuzzleWorldPos,
    getHeroHurtbox,
    getEnemyHurtbox,
    getEnemyDeflectBox,
  }
}

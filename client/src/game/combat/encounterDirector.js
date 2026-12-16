import { STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import { sweptRectOverlap } from './aabb.js'
import {
  ADVANCE_DISTANCE,
  ADVANCE_SPEED,
  BULLET_SPEED,
  ENGAGE_DISTANCE,
  HERO_ATTACK_FRAME,
  HERO_SCREEN_X,
  HIT_SHAKE_FRAMES,
  HIT_STOP_FRAMES,
  MAX_DISPLAY_LIVES,
  MUZZLE_OFFSET_X,
  MUZZLE_OFFSET_Y,
  QUEST_FAIL_HOLD_MS,
  QUEST_HOLD_AFTER_DEAD_MS,
  TOTAL_QUEST_COUNT,
} from './combatConfig.js'
import { createEnemyMotionState, stepCombatEnemyMotion } from './enemyMotion.js'
import { applyDeflectToEnemy, applyHitToEnemy, createEnemyState, stepEnemyState } from './enemyState.js'
import { deriveDeflectBox, deriveHurtboxFromSidecar } from './hitboxes.js'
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
    cameraX: 0,
    cameraRawX: 0,
    advanceRemaining: 0,
    nextSpawnedInAdvance: false,
    heroAnim: 'idle',
    heroAttackFrameCount: 0,
    heroAttackElapsed: 0,
    enemyAnim: 'idle',
    enemy: initial.enemy,
    motion: initial.motion,
    pendingOutcome: null,
    bulletSpawnedForShot: false,
    hitStopFrames: 0,
    shakeFrames: 0,
    stageShakeY: 0,
    holdTimerMs: 0,
    retaliateTimerMs: 0,
    failTimerMs: 0,
    fxEvents: [],
    reducedMotion: Boolean(reducedMotion),
    sidecars,
    pixelBoundsBySprite,
    pool,
  }

  const getMuzzleWorldPos = () => ({
    x: Math.round(state.cameraX + HERO_SCREEN_X + MUZZLE_OFFSET_X),
    y: Math.round(WALKING_LINE_Y + MUZZLE_OFFSET_Y),
  })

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

  const submitOutcome = ({ correct, kind = 'normal' }) => {
    if (state.phase !== 'ENGAGED') return false
    state.pendingOutcome = { correct: Boolean(correct), kind: kind === 'special' ? 'special' : 'normal' }
    state.phase = 'FIRE'
    state.heroAnim = kind === 'special' ? 'ultimate' : 'attack'
    state.heroAttackFrameCount = 0
    state.heroAttackElapsed = 0
    state.bulletSpawnedForShot = false
    return true
  }

  const step = (dtSec, { enemyDieFinished = false } = {}) => {
    const dt = Math.max(0, dtSec)
    state.fxEvents = []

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
      if (hb && hb.x <= muzzle.x + ENGAGE_DISTANCE) {
        state.motion.yOff = 0
        state.motion.forceIdle0 = false
        state.motion.stageShakeY = 0
        state.stageShakeY = 0
        state.phase = state.enemy.isBoss ? 'BOSS_INCOMING' : 'ENGAGED'
      }
      return state
    }

    if (state.phase === 'ENGAGED') {
      state.heroAnim = 'idle'
      state.enemyAnim = 'idle'
      return state
    }

    if (state.phase === 'FIRE') {
      state.heroAttackElapsed += dt
      const fps = state.sidecars.hero_w1_sergeant?.fps || 10
      state.heroAttackFrameCount = Math.floor(state.heroAttackElapsed * fps)

      if (!state.bulletSpawnedForShot && state.heroAttackFrameCount >= HERO_ATTACK_FRAME) {
        state.bulletSpawnedForShot = true
        const muzzle = getMuzzleWorldPos()
        const hb = getEnemyHurtbox()
        const targetBox = state.pendingOutcome?.correct ? hb : getEnemyDeflectBox()
        const targetY = targetBox ? targetBox.y + Math.floor(targetBox.height / 2) : muzzle.y
        const targetX = targetBox ? targetBox.x + Math.floor(targetBox.width / 2) : muzzle.x + ENGAGE_DISTANCE
        spawnBullet(state.pool, {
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
      const active = getActiveBullets(state.pool)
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
            state.shakeFrames = state.reducedMotion ? 0 : HIT_SHAKE_FRAMES
            state.fxEvents.push({
              type: b.kind === 'special' ? 'special_hit' : 'hit_spark',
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
          state.heroAnim = 'hurt'
          state.displayLives = Math.max(0, state.displayLives - 1)
          state.retaliateTimerMs = 450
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
      state.retaliateTimerMs -= dt * 1000
      if (state.retaliateTimerMs <= 0) {
        state.enemyAnim = 'idle'
        if (state.displayLives <= 0) {
          state.heroAnim = 'die'
          state.failTimerMs = QUEST_FAIL_HOLD_MS
          state.phase = 'QUEST_FAILED'
        } else {
          state.heroAnim = 'idle'
          state.phase = 'ENGAGED'
        }
      }
      return state
    }

    if (state.phase === 'QUEST_FAILED') {
      state.failTimerMs -= dt * 1000
      if (state.failTimerMs <= 0) {
        state.displayLives = MAX_DISPLAY_LIVES
        state.heroAnim = 'idle'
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
    submitOutcome,
    step,
    getMuzzleWorldPos,
    getEnemyHurtbox,
    getEnemyDeflectBox,
  }
}

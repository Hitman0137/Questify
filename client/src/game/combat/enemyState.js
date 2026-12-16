import { resolveAnimation } from '../assets/manifestLoader.js'
import { ENEMY_DEAD_HOLD_MS } from './combatConfig.js'

/**
 * Pure enemy lifecycle state machine:
 * alive -> hurt (2 frames) -> dying (die anim) -> dead (500ms hold + smoke) -> removed.
 * Non-lethal hit returns hurt -> alive. Deflect never reduces hp.
 */
export function createEnemyState({
  id = 'enemy_1',
  kind = 'nan_slime',
  spriteKey = 'enemy_w1_nan_slime',
  worldX = 320,
  maxHp = 1,
  isBoss = false,
} = {}) {
  const safeMaxHp = Number.isFinite(maxHp) && maxHp > 0 ? Math.floor(maxHp) : 1
  return {
    id,
    kind,
    spriteKey,
    worldX,
    hp: safeMaxHp,
    maxHp: safeMaxHp,
    isBoss,
    state: 'alive',
    hurtTimerSec: 0,
    deadHoldMs: ENEMY_DEAD_HOLD_MS,
    smokeTriggered: false,
  }
}

export function applyHitToEnemy(enemy, damage = 1, fps = 10) {
  if (!enemy || enemy.state !== 'alive') return enemy
  const dmg = Number.isFinite(damage) && damage > 0 ? Math.floor(damage) : 1
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 10
  enemy.hp = Math.max(0, enemy.hp - dmg)
  enemy.state = 'hurt'
  enemy.hurtTimerSec = 2 / safeFps
  return enemy
}

export function applyDeflectToEnemy(enemy) {
  // Deflect never reduces hp and never enters hurt/dying.
  return enemy
}

export function resolveEnemyAnimation(sprite, requestedAnim, onFallback) {
  return resolveAnimation(sprite?.animations, requestedAnim, onFallback)
}

export function stepEnemyState(enemy, dtSec, { dieFinished = false, onEnterDying, onEnterAlive, onDeadSmoke } = {}) {
  if (!enemy) return enemy
  const dt = Math.max(0, dtSec)

  if (enemy.state === 'hurt') {
    enemy.hurtTimerSec -= dt
    if (enemy.hurtTimerSec <= 0) {
      enemy.hurtTimerSec = 0
      if (enemy.hp <= 0) {
        enemy.state = 'dying'
        onEnterDying?.(enemy)
      } else {
        enemy.state = 'alive'
        onEnterAlive?.(enemy)
      }
    }
  } else if (enemy.state === 'dying') {
    if (dieFinished) {
      enemy.state = 'dead'
      enemy.deadHoldMs = ENEMY_DEAD_HOLD_MS
      if (!enemy.smokeTriggered) {
        enemy.smokeTriggered = true
        onDeadSmoke?.(enemy)
      }
    }
  } else if (enemy.state === 'dead') {
    enemy.deadHoldMs -= dt * 1000
    if (enemy.deadHoldMs <= 0) {
      enemy.deadHoldMs = 0
      enemy.state = 'removed'
    }
  }

  return enemy
}

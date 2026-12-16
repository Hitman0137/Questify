import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { rectsOverlap, sweptRectOverlap } from '../game/combat/aabb.js'
import { ADVANCE_DISTANCE, BULLET_POOL_MAX } from '../game/combat/combatConfig.js'
import { createEncounterDirector } from '../game/combat/encounterDirector.js'
import { createEnemyMotionState, stepCombatEnemyMotion } from '../game/combat/enemyMotion.js'
import {
  applyDeflectToEnemy,
  applyHitToEnemy,
  createEnemyState,
  resolveEnemyAnimation,
  stepEnemyState,
} from '../game/combat/enemyState.js'
import {
  computeOpaqueBoundsFromPixels,
  deriveDeflectBox,
  deriveHurtboxFromSidecar,
} from '../game/combat/hitboxes.js'
import { createBulletPool, spawnBullet, stepBulletPool } from '../game/combat/projectiles.js'
import {
  createWorldProps,
  getGroundTileOffset,
  worldToScreenX,
} from '../game/combat/worldScroll.js'
import { GROUND_TILE_PERIOD, WALKING_LINE_Y } from '../game/engine/scaling.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const combatDir = path.resolve(__dirname, '../game/combat')

test('aabb sweptRectOverlap catches 2000 px/s bullet across 4px hurtbox and rejects vertical miss', () => {
  const thinHurtbox = { x: 200, y: 150, width: 4, height: 24 }
  const dt = 1 / 60
  const dx = 2000 * dt // ~33.33 px in one frame
  const prevBullet = { x: 185, y: 158, width: 8, height: 3 }
  const nextBullet = { x: 185 + dx, y: 158, width: 8, height: 3 }

  assert.equal(rectsOverlap(prevBullet, thinHurtbox), false)
  assert.equal(rectsOverlap(nextBullet, thinHurtbox), false)
  assert.equal(sweptRectOverlap(prevBullet, nextBullet, thinHurtbox), true)

  const missPrev = { x: 185, y: 120, width: 8, height: 3 }
  const missNext = { x: 185 + dx, y: 120, width: 8, height: 3 }
  assert.equal(sweptRectOverlap(missPrev, missNext, thinHurtbox), false)
})

test('hitboxes derive hurtbox from synthetic alpha and fake sidecar with 2px inset and fallback', () => {
  const fw = 40
  const fh = 50
  const pixels = new Uint8ClampedArray(fw * fh * 4)
  for (let y = 10; y < 40; y++) {
    for (let x = 12; x < 28; x++) {
      pixels[(y * fw + x) * 4 + 3] = 255
    }
  }
  const bounds = computeOpaqueBoundsFromPixels(pixels, fw, fh)
  assert.deepEqual(bounds, { minX: 12, minY: 10, maxX: 27, maxY: 39, width: 16, height: 30 })

  const fakeSidecar = { frameWidth: fw, frameHeight: fh, pivot: { x: 20, y: 45 } }
  const hb = deriveHurtboxFromSidecar(fakeSidecar, 200, WALKING_LINE_Y, bounds, 0, 2)
  assert.equal(hb.width, 12)
  assert.equal(hb.height, 26)
  assert.equal(hb.x, 194)

  const fallbackHb = deriveHurtboxFromSidecar(fakeSidecar, 200, WALKING_LINE_Y, null)
  assert.equal(fallbackHb.width, Math.round(fw * 0.5))
  assert.equal(fallbackHb.height, Math.round(fh * 0.7))

  const db = deriveDeflectBox(hb, 6)
  assert.equal(db.width, 6)
  assert.equal(db.x + db.width, hb.x)
})

test('bullet pool does not leak after 1000 spawns', () => {
  const pool = createBulletPool(16)
  assert.equal(pool.items.length, 16)
  for (let i = 0; i < 1000; i++) {
    spawnBullet(pool, { x: 96, y: 156, dirX: 1, dirY: 0 })
    stepBulletPool(pool, 0.5, 0)
    stepBulletPool(pool, 2.0, 0)
  }
  assert.equal(pool.items.length, 16)
  assert.ok(BULLET_POOL_MAX >= 16)
})

test('enemy state transitions alive -> hurt -> dying -> dead -> removed, deflect never reduces hp, and run falls back to idle', () => {
  const enemy = createEnemyState({ maxHp: 1 })
  applyDeflectToEnemy(enemy)
  assert.equal(enemy.hp, 1)
  assert.equal(enemy.state, 'alive')

  applyHitToEnemy(enemy, 5, 10)
  assert.equal(enemy.hp, 0)
  assert.equal(enemy.state, 'hurt')

  stepEnemyState(enemy, 0.25)
  assert.equal(enemy.state, 'dying')

  stepEnemyState(enemy, 0.1, { dieFinished: true })
  assert.equal(enemy.state, 'dead')

  stepEnemyState(enemy, 0.6)
  assert.equal(enemy.state, 'removed')

  const anim = resolveEnemyAnimation({ animations: { idle: { start: 0, count: 4 } } }, 'run')
  assert.equal(anim.name, 'idle')
  assert.equal(anim.fellBack, true)
})

test('encounterDirector handles correct hit -> advance by ADVANCE_DISTANCE, wrong deflect -> restart on 3rd wrong, and ignores out-of-phase outcomes', () => {
  const fakeSidecars = {
    hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
    enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    enemy_w1_typo_bug: { frameWidth: 48, frameHeight: 64, pivot: { x: 24, y: 60 }, fps: 10 },
    boss_w1_syntax_golem: { frameWidth: 112, frameHeight: 112, pivot: { x: 56, y: 106 }, fps: 10 },
  }
  const dir = createEncounterDirector({ sidecars: fakeSidecars })

  // Outcome ignored while in APPROACH
  assert.equal(dir.submitOutcome({ correct: true }), false)

  // Step until ENGAGED
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) {
    dir.step(1 / 60)
  }
  assert.equal(dir.state.phase, 'ENGAGED')
  assert.equal(dir.state.questIndex, 1)

  // Answer wrong 3 times -> deflects, lives decrement, restarts quest 1
  for (let w = 0; w < 3; w++) {
    assert.equal(dir.submitOutcome({ correct: false }), true)
    for (let i = 0; i < 300 && dir.state.phase !== 'ENGAGED' && dir.state.phase !== 'QUEST_FAILED'; i++) {
      dir.step(1 / 60)
    }
    assert.equal(dir.state.enemy.hp, 1)
  }
  assert.equal(dir.state.phase, 'QUEST_FAILED')
  assert.equal(dir.state.displayLives, 0)

  for (let i = 0; i < 600 && dir.state.phase !== 'ENGAGED'; i++) {
    dir.step(1 / 60)
  }
  assert.equal(dir.state.questIndex, 1)
  assert.equal(dir.state.displayLives, 3)

  // Answer correct -> hit -> dead -> advance by exactly ADVANCE_DISTANCE -> quest 2
  const camBefore = dir.state.cameraX
  assert.equal(dir.submitOutcome({ correct: true }), true)
  for (let i = 0; i < 600 && dir.state.phase !== 'ADVANCE'; i++) {
    dir.step(1 / 60, { enemyDieFinished: dir.state.phase === 'IMPACT' && dir.state.enemy.state === 'dying' })
  }
  for (let i = 0; i < 600 && dir.state.phase === 'ADVANCE'; i++) {
    dir.step(1 / 60)
  }
  assert.equal(dir.state.cameraX - camBefore, ADVANCE_DISTANCE)
  assert.equal(dir.state.questIndex, 2)

  // Grep-level check: no Math.random in director
  const directorSrc = fs.readFileSync(path.join(combatDir, 'encounterDirector.js'), 'utf-8')
  assert.equal(/Math\.random/.test(directorSrc), false)
})

test('worldScroll uses whole pixels, wraps 32px ground period, and computes screenX = worldX - cameraX', () => {
  assert.equal(getGroundTileOffset(0), 0)
  assert.equal(getGroundTileOffset(GROUND_TILE_PERIOD + 5), 5)
  assert.equal(worldToScreenX(250, 160), 90)

  const propsA = createWorldProps(1337, 10)
  const propsB = createWorldProps(1337, 10)
  assert.deepEqual(propsA, propsB)
  for (const p of propsA) {
    assert.equal(Number.isInteger(p.worldX), true)
  }
})

test('combat enemyMotion produces whole pixels, exact offsets, and disables golem shake under reducedMotion', () => {
  let slime = createEnemyMotionState(300)
  const yValues = []
  for (let i = 0; i < 6; i++) {
    slime = stepCombatEnemyMotion('nan_slime', slime, { dtSec: 0.1 })
    assert.equal(Number.isInteger(slime.worldX), true)
    yValues.push(slime.yOff)
  }
  assert.deepEqual(yValues, [-3, -5, -3, 0, 0, 0])

  let golemNormal = createEnemyMotionState(400)
  let golemReduced = createEnemyMotionState(400)
  let sawNormalShake = false
  for (let i = 0; i < 8; i++) {
    golemNormal = stepCombatEnemyMotion('syntax_golem', golemNormal, { dtSec: 0.1, reducedMotion: false })
    golemReduced = stepCombatEnemyMotion('syntax_golem', golemReduced, { dtSec: 0.1, reducedMotion: true })
    if (golemNormal.stageShakeY > 0) sawNormalShake = true
    assert.equal(golemReduced.stageShakeY, 0)
  }
  assert.equal(sawNormalShake, true)
})

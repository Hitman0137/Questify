import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { rectsOverlap, sweptRectOverlap } from '../game/combat/aabb.js'
import {
  computeBeamEdgeRipple,
  computeBeamFlowOffset,
  computeBeamLength,
  computeBeamOrbDiameter,
  computeBeamThicknessScale,
  createBeamDustParticles,
  createBeamGroundCracks,
  createBeamSustainSparks,
} from '../game/combat/beamFx.js'
import { createCombatAnimPlayer } from '../game/combat/combatAnim.js'
import {
  ADVANCE_DISTANCE,
  BULLET_POOL_MAX,
  ENGAGE_DISTANCE_BY_ENEMY,
  HERO_HURT_MIN_MS,
  HERO_SCREEN_X,
  MUZZLE_OFFSET_X,
  SPECIAL_BARRAGE_COUNT,
  SPECIAL_BARRAGE_INTERVAL_MS,
  SPECIAL_BARRAGE_SPREAD_Y,
  SPECIAL_BEAM_CHARGE_SMOKE_COUNT,
  SPECIAL_BEAM_RIPPLE_MAX_HZ,
  SPECIAL_BEAM_THICKNESS,
  SPECIAL_BOLT_CROSSFADE_MS,
  SPECIAL_BOLT_INTERVAL_MS,
  SPECIAL_BOLT_MAX_HZ,
  SPECIAL_DIM_MAX_ALPHA,
  SPECIAL_DIM_REDUCED_ALPHA,
  SPECIAL_EMBER_MAX_MS,
  SPECIAL_EMBER_MIN_MS,
  SPECIAL_IMPACT_SCALE,
  SPECIAL_PROJECTILE_SCALE,
  SPECIAL_STYLE,
} from '../game/combat/combatConfig.js'
import { createEncounterDirector, resolveHeroSpecialAnim } from '../game/combat/encounterDirector.js'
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
  resolveSafeEngageDistance,
} from '../game/combat/hitboxes.js'
import { createDemoOutcomeProvider } from '../game/combat/outcomeProvider.js'
import { createBulletPool, getActiveBullets, spawnBullet, stepBulletPool } from '../game/combat/projectiles.js'
import {
  computeSpecialDimAlpha,
  createChargeAuraParticles,
  createImpactShards,
  createTrailEmbers,
  generateSpecialBoltSet,
  sampleChargeAuraParticle,
} from '../game/combat/specialFx.js'
import {
  createWorldProps,
  getGroundTileOffset,
  worldToScreenX,
} from '../game/combat/worldScroll.js'
import { GROUND_TILE_PERIOD, STAGE_WIDTH, WALKING_LINE_Y } from '../game/engine/scaling.js'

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

  // Answer wrong 3 times -> deflects, lives decrement, HERO_DYING -> QUEST_FAILED -> restarts quest 1
  for (let w = 0; w < 3; w++) {
    assert.equal(dir.submitOutcome({ correct: false }), true)
    for (let i = 0; i < 400 && dir.state.phase !== 'ENGAGED' && dir.state.phase !== 'HERO_DYING'; i++) {
      dir.step(1 / 60)
    }
    assert.equal(dir.state.enemy.hp, 1)
  }
  assert.equal(dir.state.phase, 'HERO_DYING')
  for (let i = 0; i < 10 && dir.state.phase === 'HERO_DYING'; i++) {
    dir.step(1 / 60, { heroDieFinished: true })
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

test('combatAnim plays die once, holds last frame without restarting, and returns hurt to idle', () => {
  const sprite = {
    fps: 10,
    animations: {
      idle: { start: 0, count: 4 },
      hurt: { start: 4, count: 2 },
      die: { start: 6, count: 5 },
    },
  }
  const player = createCombatAnimPlayer(sprite, 'idle')

  player.playOneShot('hurt', { holdLastFrame: false, returnTo: 'idle' })
  assert.equal(player.animName, 'hurt')
  player.step(0.25)
  assert.equal(player.animName, 'idle')

  player.playOneShot('die', { holdLastFrame: true })
  for (let i = 0; i < 6; i++) player.step(0.1)
  assert.equal(player.finished, true)
  assert.equal(player.frameIndex, 10)

  // Calling playOneShot('die') again while held must not restart
  player.playOneShot('die', { holdLastFrame: true })
  assert.equal(player.finished, true)
  assert.equal(player.frameIndex, 10)
})

test('restart scope quest keeps questIndex and resets lives; scope all resets to Q1', () => {
  const fakeSidecars = {
    hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
    enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    enemy_w1_typo_bug: { frameWidth: 48, frameHeight: 64, pivot: { x: 24, y: 60 }, fps: 10 },
    boss_w1_syntax_golem: { frameWidth: 112, frameHeight: 112, pivot: { x: 56, y: 106 }, fps: 10 },
  }

  for (const scope of ['quest', 'all']) {
    const dir = createEncounterDirector({ sidecars: fakeSidecars, failRestartScope: scope })
    dir.state.questIndex = 3
    dir.state.phase = 'QUEST_FAILED'
    dir.state.displayLives = 0
    dir.state.failTimerMs = 10
    dir.step(0.05)
    assert.equal(dir.state.displayLives, 3)
    assert.equal(dir.state.questIndex, scope === 'all' ? 1 : 3)
  }
})

test('per-enemy engage distances stay inside 480px stage and reduce automatically for wide sidecar', () => {
  assert.deepEqual(ENGAGE_DISTANCE_BY_ENEMY, { nan_slime: 200, typo_bug: 210, syntax_golem: 270 })

  const widths = { nan_slime: 24, typo_bug: 24, syntax_golem: 56 }
  const muzzleScreenX = HERO_SCREEN_X + MUZZLE_OFFSET_X
  for (const [kind, hw] of Object.entries(widths)) {
    const d = resolveSafeEngageDistance(kind, hw)
    assert.ok(muzzleScreenX + d + hw < STAGE_WIDTH)
  }

  // Fake wide sidecar hurtbox (220 px) triggers automatic reduction
  const reduced = resolveSafeEngageDistance('syntax_golem', 220)
  assert.ok(reduced < 270)
  assert.ok(muzzleScreenX + reduced + 220 < STAGE_WIDTH)

  // Enemies stop at engage point and never pass into hero
  const dir = createEncounterDirector({
    sidecars: {
      hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
  assert.equal(dir.state.phase, 'ENGAGED')
  const hb = dir.getEnemyHurtbox()
  const muzzle = dir.getMuzzleWorldPos()
  assert.equal(hb.x, muzzle.x + resolveSafeEngageDistance('nan_slime', hb.width))
})

test('enemy projectiles spawn on attack frame, hit hero hurtbox without leaking, and never change lives directly', () => {
  const dir = createEncounterDirector({
    sidecars: {
      hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
  dir.submitOutcome({ correct: false })
  for (let i = 0; i < 200 && dir.state.phase !== 'RETALIATE'; i++) dir.step(1 / 60)
  assert.equal(dir.state.phase, 'RETALIATE')

  let sawEnemyBullet = false
  let sawHeroHit = false
  for (let i = 0; i < 200 && dir.state.phase === 'RETALIATE'; i++) {
    dir.step(1 / 60)
    if (getActiveBullets(dir.state.pool).some((b) => b.owner === 'enemy')) sawEnemyBullet = true
    if (dir.state.retaliateReactionFired) sawHeroHit = true
  }
  assert.equal(sawEnemyBullet, true)
  assert.equal(sawHeroHit, true)
  assert.equal(dir.state.retaliateFallbackUsed, false)
  assert.equal(getActiveBullets(dir.state.pool).length, 0)
  assert.equal(dir.state.displayLives, 2)
})

test('special flow: provider owns meter & answers, UI question hides answer, director has no meter arithmetic', async () => {
  const provider = createDemoOutcomeProvider()
  assert.equal(provider.getDemoMeter(), 0)

  // +1 on correct up to 5, -1 on wrong
  for (let i = 0; i < 3; i++) {
    const p = provider.requestAttackOutcome(1)
    assert.equal(provider.resolveDemoOutcome(1, true), true)
    const res = await p
    assert.equal(res.specialMeter, i + 1)
  }
  const wp = provider.requestAttackOutcome(1)
  assert.equal(provider.resolveDemoOutcome(1, false), true)
  const wrongRes = await wp
  assert.equal(wrongRes.specialMeter, 2)

  assert.equal(provider.debugFillMeter(), 5)
  const q = provider.getSpecialQuestion(1)
  assert.equal('correctIndex' in q, false)
  assert.equal('answer' in q, false)
  assert.ok(Array.isArray(q.options) && q.options.length >= 2)

  // Director cannot enter SPECIAL_QUESTION below 5 or outside ENGAGED (barrage style)
  const dir = createEncounterDirector({
    specialStyle: 'barrage',
    sidecars: {
      hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  assert.equal(dir.enterSpecialQuestion(), false) // in APPROACH
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
  assert.equal(dir.enterSpecialQuestion(), false) // meter 0 < 5

  dir.setSpecialMeter(5)
  assert.equal(dir.enterSpecialQuestion(), true)
  assert.equal(dir.state.phase, 'SPECIAL_QUESTION')

  // Wrong special resets meter, NO life lost
  const livesBefore = dir.state.displayLives
  dir.submitSpecialOutcome({ correct: false, specialMeter: 0 })
  assert.equal(dir.state.specialMeter, 0)
  assert.equal(dir.state.displayLives, livesBefore)
  assert.equal(dir.state.phase, 'ENGAGED')

  // Correct special enters SPECIAL_CHARGE -> FIRE -> 5-bullet barrage -> kills enemy on 5th impact
  dir.setSpecialMeter(5)
  assert.equal(dir.enterSpecialQuestion(), true)
  dir.submitSpecialOutcome({ correct: true, specialMeter: 0 })
  assert.equal(dir.state.specialMeter, 0)
  assert.equal(dir.state.phase, 'SPECIAL_CHARGE')
  for (let i = 0; i < 600 && dir.state.phase !== 'IMPACT'; i++) dir.step(1 / 60)
  assert.equal(dir.state.specialBarrageFired, SPECIAL_BARRAGE_COUNT)
  assert.equal(dir.state.specialBarrageHits, SPECIAL_BARRAGE_COUNT)
  assert.equal(dir.state.enemy.hp, 0)

  // Grep checks: no meter arithmetic or Math.random in director/specialFx, old Fire special bypass gone
  const directorSrc = fs.readFileSync(path.join(combatDir, 'encounterDirector.js'), 'utf-8')
  assert.equal(/specialMeter\s*[+-]=|specialMeter\s*[+-]{2}|specialMeter\s*[+-]\s*1/.test(directorSrc), false)
  assert.equal(/Math\.random/.test(directorSrc), false)

  const specialFxSrc = fs.readFileSync(path.join(combatDir, 'specialFx.js'), 'utf-8')
  assert.equal(/Math\.random/.test(specialFxSrc), false)

  const demoSrc = fs.readFileSync(path.resolve(__dirname, '../pages/CombatDemo.jsx'), 'utf-8')
  assert.equal(/Fire special/.test(demoSrc), false)
})

test('special animation selects ultimate when present, falls back to attack, respects sidecar count, and holds last frame', () => {
  const withUltimate = {
    fps: 10,
    animations: { idle: { start: 0, count: 4 }, attack: { start: 4, count: 4 }, ultimate: { start: 8, count: 7 } },
  }
  const withoutUltimate = {
    fps: 10,
    animations: { idle: { start: 0, count: 4 }, attack: { start: 4, count: 3 } },
  }
  assert.equal(resolveHeroSpecialAnim(withUltimate), 'ultimate')
  assert.equal(resolveHeroSpecialAnim(withoutUltimate), 'attack')

  const player = createCombatAnimPlayer(withUltimate, 'idle')
  player.playOneShot('ultimate', { holdLastFrame: true })
  assert.equal(player.animName, 'ultimate')
  assert.equal(player.animCount, 7)
  for (let i = 0; i < 8; i++) player.step(0.1)
  assert.equal(player.finished, true)
  assert.equal(player.frameIndex, 8 + 6)
})

test('specialFx generators are deterministic, whole-pixel inside stage, capped, and respect reduced motion', () => {
  const auraA = createChargeAuraParticles(101, 72, 156)
  const auraB = createChargeAuraParticles(101, 72, 156)
  assert.deepEqual(auraA, auraB)
  assert.ok(auraA.length >= 28 && auraA.length <= 40)
  for (const p of auraA) {
    const pt = sampleChargeAuraParticle(p, 0.5)
    assert.equal(Number.isInteger(pt.x) && Number.isInteger(pt.y), true)
    assert.ok(pt.x >= 0 && pt.x < STAGE_WIDTH && pt.y >= 0 && pt.y < 270)
  }

  const embers = createTrailEmbers(42, 150, 156, 3)
  assert.ok(embers.length >= 2 && embers.length <= 3)
  for (const e of embers) {
    assert.ok(e.lifetimeMs >= SPECIAL_EMBER_MIN_MS && e.lifetimeMs <= SPECIAL_EMBER_MAX_MS)
  }

  const boltsA = generateSpecialBoltSet({ seed: 707, x0: 96, y0: 156, x1: 240, y1: 160 })
  const boltsB = generateSpecialBoltSet({ seed: 707, x0: 96, y0: 156, x1: 240, y1: 160 })
  assert.deepEqual(boltsA, boltsB)
  assert.ok(boltsA.length >= 2 && boltsA.length <= 3)
  for (const bolt of boltsA) {
    for (const pt of bolt.points) {
      assert.equal(Number.isInteger(pt.x) && Number.isInteger(pt.y), true)
      assert.ok(pt.x >= 0 && pt.x < STAGE_WIDTH && pt.y >= 0 && pt.y < 270)
    }
  }

  const shards = createImpactShards(909, 280, 170)
  assert.ok(shards.length >= 10 && shards.length <= 14)

  assert.ok(SPECIAL_BOLT_INTERVAL_MS >= 250 && SPECIAL_BOLT_MAX_HZ <= 4)
  assert.equal(SPECIAL_BOLT_CROSSFADE_MS, 100)
  assert.equal(Number.isInteger(SPECIAL_PROJECTILE_SCALE) && Number.isInteger(SPECIAL_IMPACT_SCALE), true)
  assert.equal(SPECIAL_BARRAGE_INTERVAL_MS, 70)
  assert.deepEqual(SPECIAL_BARRAGE_SPREAD_Y, [-8, -4, 0, 4, 8])

  let prevDim = -1
  for (let t = 0; t <= 150; t += 25) {
    const a = computeSpecialDimAlpha({ active: true, elapsedMs: t, reducedMotion: false })
    assert.ok(a >= prevDim && a <= SPECIAL_DIM_MAX_ALPHA)
    prevDim = a
  }
  assert.equal(computeSpecialDimAlpha({ active: true, elapsedMs: 50, reducedMotion: true }), SPECIAL_DIM_REDUCED_ALPHA)
})

test('beamFx geometry, thicknesses, orb steps, flow/ripple, caps, determinism, and reduced motion', () => {
  assert.equal(SPECIAL_STYLE, 'beam')
  assert.ok(
    SPECIAL_BEAM_THICKNESS.outer > SPECIAL_BEAM_THICKNESS.mid &&
      SPECIAL_BEAM_THICKNESS.mid > SPECIAL_BEAM_THICKNESS.core &&
      SPECIAL_BEAM_THICKNESS.core > SPECIAL_BEAM_THICKNESS.centre
  )
  assert.ok(SPECIAL_BEAM_RIPPLE_MAX_HZ <= 4)
  assert.ok(SPECIAL_BEAM_CHARGE_SMOKE_COUNT >= 6 && SPECIAL_BEAM_CHARGE_SMOKE_COUNT <= 8)

  // Beam length reaches enemy hurtbox near edge for several fake sidecar sizes
  for (const fw of [32, 48, 80, 112]) {
    const hb = deriveHurtboxFromSidecar({ frameWidth: fw, frameHeight: fw, pivot: { x: fw / 2, y: fw - 4 } }, 310, WALKING_LINE_Y)
    const { targetLen, currentLen } = computeBeamLength(96, hb.x, 1000)
    assert.equal(currentLen, hb.x - 96)
    assert.equal(targetLen, hb.x - 96)
    assert.equal(Number.isInteger(currentLen), true)
  }

  let prevOrb = 0
  for (let p = 0; p <= 1; p += 0.1) {
    const d = computeBeamOrbDiameter(p)
    assert.equal(Number.isInteger(d), true)
    assert.ok(d >= prevOrb && d >= 4 && d <= 22)
    prevOrb = d
  }

  let prevExt = 0
  for (let p = 0; p <= 1; p += 0.2) {
    const s = computeBeamThicknessScale('BEAM_EXTEND', p)
    assert.ok(s >= prevExt)
    prevExt = s
  }
  let prevFade = 2
  for (let p = 0; p <= 1; p += 0.2) {
    const s = computeBeamThicknessScale('BEAM_FADE', p)
    assert.ok(s <= prevFade)
    prevFade = s
  }

  assert.equal(Number.isInteger(computeBeamFlowOffset(125, false)), true)
  assert.equal(computeBeamFlowOffset(125, true), 0)
  assert.equal(computeBeamEdgeRipple(10, 125, true), 0)

  const dustA = createBeamDustParticles(202, 72, WALKING_LINE_Y)
  const dustB = createBeamDustParticles(202, 72, WALKING_LINE_Y)
  assert.deepEqual(dustA, dustB)
  assert.ok(dustA.length >= 10 && dustA.length <= 14)

  const sparks = createBeamSustainSparks(303, 290, 156)
  assert.ok(sparks.length >= 12 && sparks.length <= 16)
  const cracks = createBeamGroundCracks(404, 290, WALKING_LINE_Y)
  assert.equal(cracks.length, 4)

  const beamFxSrc = fs.readFileSync(path.join(combatDir, 'beamFx.js'), 'utf-8')
  assert.equal(/Math\.random/.test(beamFxSrc), false)
})

test('director with SPECIAL_STYLE beam follows charge -> extend -> sustain -> fade -> impact and holds ultimate', () => {
  const dir = createEncounterDirector({
    specialStyle: 'beam',
    sidecars: {
      hero_w1_sergeant: {
        frameWidth: 80,
        frameHeight: 112,
        pivot: { x: 40, y: 106 },
        fps: 10,
        animations: { idle: { start: 0, count: 4 }, ultimate: { start: 13, count: 5 } },
      },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
  dir.setSpecialMeter(5)
  assert.equal(dir.enterSpecialQuestion(), true)
  const livesBefore = dir.state.displayLives

  dir.submitSpecialOutcome({ correct: true, specialMeter: 0 })
  assert.equal(dir.state.phase, 'BEAM_CHARGE')
  assert.equal(dir.state.heroAnim, 'ultimate')

  const seenPhases = new Set(['BEAM_CHARGE'])
  for (let i = 0; i < 400 && dir.state.phase !== 'IMPACT'; i++) {
    dir.step(1 / 60)
    seenPhases.add(dir.state.phase)
    if (dir.state.phase !== 'IMPACT') {
      assert.equal(dir.state.enemy.hp, 1)
      assert.equal(dir.state.heroAnim, 'ultimate')
    }
  }
  assert.equal(seenPhases.has('BEAM_CHARGE'), true)
  assert.equal(seenPhases.has('BEAM_EXTEND'), true)
  assert.equal(seenPhases.has('BEAM_SUSTAIN'), true)
  assert.equal(seenPhases.has('BEAM_FADE'), true)
  assert.equal(dir.state.phase, 'IMPACT')
  assert.equal(dir.state.enemy.hp, 0)
  assert.equal(dir.state.heroAnim, 'idle')
  assert.equal(dir.state.displayLives, livesBefore)

  // Wrong special in beam mode never spawns a beam
  const dirWrong = createEncounterDirector({
    specialStyle: 'beam',
    sidecars: {
      hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dirWrong.state.phase === 'APPROACH'; i++) dirWrong.step(1 / 60)
  dirWrong.setSpecialMeter(5)
  dirWrong.enterSpecialQuestion()
  dirWrong.submitSpecialOutcome({ correct: false, specialMeter: 0 })
  assert.equal(dirWrong.state.phase, 'ENGAGED')
  assert.equal(dirWrong.state.beamLength, 0)
})

test('wrong outcome guarantees hero hurt for HERO_HURT_MIN_MS even without collision, and last life goes hurt -> die -> QUEST_FAILED', () => {
  const dir = createEncounterDirector({
    sidecars: {
      hero_w1_sergeant: {
        frameWidth: 80,
        frameHeight: 112,
        pivot: { x: 40, y: 106 },
        fps: 10,
        animations: { idle: { start: 0, count: 4 }, hurt: { start: 18, count: 2 }, die: { start: 20, count: 5 } },
      },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)

  // Wrong answer -> enters RETALIATE with heroAnim === 'idle' until contact or fallback
  dir.submitOutcome({ correct: false })
  for (let i = 0; i < 200 && dir.state.phase !== 'RETALIATE'; i++) dir.step(1 / 60)
  assert.equal(dir.state.phase, 'RETALIATE')
  assert.equal(dir.state.heroAnim, 'idle')
  assert.equal(dir.state.displayLives, 3)

  // Step until enemy projectile spawns, then remove it (collision disabled) -> fallback fires once
  for (let i = 0; i < 30 && !dir.state.enemyProjectileSpawned; i++) dir.step(1 / 60)
  assert.equal(dir.state.enemyProjectileSpawned, true)
  for (const b of getActiveBullets(dir.state.pool)) {
    if (b.owner === 'enemy') b.active = false
  }
  dir.step(1 / 60)
  assert.equal(dir.state.retaliateReactionFired, true)
  assert.equal(dir.state.retaliateFallbackUsed, true)
  assert.equal(dir.state.heroAnim, 'hurt')
  assert.equal(dir.state.displayLives, 2)

  // Hurt stays held for HERO_HURT_MIN_MS without resetting to idle
  let heldMs = 0
  while (dir.state.phase === 'RETALIATE' && heldMs < HERO_HURT_MIN_MS - 30) {
    assert.equal(dir.state.heroAnim, 'hurt')
    dir.step(1 / 60)
    heldMs += (1 / 60) * 1000
  }

  for (let i = 0; i < 120 && dir.state.phase === 'RETALIATE'; i++) {
    dir.step(1 / 60)
  }
  assert.equal(dir.state.phase, 'ENGAGED')
  assert.equal(dir.state.heroAnim, 'idle')
  assert.equal(dir.state.displayLives, 2)

  // Last life: hurt first on contact, then die, then QUEST_FAILED
  dir.state.displayLives = 1
  dir.submitOutcome({ correct: false })
  for (let i = 0; i < 200 && dir.state.phase !== 'RETALIATE'; i++) dir.step(1 / 60)
  let sawHurtBeforeDie = false
  for (let i = 0; i < 250 && dir.state.phase === 'RETALIATE'; i++) {
    dir.step(1 / 60)
    if (dir.state.heroAnim === 'hurt') sawHurtBeforeDie = true
  }
  assert.equal(sawHurtBeforeDie, true)
  assert.equal(dir.state.phase, 'HERO_DYING')
  assert.equal(dir.state.heroAnim, 'die')
  for (let i = 0; i < 10 && dir.state.phase === 'HERO_DYING'; i++) dir.step(1 / 60, { heroDieFinished: true })
  assert.equal(dir.state.phase, 'QUEST_FAILED')
})

test('enemy projectiles hit hero hurtbox at contact tick for slime, bug, golem; post-special wrong answer still hurts', () => {
  for (const [qIdx, heroFw] of [[1, 64], [2, 80], [7, 96]]) {
    const dir = createEncounterDirector({
      sidecars: {
        hero_w1_sergeant: { frameWidth: heroFw, frameHeight: 100, pivot: { x: heroFw / 2, y: 95 }, fps: 10 },
        enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
        enemy_w1_typo_bug: { frameWidth: 52, frameHeight: 68, pivot: { x: 26, y: 64 }, fps: 10 },
        boss_w1_syntax_golem: { frameWidth: 112, frameHeight: 112, pivot: { x: 56, y: 106 }, fps: 10 },
      },
    })
    if (qIdx > 1) {
      dir.state.questIndex = qIdx
      const spec = qIdx === 2 ? 'enemy_w1_typo_bug' : 'boss_w1_syntax_golem'
      dir.state.enemy.kind = qIdx === 2 ? 'typo_bug' : 'syntax_golem'
      dir.state.enemy.spriteKey = spec
      dir.state.enemy.isBoss = false
    }
    for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
    let tick = 0
    let contactTick = -1
    let hurtStartTick = -1
    dir.submitOutcome({ correct: false })
    for (let i = 0; i < 200 && dir.state.phase !== 'RETALIATE'; i++) {
      tick += 1
      dir.step(1 / 60)
      assert.notEqual(dir.state.heroAnim, 'hurt')
    }
    for (let i = 0; i < 300 && dir.state.phase === 'RETALIATE'; i++) {
      tick += 1
      dir.step(1 / 60)
      if (dir.state.retaliateReactionFired && contactTick === -1) contactTick = tick
      if (dir.state.heroAnim === 'hurt' && hurtStartTick === -1) hurtStartTick = tick
    }
    assert.ok(contactTick > 0)
    assert.equal(hurtStartTick, contactTick)
    assert.equal(dir.state.retaliateFallbackUsed, false)
    assert.ok(dir.state.retaliateContactMs > dir.state.retaliateSpawnMs)
  }

  // Regression: failed special in beam or barrage mode never blocks subsequent wrong-answer hurt
  for (const style of ['beam', 'barrage']) {
    const dir = createEncounterDirector({
      specialStyle: style,
      sidecars: {
        hero_w1_sergeant: { frameWidth: 80, frameHeight: 112, pivot: { x: 40, y: 106 }, fps: 10 },
        enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
      },
    })
    for (let i = 0; i < 600 && dir.state.phase === 'APPROACH'; i++) dir.step(1 / 60)
    dir.setSpecialMeter(5)
    assert.equal(dir.enterSpecialQuestion(), true)
    dir.submitSpecialOutcome({ correct: false, specialMeter: 0 })
    assert.equal(dir.state.heroAnim, 'idle')

    dir.submitOutcome({ correct: false })
    for (let i = 0; i < 200 && dir.state.phase !== 'RETALIATE'; i++) dir.step(1 / 60)
    for (let i = 0; i < 250 && dir.state.phase === 'RETALIATE'; i++) dir.step(1 / 60)
    assert.equal(dir.state.retaliateReactionFired, true)
    assert.equal(dir.state.retaliateFallbackUsed, false)
    assert.equal(dir.state.displayLives, 2)
  }

  // Fallback when hero sidecar has no 'hurt' animation + reducedMotion keeps hurt & -1 but disables knockback/shake/flash
  const dirNoHurt = createEncounterDirector({
    reducedMotion: true,
    sidecars: {
      hero_w1_sergeant: {
        frameWidth: 80,
        frameHeight: 112,
        pivot: { x: 40, y: 106 },
        fps: 10,
        animations: { idle: { start: 0, count: 4 } },
      },
      enemy_w1_nan_slime: { frameWidth: 48, frameHeight: 48, pivot: { x: 24, y: 44 }, fps: 10 },
    },
  })
  for (let i = 0; i < 600 && dirNoHurt.state.phase === 'APPROACH'; i++) dirNoHurt.step(1 / 60)
  dirNoHurt.submitOutcome({ correct: false })
  for (let i = 0; i < 200 && dirNoHurt.state.phase !== 'RETALIATE'; i++) dirNoHurt.step(1 / 60)
  for (let i = 0; i < 250 && !dirNoHurt.state.retaliateReactionFired; i++) dirNoHurt.step(1 / 60)
  assert.equal(dirNoHurt.state.heroAnim, 'idle')
  assert.equal(dirNoHurt.state.heroHurtMissingWarning, true)
  assert.equal(dirNoHurt.state.heroKnockbackX, 0)
  assert.equal(dirNoHurt.state.heroHurtFlashFrames, 0)
  assert.equal(dirNoHurt.state.shakeFrames, 0)
  assert.ok(dirNoHurt.state.heroMinusOneTimerMs > 0)
})

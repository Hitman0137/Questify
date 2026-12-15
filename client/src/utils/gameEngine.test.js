import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { stepDemoEnemyMotion } from '../game/demo/demoMotion.js'
import { computeGroundedY, computeIntegerScale, roundPos, WALKING_LINE_Y } from '../game/engine/scaling.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const manifestDir = path.resolve(__dirname, '../../public/assets/manifest')

test('computeIntegerScale computes largest integer scale and centered offsets', () => {
  assert.deepEqual(computeIntegerScale(480, 270), { scale: 1, width: 480, height: 270, offsetX: 0, offsetY: 0 })
  assert.deepEqual(computeIntegerScale(960, 540), { scale: 2, width: 960, height: 540, offsetX: 0, offsetY: 0 })
  assert.deepEqual(computeIntegerScale(1920, 1080), { scale: 4, width: 1920, height: 1080, offsetX: 0, offsetY: 0 })
  assert.deepEqual(computeIntegerScale(1000, 600), { scale: 2, width: 960, height: 540, offsetX: 20, offsetY: 30 })
  assert.deepEqual(computeIntegerScale(300, 200), { scale: 1, width: 480, height: 270, offsetX: -90, offsetY: -35 })
  assert.equal(roundPos(12.6), 13)
})

test('ground alignment places lowest foot row at 199 for every World 1 character sidecar', () => {
  const charSidecars = [
    'hero_w1_sergeant.json',
    'boss_w1_syntax_golem.json',
    'enemy_w1_nan_slime.json',
    'enemy_w1_typo_bug.json',
  ]
  for (const file of charSidecars) {
    const sc = JSON.parse(fs.readFileSync(path.join(manifestDir, file), 'utf-8'))
    const topY = computeGroundedY(sc.pivot.y, WALKING_LINE_Y)
    const lowestRow = topY + sc.pivot.y - 1
    assert.equal(lowestRow, 199, `${file} lowest row should be 199`)
  }
})

test('stepDemoEnemyMotion produces whole-pixel outputs, exact y offsets, and disables golem shake under reducedMotion', () => {
  let slime = { x: 240, yOff: 0, step: 0, shakeTimer: 0 }
  const slimeY = []
  for (let i = 0; i < 6; i++) {
    slime = stepDemoEnemyMotion('nan_slime', slime)
    assert.equal(Number.isInteger(slime.x), true)
    assert.equal(Number.isInteger(slime.yOff), true)
    slimeY.push(slime.yOff)
  }
  assert.deepEqual(slimeY, [0, -3, -5, -3, 0, 0])
  assert.equal(slime.forceIdle0, true)

  let bug = { x: 315, yOff: 0, step: 0, shakeTimer: 0 }
  bug = stepDemoEnemyMotion('typo_bug', bug)
  assert.equal(bug.yOff, 0)
  bug = stepDemoEnemyMotion('typo_bug', bug)
  assert.equal(bug.yOff, -1)

  let golem = { x: 405, yOff: 0, step: 5, shakeTimer: 0 }
  const golemNormal = stepDemoEnemyMotion('syntax_golem', golem, { reducedMotion: false })
  assert.equal(golemNormal.yOff, 1)
  assert.equal(golemNormal.stageShakeY, 1)

  const golemReduced = stepDemoEnemyMotion('syntax_golem', golem, { reducedMotion: true })
  assert.equal(golemReduced.yOff, 1)
  assert.equal(golemReduced.stageShakeY, 0)
})

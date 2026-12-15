import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { clampVisualCount, getHeartsState, getSpecialMeterState } from '../game/ui/visualHelpers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uiDir = path.resolve(__dirname, '../game/ui')

test('SpecialMeter clamps NaN, negative, and > max values, and caps blink rate <= 2 Hz', () => {
  assert.equal(clampVisualCount(NaN, 5), 0)
  assert.equal(clampVisualCount(-4, 5), 0)
  assert.equal(clampVisualCount(99, 5), 5)

  for (let v = 0; v <= 5; v++) {
    const st = getSpecialMeterState(v, 5, 0, false)
    assert.equal(st.clamped, v)
    assert.equal(st.isReady, v === 5)
  }

  // Ready state toggles between frames 6 and 7 at 0.5s intervals (<= 2 Hz)
  assert.equal(getSpecialMeterState(5, 5, 0.0, false).frameIndex, 6)
  assert.equal(getSpecialMeterState(5, 5, 0.5, false).frameIndex, 7)
  // Reduced motion holds steady frame 6
  assert.equal(getSpecialMeterState(5, 5, 0.5, true).frameIndex, 6)
})

test('Hearts clamps lives cleanly to 0..maxLives', () => {
  assert.deepEqual(getHeartsState(3, 3), [true, true, true])
  assert.deepEqual(getHeartsState(1, 3), [true, false, false])
  assert.deepEqual(getHeartsState(-2, 3), [false, false, false])
  assert.deepEqual(getHeartsState(NaN, 3), [false, false, false])
  assert.deepEqual(getHeartsState(10, 3), [true, true, true])
})

test('SpecialMeter and Hearts have no network or storage access', () => {
  for (const file of ['SpecialMeter.jsx', 'Hearts.jsx', 'visualHelpers.js']) {
    const src = fs.readFileSync(path.join(uiDir, file), 'utf-8')
    assert.equal(/fetch\(|axios|localStorage|sessionStorage/.test(src), false, `${file} must not access network or storage`)
  }
})

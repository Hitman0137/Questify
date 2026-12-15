import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  computeWarpTiming,
  getWarpPalette,
  WARP_LOADING_CAP_MS,
  WARP_MAX_DURATION_MS,
  WARP_MAX_FLASH_HZ,
  WARP_MIN_DURATION_MS,
  WARP_REDUCED_MOTION_MS,
} from '../game/transition/warpConfig.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

test('computeWarpTiming stays within 700-1200ms, caps at 2000ms while loading, and uses short fade for reducedMotion', () => {
  const normal = computeWarpTiming({ durationMs: 900 })
  assert.ok(normal.totalMs >= WARP_MIN_DURATION_MS && normal.totalMs <= WARP_MAX_DURATION_MS)
  assert.equal(normal.inMs + normal.holdMs + normal.outMs, normal.totalMs)

  const clampedLow = computeWarpTiming({ durationMs: 200 })
  assert.equal(clampedLow.totalMs, WARP_MIN_DURATION_MS)

  const loading = computeWarpTiming({ durationMs: 1100, loadingWaitMs: 5000 })
  assert.equal(loading.totalMs, WARP_LOADING_CAP_MS)

  const reduced = computeWarpTiming({ durationMs: 1000, reducedMotion: true })
  assert.equal(reduced.reducedMotion, true)
  assert.equal(reduced.totalMs, WARP_REDUCED_MOTION_MS)

  assert.ok(WARP_MAX_FLASH_HZ <= 3)
  assert.equal(getWarpPalette('w1').length, 5)
})

test('WarpOverlay captures pointer input while active, stays aria-hidden without focus trap, and ProtectedRoute still guards /dashboard and /dev/game-demo', () => {
  const overlaySrc = fs.readFileSync(path.join(srcDir, 'game/transition/WarpOverlay.jsx'), 'utf-8')
  assert.match(overlaySrc, /aria-hidden="true"/)
  assert.match(overlaySrc, /pointer-events-auto/)
  assert.equal(/pointer-events-none/.test(overlaySrc), false)
  assert.equal(/tabIndex|\.focus\(|onKeyDown|onKeyUp/.test(overlaySrc), false)
  assert.match(overlaySrc, /Math\.min\(2200/)

  const appSrc = fs.readFileSync(path.join(srcDir, 'App.jsx'), 'utf-8')
  const protectedBlock = appSrc.slice(appSrc.indexOf('<Route element={<ProtectedRoute />}>'), appSrc.indexOf('</Route>', appSrc.indexOf('<Route element={<ProtectedRoute />}>')))
  assert.match(protectedBlock, /path="\/dashboard"/)
  assert.match(protectedBlock, /path="\/dev\/game-demo"/)
})

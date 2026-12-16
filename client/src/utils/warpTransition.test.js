import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  BOSS_BG_COLOR,
  BOSS_COLOR_SHIFT_END_MS,
  BOSS_COLOR_SHIFT_START_MS,
  BOSS_CRACKS_COUNT,
  BOSS_CRACKS_MAX_ALPHA,
  BOSS_HOLE_FULL_MS,
  BOSS_HONEYCOMB_MAX_ALPHA,
  BOSS_HONEYCOMB_MAX_CELLS,
  BOSS_HONEYCOMB_MAX_FILL_ALPHA,
  BOSS_NEBULA_COLORS,
  BOSS_OPEN_START_MS,
  BOSS_PORTAL_COLORS,
  BOSS_PORTAL_FULL_MS,
  BOSS_PORTAL_RADIUS_FACTOR,
  BOSS_PORTAL_START_MS,
  BOSS_RIM_FADE_END_MS,
  BOSS_RIM_FADE_START_MS,
  BOSS_SHATTER_MAX_ROT_RAD,
  BOSS_SHATTER_START_MS,
  BOSS_STARFIELD_FADE_START_MS,
  BOSS_STREAK_MAX_TINT,
  BOSS_STREAK_TINT_COLOR,
  BOSS_WARP_DURATION_MS,
  computeArrivalFlashOpacity,
  computeBossCellShatter,
  computeBossColorMix,
  computeBossCoreDimMultiplier,
  computeBossCrackGrowth,
  computeBossHoleAlpha,
  computeBossPortalRadius,
  computeBossRimFade,
  computeStreakLengthFactor,
  computeWarpSpeed,
  computeWarpTiming,
  createBossHoneycombLayout,
  createWarpStars,
  generateBossCracks,
  getBossInterpolatedPalette,
  getRegularHexagonVertices,
  getWarpPalette,
  MAX_DPR,
  MAX_STREAK_COUNT,
  WARP_CORE_RADIUS_FACTOR,
  WARP_DEFAULT_DURATION_MS,
  WARP_FAILSAFE_MARGIN_MS,
  WARP_FLASH_END_MS,
  WARP_FLASH_PEAK_MS,
  WARP_FLASH_PEAK_OPACITY,
  WARP_FLASH_START_MS,
  WARP_IN_MS,
  WARP_LOADING_CAP_MS,
  WARP_MAX_DURATION_MS,
  WARP_MAX_FLASH_HZ,
  WARP_MIN_DURATION_MS,
  WARP_OUT_MS,
  WARP_PEAK_SPEED_MULTIPLIER,
  WARP_PEAK_STREAK_LENGTH_FACTOR,
  WARP_REDUCED_MOTION_MS,
  WARP_STREAK_COLORS,
} from '../game/transition/warpConfig.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

test('computeWarpTiming stays within 1200-1800ms, caps at 2500ms while loading, and uses short fade for reducedMotion', () => {
  const normal = computeWarpTiming()
  assert.equal(normal.totalMs, WARP_DEFAULT_DURATION_MS)
  assert.ok(normal.totalMs >= WARP_MIN_DURATION_MS && normal.totalMs <= WARP_MAX_DURATION_MS)
  assert.equal(normal.inMs, WARP_IN_MS)
  assert.equal(normal.outMs, WARP_OUT_MS)
  assert.equal(normal.inMs + normal.holdMs + normal.outMs, normal.totalMs)

  const loading = computeWarpTiming({ durationMs: 1600, loadingWaitMs: 5000 })
  assert.equal(loading.totalMs, WARP_LOADING_CAP_MS)
  assert.ok(WARP_FAILSAFE_MARGIN_MS <= 200)

  const reduced = computeWarpTiming({ durationMs: 1400, reducedMotion: true })
  assert.equal(reduced.reducedMotion, true)
  assert.equal(reduced.totalMs, WARP_REDUCED_MOTION_MS)

  assert.ok(WARP_MAX_FLASH_HZ <= 3)
  assert.equal(MAX_DPR, 2)
  assert.equal(createWarpStars(999).length, MAX_STREAK_COUNT)
  assert.equal(WARP_CORE_RADIUS_FACTOR, 0.55)
})

test('arrival flash curve has a single peak <= 0.92, rise >= 150ms, fall >= 250ms, and is 0 in reduced motion', () => {
  assert.equal(computeArrivalFlashOpacity(0, false), 0)
  assert.equal(computeArrivalFlashOpacity(949, false), 0)
  assert.equal(computeArrivalFlashOpacity(WARP_FLASH_START_MS, false), 0)
  assert.equal(computeArrivalFlashOpacity(WARP_FLASH_PEAK_MS, false), WARP_FLASH_PEAK_OPACITY)
  assert.equal(computeArrivalFlashOpacity(WARP_FLASH_END_MS, false), 0)

  assert.ok(WARP_FLASH_PEAK_MS - WARP_FLASH_START_MS >= 150)
  assert.ok(WARP_FLASH_END_MS - WARP_FLASH_PEAK_MS >= 250)

  let prev = 0
  let dirChanges = 0
  let dir = 0
  for (let t = 950; t <= 1400; t += 10) {
    const v = computeArrivalFlashOpacity(t, false)
    assert.ok(v >= 0 && v <= 0.92)
    const d = v > prev ? 1 : v < prev ? -1 : 0
    if (d !== 0 && dir !== 0 && d !== dir) dirChanges += 1
    if (d !== 0) dir = d
    prev = v
    assert.equal(computeArrivalFlashOpacity(t, true), 0)
  }
  assert.equal(dirChanges, 1)
})

test('speed curve is monotonic increasing, peaks at 2.5x, and streak length grows with speed', () => {
  let prevS = -1
  let prevLen = -1
  for (let i = 0; i <= 10; i++) {
    const p = i / 10
    const s = computeWarpSpeed(p)
    const len = computeStreakLengthFactor(s)
    assert.ok(s >= prevS)
    assert.ok(len >= prevLen)
    prevS = s
    prevLen = len
  }
  assert.equal(computeWarpSpeed(1), WARP_PEAK_SPEED_MULTIPLIER)
  assert.ok(WARP_PEAK_SPEED_MULTIPLIER > 1.0)
  assert.equal(computeStreakLengthFactor(WARP_PEAK_SPEED_MULTIPLIER), WARP_PEAK_STREAK_LENGTH_FACTOR)
})

test('warp palette contains white, ice blue, strong blue, light yellow with no red-dominant colours', () => {
  assert.equal(WARP_STREAK_COLORS.white, '#FFFFFF')
  assert.equal(WARP_STREAK_COLORS.iceBlue, '#BFE3FF')
  assert.equal(WARP_STREAK_COLORS.strongBlue, '#3B8BFF')
  assert.equal(WARP_STREAK_COLORS.lightYellow, '#FFF6C8')

  const pal = getWarpPalette('w1')
  const hexes = [pal.bg, ...pal.nebula, ...Object.values(pal.streaks)]
  for (const hex of hexes) {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    assert.equal(r > g + 40 && r > b + 40, false, `Red-dominant colour found: ${hex}`)
  }
})

test('WarpOverlay is full-screen anti-aliased, capped DPR<=2, cleans up listeners/rAF, and has no focus trap', () => {
  const overlaySrc = fs.readFileSync(path.join(srcDir, 'game/transition/WarpOverlay.jsx'), 'utf-8')
  assert.equal(/pixelated/.test(overlaySrc), false)
  assert.equal(/\b(480|270)\b/.test(overlaySrc), false)
  assert.match(overlaySrc, /devicePixelRatio/)
  assert.match(overlaySrc, /MAX_DPR/)
  assert.match(overlaySrc, /addEventListener\('resize'/)
  assert.match(overlaySrc, /removeEventListener\('resize'/)
  assert.match(overlaySrc, /cancelAnimationFrame/)
  assert.match(overlaySrc, /aria-hidden="true"/)
  assert.match(overlaySrc, /pointer-events-auto/)
  assert.equal(/tabIndex|\.focus\(|onKeyDown|onKeyUp/.test(overlaySrc), false)
  assert.match(overlaySrc, /WARP_LOADING_CAP_MS \+ WARP_FAILSAFE_MARGIN_MS/)
})

test('useWarpNavigate does not use previewWarp, previewWarp never navigates, and ProtectedRoute guards /dashboard', () => {
  const hookSrc = fs.readFileSync(path.join(srcDir, 'game/transition/useWarpNavigate.js'), 'utf-8')
  assert.equal(/previewWarp/.test(hookSrc), false)

  const ctxSrc = fs.readFileSync(path.join(srcDir, 'game/transition/WarpContext.jsx'), 'utf-8')
  const previewBlock = ctxSrc.slice(ctxSrc.indexOf('const previewWarp'), ctxSrc.indexOf('const handleComplete'))
  assert.equal(/\bnavigate\(/.test(previewBlock), false)

  const appSrc = fs.readFileSync(path.join(srcDir, 'App.jsx'), 'utf-8')
  const protectedBlock = appSrc.slice(
    appSrc.indexOf('<Route element={<ProtectedRoute />}>'),
    appSrc.indexOf('</Route>', appSrc.indexOf('<Route element={<ProtectedRoute />}>'))
  )
  assert.match(protectedBlock, /path="\/dashboard"/)
  assert.match(protectedBlock, /path="\/dev\/game-demo"/)
})

test('boss v2 timing is 1700ms within 1200-2500ms, loading cap 2.5s, failsafe cap + 0.2s, and no white flash', () => {
  assert.equal(BOSS_WARP_DURATION_MS, 1700)
  const boss = computeWarpTiming({ durationMs: BOSS_WARP_DURATION_MS })
  assert.equal(boss.totalMs, 1700)
  assert.ok(boss.totalMs >= 1200 && boss.totalMs <= 2500)
  const loading = computeWarpTiming({ durationMs: BOSS_WARP_DURATION_MS, loadingWaitMs: 9000 })
  assert.equal(loading.totalMs, 2500)
  assert.equal(WARP_LOADING_CAP_MS + WARP_FAILSAFE_MARGIN_MS, 2700)

  const overlaySrc = fs.readFileSync(path.join(srcDir, 'game/transition/WarpOverlay.jsx'), 'utf-8')
  const bossFn = overlaySrc.slice(overlaySrc.indexOf('const renderBossFrame'), overlaySrc.indexOf('const renderFrame'))
  assert.equal(/computeArrivalFlashOpacity/.test(bossFn), false)
  assert.match(bossFn, /renderWarpStarfield\(/)
  assert.match(bossFn, /destination-out/)
  assert.match(bossFn, /BOSS_STARFIELD_FADE_START_MS/)
  assert.equal(BOSS_STARFIELD_FADE_START_MS, 1000)
})

test('boss v2 colour mix m(t) is monotonic 0->1 over 200-1200ms, constant outside, and matches normal/boss palettes', () => {
  assert.equal(BOSS_COLOR_SHIFT_START_MS, 200)
  assert.equal(BOSS_COLOR_SHIFT_END_MS, 1200)
  assert.equal(computeBossColorMix(0), 0)
  assert.equal(computeBossColorMix(200), 0)
  assert.equal(computeBossColorMix(1200), 1)
  assert.equal(computeBossColorMix(1700), 1)

  let prev = -1
  for (let t = 200; t <= 1200; t += 50) {
    const m = computeBossColorMix(t)
    assert.ok(m >= prev && m >= 0 && m <= 1)
    prev = m
  }

  const normal = getWarpPalette('w1')
  const atZero = getBossInterpolatedPalette(0, 'w1')
  assert.equal(atZero.bg, normal.bg)
  assert.equal(atZero.nebula[0], normal.nebula[0])
  assert.equal(atZero.nebula[1], normal.nebula[1])

  const atOne = getBossInterpolatedPalette(1, 'w1')
  assert.equal(atOne.bg, BOSS_BG_COLOR)
  assert.equal(atOne.nebula[0], BOSS_NEBULA_COLORS.toxicDark)
  assert.equal(atOne.nebula[1], BOSS_NEBULA_COLORS.toxicBright)
  assert.equal(atOne.nebula[2], BOSS_NEBULA_COLORS.amber)
  assert.equal(BOSS_STREAK_TINT_COLOR, '#E8F5B0')
  assert.ok(BOSS_STREAK_MAX_TINT <= 0.35)
  assert.equal(computeBossCoreDimMultiplier(750), 1)
  assert.equal(computeBossCoreDimMultiplier(1000), 0)
})

test('boss v2 honeycomb layout is deterministic, capped at 90 cells, coarser on low-end, and shatters cleanly', () => {
  const normalLayout = createBossHoneycombLayout(1280, 720, false)
  const normalLayoutB = createBossHoneycombLayout(1280, 720, false)
  assert.deepEqual(normalLayout, normalLayoutB)
  assert.ok(normalLayout.cells.length > 0 && normalLayout.cells.length <= BOSS_HONEYCOMB_MAX_CELLS)
  assert.ok(BOSS_HONEYCOMB_MAX_ALPHA <= 0.22)
  assert.ok(BOSS_HONEYCOMB_MAX_FILL_ALPHA <= 0.04)

  const coarseLayout = createBossHoneycombLayout(1280, 720, true)
  assert.ok(coarseLayout.cells.length <= Math.floor(BOSS_HONEYCOMB_MAX_CELLS / 2))

  const sampleCell = normalLayout.cells[Math.min(5, normalLayout.cells.length - 1)]
  const preShatter = computeBossCellShatter(sampleCell, 800, 1200)
  assert.equal(preShatter.alpha, 1)
  assert.equal(preShatter.scale, 1)

  const midShatter = computeBossCellShatter(sampleCell, 800, BOSS_SHATTER_START_MS + 250)
  assert.ok(midShatter.scale >= 1 && midShatter.scale <= 1.25)
  assert.ok(Math.abs(midShatter.rotation) <= BOSS_SHATTER_MAX_ROT_RAD + 1e-6)
  assert.ok(midShatter.alpha >= 0 && midShatter.alpha <= 1)
})

test('boss v2 hexagon geometry, hole opening, and rim fade are monotonic and cover viewport', () => {
  const cx = 640
  const cy = 360
  const verts = getRegularHexagonVertices(cx, cy, 100)
  assert.equal(verts.length, 6)

  const side0 = Math.hypot(verts[1].x - verts[0].x, verts[1].y - verts[0].y)
  for (let i = 0; i < 6; i++) {
    const a = verts[i]
    const b = verts[(i + 1) % 6]
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - side0) < 1e-6)
  }

  const minDim = 720
  const halfDiag = Math.hypot(cx, cy)
  assert.equal(computeBossPortalRadius(BOSS_PORTAL_START_MS, minDim, halfDiag), 0)
  assert.ok(
    Math.abs(computeBossPortalRadius(BOSS_PORTAL_FULL_MS, minDim, halfDiag) - minDim * BOSS_PORTAL_RADIUS_FACTOR) < 1e-6
  )

  let prevR = -1
  for (let t = BOSS_OPEN_START_MS; t <= BOSS_WARP_DURATION_MS; t += 25) {
    const r = computeBossPortalRadius(t, minDim, halfDiag)
    assert.ok(r >= prevR)
    prevR = r
  }
  assert.ok(prevR * Math.cos(Math.PI / 6) >= halfDiag)

  assert.equal(computeBossHoleAlpha(BOSS_OPEN_START_MS, false), 0)
  assert.equal(computeBossHoleAlpha(BOSS_HOLE_FULL_MS, false), 1)
  assert.equal(computeBossHoleAlpha(BOSS_HOLE_FULL_MS, true), 0)

  assert.equal(computeBossRimFade(BOSS_RIM_FADE_START_MS), 1)
  assert.equal(computeBossRimFade(BOSS_RIM_FADE_END_MS), 0)
})

test('boss v2 cracks are deterministic, 6 bolts with 1 branch, monotonic growth, bounded in viewport', () => {
  const params = { seed: 4242, cx: 640, cy: 360, portalRadius: 50, viewportWidth: 1280, viewportHeight: 720 }
  const cracksA = generateBossCracks(params)
  const cracksB = generateBossCracks(params)
  assert.deepEqual(cracksA, cracksB)
  assert.equal(cracksA.length, BOSS_CRACKS_COUNT)
  assert.ok(BOSS_CRACKS_MAX_ALPHA <= 0.8)

  for (const cr of cracksA) {
    assert.ok(cr.mainPoints.length >= 2)
    assert.ok(cr.branchPoints.length >= 2)
    for (const pt of [...cr.mainPoints, ...cr.branchPoints]) {
      assert.ok(pt.x >= 0 && pt.x <= 1280 && pt.y >= 0 && pt.y <= 720)
    }
  }

  let prevG = -1
  for (let t = 1000; t <= 1250; t += 25) {
    const g = computeBossCrackGrowth(t)
    assert.ok(g >= prevG && g >= 0 && g <= 1)
    prevG = g
  }
})

test('boss v2 palette has no red-dominant colours and low-end guard drops glow/trails/halves streaks', () => {
  const hexes = [
    BOSS_BG_COLOR,
    BOSS_STREAK_TINT_COLOR,
    ...Object.values(BOSS_NEBULA_COLORS),
    ...Object.values(BOSS_PORTAL_COLORS),
  ]
  for (const hex of hexes) {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    assert.equal(r > g + 65 && r > b + 65, false, `Red-dominant colour found: ${hex}`)
  }

  const overlaySrc = fs.readFileSync(path.join(srcDir, 'game/transition/WarpOverlay.jsx'), 'utf-8')
  assert.match(overlaySrc, /activeStreakCount = Math\.max\(1, Math\.floor\(stars\.length \/ 2\)\)/)
  assert.match(overlaySrc, /trailEnabled = false/)
  assert.match(overlaySrc, /glowEnabled = false/)
  assert.match(overlaySrc, /createBossHoneycombLayout\(cssW, cssH, true\)/)
})

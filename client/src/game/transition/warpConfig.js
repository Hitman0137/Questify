export const WARP_IN_MS = 150
export const WARP_OUT_MS = 400
export const WARP_MIN_DURATION_MS = 1200
export const WARP_DEFAULT_DURATION_MS = 1400
export const WARP_MAX_DURATION_MS = 1800
export const WARP_LOADING_CAP_MS = 2500
export const WARP_FAILSAFE_MARGIN_MS = 200
export const WARP_REDUCED_MOTION_MS = 200
export const WARP_MAX_FLASH_HZ = 3
export const MAX_STREAK_COUNT = 240
export const DEFAULT_STREAK_COUNT = 240
export const MAX_DPR = 2
export const LOW_END_FRAME_MS = 24

export const WARP_PEAK_SPEED_MULTIPLIER = 2.5
export const WARP_PEAK_STREAK_LENGTH_FACTOR = 0.35
export const WARP_CORE_RADIUS_FACTOR = 0.55

export const WARP_FLASH_START_MS = 950
export const WARP_FLASH_PEAK_MS = 1100
export const WARP_FLASH_END_MS = 1400
export const WARP_FLASH_PEAK_OPACITY = 0.92

export const WARP_BG_COLOR = '#070B16'
export const WARP_STREAK_COLORS = {
  white: '#FFFFFF',
  iceBlue: '#BFE3FF',
  strongBlue: '#3B8BFF',
  lightYellow: '#FFF6C8',
}

export const WORLD_NEBULA_TONES = {
  w1: ['#0B1E4A', '#12306E'],
  w2: ['#111A4E', '#1C2A75'],
  w3: ['#0B2246', '#16386B'],
  w4: ['#092550', '#12407A'],
  w5: ['#0A2344', '#143B68'],
}

export function getWarpPalette(world = 'w1') {
  return {
    bg: WARP_BG_COLOR,
    nebula: WORLD_NEBULA_TONES[world] || WORLD_NEBULA_TONES.w1,
    streaks: WARP_STREAK_COLORS,
  }
}

export function computeWarpTiming({
  durationMs = WARP_DEFAULT_DURATION_MS,
  loadingWaitMs = 0,
  reducedMotion = false,
} = {}) {
  if (reducedMotion) {
    return {
      totalMs: WARP_REDUCED_MOTION_MS,
      inMs: 100,
      holdMs: 0,
      outMs: 100,
      reducedMotion: true,
    }
  }
  const base = Math.max(
    WARP_MIN_DURATION_MS,
    Math.min(WARP_MAX_DURATION_MS, Number.isFinite(durationMs) ? durationMs : WARP_DEFAULT_DURATION_MS)
  )
  const extraWait = Number.isFinite(loadingWaitMs) && loadingWaitMs > 0 ? loadingWaitMs : 0
  const totalMs = Math.min(WARP_LOADING_CAP_MS, base + extraWait)
  const inMs = WARP_IN_MS
  const outMs = WARP_OUT_MS
  const holdMs = Math.max(0, totalMs - inMs - outMs)
  return { totalMs, inMs, holdMs, outMs, reducedMotion: false }
}

/**
 * Steeper ease-in speed curve (t^3.5) peaking at 2.5x v2 speed.
 */
export function computeWarpSpeed(progress) {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  return Math.pow(t, 3.5) * WARP_PEAK_SPEED_MULTIPLIER
}

/**
 * Streak length factor grows with speed up to 0.35 of screen diagonal at peak.
 */
export function computeStreakLengthFactor(speedValue) {
  const norm = Math.max(0, Math.min(1, speedValue / WARP_PEAK_SPEED_MULTIPLIER))
  return norm * WARP_PEAK_STREAK_LENGTH_FACTOR
}

/**
 * Single smooth arrival flash: 0 before 950ms, smoothstep up to <=0.92 at 1100ms,
 * ease-out down to 0 at 1400ms. Always 0 under reducedMotion.
 */
export function computeArrivalFlashOpacity(elapsedMs, reducedMotion = false) {
  if (reducedMotion || !Number.isFinite(elapsedMs)) return 0
  if (elapsedMs < WARP_FLASH_START_MS || elapsedMs >= WARP_FLASH_END_MS) return 0
  if (elapsedMs <= WARP_FLASH_PEAK_MS) {
    const t = (elapsedMs - WARP_FLASH_START_MS) / (WARP_FLASH_PEAK_MS - WARP_FLASH_START_MS)
    const smooth = t * t * (3 - 2 * t)
    return smooth * WARP_FLASH_PEAK_OPACITY
  }
  const t = (elapsedMs - WARP_FLASH_PEAK_MS) / (WARP_FLASH_END_MS - WARP_FLASH_PEAK_MS)
  const inv = 1 - t
  const easeOut = 1 - inv * inv * inv
  return Math.max(0, (1 - easeOut) * WARP_FLASH_PEAK_OPACITY)
}

export function createWarpStars(count = DEFAULT_STREAK_COUNT) {
  const safeCount = Math.max(1, Math.min(MAX_STREAK_COUNT, Math.floor(count)))
  const stars = []
  let seed = 42
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < safeCount; i++) {
    stars.push({
      angle: nextRand() * Math.PI * 2,
      radialOffset: 0.08 + nextRand() * 0.85,
      z: 0.15 + nextRand() * 0.85,
      speed: 0.65 + nextRand() * 0.7,
      isYellow: i % 8 === 0,
      prevX: null,
      prevY: null,
    })
  }
  return stars
}

// ============================================================================
// Boss Warp Variant (v2) — Pure Config & Geometry/Timing Helpers
// ============================================================================

export const BOSS_WARP_DURATION_MS = 1700
export const BOSS_COLOR_SHIFT_START_MS = 200
export const BOSS_COLOR_SHIFT_END_MS = 1200

export const BOSS_CORE_DIM_START_MS = 750
export const BOSS_CORE_DIM_END_MS = 1000
export const BOSS_STARFIELD_FADE_START_MS = 1000
export const BOSS_STARFIELD_FADE_END_MS = 1300
export const BOSS_CAMERA_MAX_SCALE = 1.05
export const BOSS_CAMERA_END_MS = 1300

export const BOSS_HONEYCOMB_START_MS = 700
export const BOSS_HONEYCOMB_FADE_IN_END_MS = 1000
export const BOSS_HONEYCOMB_MAX_ALPHA = 0.22
export const BOSS_HONEYCOMB_MAX_FILL_ALPHA = 0.04
export const BOSS_HONEYCOMB_MAX_CELLS = 90

export const BOSS_PORTAL_START_MS = 800
export const BOSS_PORTAL_FULL_MS = 1100
export const BOSS_PORTAL_RADIUS_FACTOR = 0.07

export const BOSS_CRACKS_START_MS = 1000
export const BOSS_CRACKS_GROW_END_MS = 1200
export const BOSS_CRACKS_END_MS = 1350
export const BOSS_CRACKS_COUNT = 6
export const BOSS_CRACKS_MAX_ALPHA = 0.8

export const BOSS_SHATTER_START_MS = 1250
export const BOSS_SHATTER_MAX_DELAY_MS = 250
export const BOSS_SHATTER_DURATION_MS = 300
export const BOSS_SHATTER_MAX_ROT_RAD = (8 * Math.PI) / 180

export const BOSS_OPEN_START_MS = 1300
export const BOSS_HOLE_FULL_MS = 1550
export const BOSS_RIM_FADE_START_MS = 1500
export const BOSS_RIM_FADE_END_MS = 1700

export const BOSS_BG_COLOR = '#060A06'
export const BOSS_STREAK_TINT_COLOR = '#E8F5B0'
export const BOSS_STREAK_MAX_TINT = 0.35

export const BOSS_NEBULA_COLORS = {
  toxicDark: '#2F4A1E',
  toxicBright: '#6FA030',
  amber: '#C98A1E',
}
export const BOSS_WORLD_NEBULA_TONES = {
  w1: ['#2F4A1E', '#6FA030', '#C98A1E'],
  w2: ['#2A4A24', '#639E36', '#C69224'],
  w3: ['#2E4826', '#6AA03A', '#C48F22'],
  w4: ['#2C4B20', '#69A22E', '#CC881D'],
  w5: ['#31491D', '#739D2D', '#C78E20'],
}
export const BOSS_PORTAL_COLORS = {
  fill: '#05060A',
  fillCenter: '#020305',
  rimCore: '#FFFCEB',
  rimGlow: '#FFF6C8',
  rimAmber: '#C98A1E',
}

function createSeededRng(seed) {
  let state = (seed >>> 0) || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function srgbToLinear(c) {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

function linearToSrgb(lin) {
  const clamped = Math.max(0, Math.min(1, lin))
  const s = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  return Math.round(s * 255)
}

export function lerpLinearRgb(hexA, hexB, mix) {
  const m = Math.max(0, Math.min(1, Number.isFinite(mix) ? mix : 0))
  if (m <= 0) return hexA.toUpperCase()
  if (m >= 1) return hexB.toUpperCase()

  const r1 = parseInt(hexA.slice(1, 3), 16)
  const g1 = parseInt(hexA.slice(3, 5), 16)
  const b1 = parseInt(hexA.slice(5, 7), 16)

  const r2 = parseInt(hexB.slice(1, 3), 16)
  const g2 = parseInt(hexB.slice(3, 5), 16)
  const b2 = parseInt(hexB.slice(5, 7), 16)

  const r = linearToSrgb(srgbToLinear(r1) * (1 - m) + srgbToLinear(r2) * m)
  const g = linearToSrgb(srgbToLinear(g1) * (1 - m) + srgbToLinear(g2) * m)
  const b = linearToSrgb(srgbToLinear(b1) * (1 - m) + srgbToLinear(b2) * m)

  const toHex = (n) => n.toString(16).padStart(2, '0').toUpperCase()
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function computeBossColorMix(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_COLOR_SHIFT_START_MS) return 0
  if (elapsedMs >= BOSS_COLOR_SHIFT_END_MS) return 1
  const t = (elapsedMs - BOSS_COLOR_SHIFT_START_MS) / (BOSS_COLOR_SHIFT_END_MS - BOSS_COLOR_SHIFT_START_MS)
  return t * t * (3 - 2 * t)
}

export function getBossInterpolatedPalette(mix, world = 'w1') {
  const normal = getWarpPalette(world)
  const bossNebula = BOSS_WORLD_NEBULA_TONES[world] || BOSS_WORLD_NEBULA_TONES.w1
  const m = Math.max(0, Math.min(1, Number.isFinite(mix) ? mix : 0))
  return {
    bg: lerpLinearRgb(normal.bg, BOSS_BG_COLOR, m),
    nebula: [
      lerpLinearRgb(normal.nebula[0], bossNebula[0], m),
      lerpLinearRgb(normal.nebula[1], bossNebula[1], m),
      lerpLinearRgb(normal.nebula[1], bossNebula[2], m),
    ],
    streaks: normal.streaks,
  }
}

export function computeBossCoreDimMultiplier(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_CORE_DIM_START_MS) return 1
  if (elapsedMs >= BOSS_CORE_DIM_END_MS) return 0
  return 1 - (elapsedMs - BOSS_CORE_DIM_START_MS) / (BOSS_CORE_DIM_END_MS - BOSS_CORE_DIM_START_MS)
}

export function computeBossPortalRadius(elapsedMs, minDim, halfDiag) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_PORTAL_START_MS) return 0
  const baseR = minDim * BOSS_PORTAL_RADIUS_FACTOR
  if (elapsedMs < BOSS_PORTAL_FULL_MS) {
    const t = (elapsedMs - BOSS_PORTAL_START_MS) / (BOSS_PORTAL_FULL_MS - BOSS_PORTAL_START_MS)
    const inv = 1 - t
    return baseR * (1 - inv * inv * inv)
  }
  if (elapsedMs < BOSS_OPEN_START_MS) {
    return baseR
  }
  const fullR = (halfDiag / Math.cos(Math.PI / 6)) * 1.05
  const t = Math.min(1, (elapsedMs - BOSS_OPEN_START_MS) / (BOSS_WARP_DURATION_MS - BOSS_OPEN_START_MS))
  const smoother = t * t * t * (t * (t * 6 - 15) + 10)
  return baseR + (fullR - baseR) * smoother
}

export function computeBossHoleAlpha(elapsedMs, reducedMotion = false) {
  if (reducedMotion || !Number.isFinite(elapsedMs) || elapsedMs <= BOSS_OPEN_START_MS) return 0
  if (elapsedMs >= BOSS_HOLE_FULL_MS) return 1
  const t = (elapsedMs - BOSS_OPEN_START_MS) / (BOSS_HOLE_FULL_MS - BOSS_OPEN_START_MS)
  return t * t * (3 - 2 * t)
}

export function computeBossRimFade(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_RIM_FADE_START_MS) return 1
  if (elapsedMs >= BOSS_RIM_FADE_END_MS) return 0
  return 1 - (elapsedMs - BOSS_RIM_FADE_START_MS) / (BOSS_RIM_FADE_END_MS - BOSS_RIM_FADE_START_MS)
}

export function getRegularHexagonVertices(cx, cy, radius) {
  const verts = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    verts.push({
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
    })
  }
  return verts
}

export function createBossHoneycombLayout(viewportWidth, viewportHeight, coarse = false) {
  const minDim = Math.min(viewportWidth, viewportHeight)
  const baseRadius = Math.max(18, minDim / 9)
  const cellRadius = coarse ? baseRadius * 1.42 : baseRadius
  const maxCells = coarse ? Math.floor(BOSS_HONEYCOMB_MAX_CELLS / 2) : BOSS_HONEYCOMB_MAX_CELLS
  const cx = viewportWidth / 2
  const cy = viewportHeight / 2
  const dx = 1.5 * cellRadius
  const dy = Math.sqrt(3) * cellRadius

  const cols = Math.ceil(viewportWidth / dx) + 2
  const rows = Math.ceil(viewportHeight / dy) + 2
  const halfCols = Math.ceil(cols / 2)
  const halfRows = Math.ceil(rows / 2)

  const candidates = []
  const rng = createSeededRng(3137)
  for (let q = -halfCols; q <= halfCols; q++) {
    for (let r = -halfRows; r <= halfRows; r++) {
      const x = cx + q * dx
      const y = cy + (r + (q & 1 ? 0.5 : 0)) * dy
      if (x < -cellRadius || x > viewportWidth + cellRadius || y < -cellRadius || y > viewportHeight + cellRadius) {
        continue
      }
      const dist = Math.hypot(x - cx, y - cy)
      candidates.push({
        x,
        y,
        dist,
        angle: Math.atan2(y - cy, x - cx),
        rotDir: rng() > 0.5 ? 1 : -1,
        rotFactor: 0.4 + rng() * 0.6,
      })
    }
  }

  candidates.sort((a, b) => a.dist - b.dist)
  return {
    cellRadius,
    cells: candidates.slice(0, maxCells),
  }
}

export function computeBossCellShatter(cell, maxDist, elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_SHATTER_START_MS) {
    return { offsetX: 0, offsetY: 0, scale: 1, rotation: 0, alpha: 1 }
  }
  const distNorm = maxDist > 0 ? Math.min(1, cell.dist / maxDist) : 0
  const delay = distNorm * BOSS_SHATTER_MAX_DELAY_MS
  const localT = Math.max(0, Math.min(1, (elapsedMs - (BOSS_SHATTER_START_MS + delay)) / BOSS_SHATTER_DURATION_MS))
  if (localT <= 0) {
    return { offsetX: 0, offsetY: 0, scale: 1, rotation: 0, alpha: 1 }
  }
  const inv = 1 - localT
  const easeOut = 1 - inv * inv * inv
  return {
    offsetX: Math.cos(cell.angle) * easeOut,
    offsetY: Math.sin(cell.angle) * easeOut,
    scale: 1 + 0.25 * easeOut,
    rotation: cell.rotDir * cell.rotFactor * BOSS_SHATTER_MAX_ROT_RAD * easeOut,
    alpha: Math.max(0, 1 - localT),
  }
}

function clampPointToViewport(x, y, width, height) {
  return {
    x: Math.max(0, Math.min(width, x)),
    y: Math.max(0, Math.min(height, y)),
  }
}

function subdivideCrack(p0, p1, depth, dispScale, rng, width, height) {
  let pts = [clampPointToViewport(p0.x, p0.y, width, height), clampPointToViewport(p1.x, p1.y, width, height)]
  let scale = dispScale
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      const offset = (rng() - 0.5) * 2 * scale
      const mid = clampPointToViewport((a.x + b.x) / 2 + nx * offset, (a.y + b.y) / 2 + ny * offset, width, height)
      next.push(mid, b)
    }
    pts = next
    scale *= 0.55
  }
  return pts
}

export function generateBossCracks({
  seed = 4242,
  cx,
  cy,
  portalRadius,
  viewportWidth,
  viewportHeight,
}) {
  const rng = createSeededRng(seed)
  const diag = Math.hypot(viewportWidth, viewportHeight)
  const cracks = []

  for (let c = 0; c < BOSS_CRACKS_COUNT; c++) {
    const angle = (c / BOSS_CRACKS_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.25
    const startR = Math.max(4, portalRadius)
    const length = diag * (0.25 + rng() * 0.2)
    const p0 = { x: cx + Math.cos(angle) * startR, y: cy + Math.sin(angle) * startR }
    const p1 = { x: cx + Math.cos(angle) * (startR + length), y: cy + Math.sin(angle) * (startR + length) }

    const mainPoints = subdivideCrack(p0, p1, 4, length * 0.12, rng, viewportWidth, viewportHeight)
    const branchIdx = 4 + Math.floor(rng() * Math.max(1, mainPoints.length - 8))
    const origin = mainPoints[Math.min(branchIdx, mainPoints.length - 1)]
    const brAngle = angle + (rng() > 0.5 ? 1 : -1) * (0.35 + rng() * 0.4)
    const brLen = length * (0.28 + rng() * 0.2)
    const bp1 = { x: origin.x + Math.cos(brAngle) * brLen, y: origin.y + Math.sin(brAngle) * brLen }
    const branchPoints = subdivideCrack(origin, bp1, 2, brLen * 0.14, rng, viewportWidth, viewportHeight)

    cracks.push({ mainPoints, branchPoints })
  }

  return cracks
}

export function computeBossCrackGrowth(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= BOSS_CRACKS_START_MS) return 0
  if (elapsedMs >= BOSS_CRACKS_GROW_END_MS) return 1
  const t = (elapsedMs - BOSS_CRACKS_START_MS) / (BOSS_CRACKS_GROW_END_MS - BOSS_CRACKS_START_MS)
  const inv = 1 - t
  return 1 - inv * inv * inv
}

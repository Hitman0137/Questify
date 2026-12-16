import { W1_PALETTE } from '../assets/manifestLoader.js'
import { roundPos, STAGE_HEIGHT, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import {
  SPECIAL_AURA_PARTICLE_COUNT,
  SPECIAL_BOLT_COUNT,
  SPECIAL_DIM_FADE_IN_MS,
  SPECIAL_DIM_FADE_OUT_MS,
  SPECIAL_DIM_MAX_ALPHA,
  SPECIAL_DIM_REDUCED_ALPHA,
  SPECIAL_EMBER_MAX_MS,
  SPECIAL_EMBER_MIN_MS,
  SPECIAL_FIZZLE_DOT_COUNT,
  SPECIAL_SHARD_COUNT,
} from './combatConfig.js'

function createSeededRng(seed) {
  let s = (seed >>> 0) || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function clampStageX(x) {
  return Math.max(0, Math.min(STAGE_WIDTH - 1, roundPos(x)))
}

function clampStageY(y) {
  return Math.max(0, Math.min(STAGE_HEIGHT - 1, roundPos(y)))
}

/**
 * Smooth dim overlay alpha:
 * - Reduced motion: fixed 0.15 while active, 0 otherwise
 * - Normal: monotonic 0 -> 0.25 over 150 ms, monotonic 0.25 -> 0 over 200 ms after impact
 */
export function computeSpecialDimAlpha({
  active = false,
  elapsedMs = 0,
  fadeOutElapsedMs = -1,
  reducedMotion = false,
} = {}) {
  if (reducedMotion) {
    return active ? SPECIAL_DIM_REDUCED_ALPHA : 0
  }
  if (fadeOutElapsedMs >= 0) {
    const t = Math.max(0, Math.min(1, fadeOutElapsedMs / SPECIAL_DIM_FADE_OUT_MS))
    return Math.max(0, SPECIAL_DIM_MAX_ALPHA * (1 - t))
  }
  if (!active) return 0
  const t = Math.max(0, Math.min(1, elapsedMs / SPECIAL_DIM_FADE_IN_MS))
  return Math.min(SPECIAL_DIM_MAX_ALPHA, SPECIAL_DIM_MAX_ALPHA * t)
}

/**
 * 28-40 aura particles (2x2 px squares, W1 orange/light_orange/cyan) spiraling inward.
 */
export function createChargeAuraParticles(
  seed = 101,
  chestX = 72,
  chestY = 156,
  count = SPECIAL_AURA_PARTICLE_COUNT
) {
  const safeCount = Math.max(28, Math.min(40, Math.floor(count)))
  const rng = createSeededRng(seed)
  const colors = [W1_PALETTE.orange, W1_PALETTE.light_orange, W1_PALETTE.visor_cyan]
  const particles = []
  for (let i = 0; i < safeCount; i++) {
    particles.push({
      chestX,
      chestY,
      startAngle: (i / safeCount) * Math.PI * 2 + rng() * 0.4,
      startRadius: 24 + rng() * 26,
      spinTurns: 1.2 + rng() * 0.8,
      color: colors[i % colors.length],
    })
  }
  return particles
}

export function sampleChargeAuraParticle(p, progress) {
  const t = Math.max(0, Math.min(1, progress))
  const r = p.startRadius * (1 - t)
  const angle = p.startAngle + t * Math.PI * 2 * p.spinTurns
  return {
    x: clampStageX(p.chestX + Math.cos(angle) * r),
    y: clampStageY(p.chestY + Math.sin(angle) * r),
    size: 2,
    color: p.color,
  }
}

export function computeChargeGroundEllipse(progress) {
  const t = Math.max(0, Math.min(1, progress))
  const eased = 1 - (1 - t) * (1 - t)
  return {
    rx: Math.max(4, roundPos(6 + eased * 18)),
    ry: Math.max(2, roundPos(2 + eased * 4)),
  }
}

/**
 * Create 2-3 ember squares per tick with lifetime 250-400 ms drifting up and back.
 */
export function createTrailEmbers(seed, x, y, count = 2) {
  const safeCount = Math.max(2, Math.min(3, Math.floor(count)))
  const rng = createSeededRng(seed)
  const colors = [W1_PALETTE.orange, W1_PALETTE.light_orange, W1_PALETTE.cream]
  const embers = []
  for (let i = 0; i < safeCount; i++) {
    const lifetimeMs = SPECIAL_EMBER_MIN_MS + Math.floor(rng() * (SPECIAL_EMBER_MAX_MS - SPECIAL_EMBER_MIN_MS + 1))
    embers.push({
      x: clampStageX(x + (rng() - 0.5) * 6),
      y: clampStageY(y + (rng() - 0.5) * 6),
      vx: -(18 + rng() * 26),
      vy: -(14 + rng() * 22),
      ageMs: 0,
      lifetimeMs,
      size: rng() > 0.4 ? 2 : 1,
      color: colors[i % colors.length],
    })
  }
  return embers
}

function subdivideBoltPoints(x0, y0, x1, y1, rng, dispScale) {
  let pts = [{ x: clampStageX(x0), y: clampStageY(y0) }, { x: clampStageX(x1), y: clampStageY(y1) }]
  let scale = dispScale
  for (let d = 0; d < 3; d++) {
    const next = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      const off = (rng() - 0.5) * 2 * scale
      next.push(
        {
          x: clampStageX((a.x + b.x) / 2 + nx * off),
          y: clampStageY((a.y + b.y) / 2 + ny * off),
        },
        b
      )
    }
    pts = next
    scale *= 0.55
  }
  return pts
}

/**
 * 2-3 thin jagged bolts connecting muzzle to leading bullet and arcing to ground.
 */
export function generateSpecialBoltSet({
  seed = 707,
  x0 = 96,
  y0 = 156,
  x1 = 220,
  y1 = 160,
  groundY = WALKING_LINE_Y,
  count = SPECIAL_BOLT_COUNT,
} = {}) {
  const safeCount = Math.max(2, Math.min(3, Math.floor(count)))
  const rng = createSeededRng(seed)
  const bolts = []

  for (let i = 0; i < safeCount; i++) {
    const isGroundArc = i === safeCount - 1
    const tx = isGroundArc ? (x0 + x1) / 2 + (rng() - 0.5) * 30 : x1
    const ty = isGroundArc ? groundY - 2 : y1 + (rng() - 0.5) * 10
    const pts = subdivideBoltPoints(x0, y0, tx, ty, rng, 10)
    bolts.push({ points: pts, isGroundArc })
  }
  return bolts
}

export function createImpactShards(seed = 909, x = 260, y = 170, count = SPECIAL_SHARD_COUNT) {
  const safeCount = Math.max(10, Math.min(14, Math.floor(count)))
  const rng = createSeededRng(seed)
  const colors = [W1_PALETTE.orange, W1_PALETTE.light_orange, W1_PALETTE.cream, W1_PALETTE.visor_cyan]
  const shards = []
  for (let i = 0; i < safeCount; i++) {
    const angle = (i / safeCount) * Math.PI * 2 + (rng() - 0.5) * 0.35
    const speed = 55 + rng() * 75
    shards.push({
      x: clampStageX(x),
      y: clampStageY(y),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      size: rng() > 0.5 ? 3 : 2,
      ageMs: 0,
      lifetimeMs: 320 + Math.floor(rng() * 120),
      color: colors[i % colors.length],
    })
  }
  return shards
}

export function createFizzleDots(seed = 505, x = 72, y = 156, count = SPECIAL_FIZZLE_DOT_COUNT) {
  const safeCount = Math.max(6, Math.min(8, Math.floor(count)))
  const rng = createSeededRng(seed)
  const dots = []
  for (let i = 0; i < safeCount; i++) {
    dots.push({
      x: clampStageX(x + (rng() - 0.5) * 20),
      y: clampStageY(y + (rng() - 0.5) * 10),
      vx: (rng() - 0.5) * 18,
      vy: 24 + rng() * 28,
      ageMs: 0,
      lifetimeMs: 360,
      color: W1_PALETTE.visor_cyan,
    })
  }
  return dots
}

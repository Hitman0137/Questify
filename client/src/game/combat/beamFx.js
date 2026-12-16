import { W1_PALETTE } from '../assets/manifestLoader.js'
import { roundPos, STAGE_HEIGHT, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import {
  SPECIAL_BEAM_CHARGE_DUST_COUNT,
  SPECIAL_BEAM_EXTEND_PXPS,
  SPECIAL_BEAM_FADE_MS,
  SPECIAL_BEAM_FLOW_PXPS,
  SPECIAL_BEAM_ORB_MAX_PX,
  SPECIAL_BEAM_ORB_MIN_PX,
  SPECIAL_BEAM_RIPPLE_MAX_HZ,
  SPECIAL_BEAM_SUSTAIN_SPARK_COUNT,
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
 * Stepped whole-pixel orb diameter from 4 px to 22 px during charge.
 */
export function computeBeamOrbDiameter(progress) {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const raw = SPECIAL_BEAM_ORB_MIN_PX + (SPECIAL_BEAM_ORB_MAX_PX - SPECIAL_BEAM_ORB_MIN_PX) * t
  const stepped = Math.floor(raw / 2) * 2
  return Math.max(SPECIAL_BEAM_ORB_MIN_PX, Math.min(SPECIAL_BEAM_ORB_MAX_PX, stepped))
}

/**
 * Beam thickness multiplier (0..1): monotonic rise in extend, 1 in sustain, monotonic fall in fade.
 */
export function computeBeamThicknessScale(phase, progress) {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  if (phase === 'BEAM_EXTEND') return 0.35 + 0.65 * t
  if (phase === 'BEAM_SUSTAIN') return 1
  if (phase === 'BEAM_FADE') return Math.max(0, 1 - t)
  return 0
}

/**
 * Beam horizontal length from muzzleX to enemy hurtbox left edge (never hard-coded).
 */
export function computeBeamLength(muzzleX, hurtboxLeftX, extendElapsedMs, extendSpeedPxPs = SPECIAL_BEAM_EXTEND_PXPS) {
  const targetLen = Math.max(0, roundPos(hurtboxLeftX) - roundPos(muzzleX))
  const currentLen = roundPos((Math.max(0, extendElapsedMs) / 1000) * extendSpeedPxPs)
  return {
    targetLen,
    currentLen: Math.min(targetLen, currentLen),
  }
}

/**
 * Whole-pixel stripe flow offset along the beam (0 under reduced motion).
 */
export function computeBeamFlowOffset(elapsedMs, reducedMotion = false) {
  if (reducedMotion || !Number.isFinite(elapsedMs)) return 0
  return roundPos((Math.max(0, elapsedMs) / 1000) * SPECIAL_BEAM_FLOW_PXPS)
}

/**
 * Deterministic +-1 px edge ripple at <= 4 Hz (0 under reduced motion).
 */
export function computeBeamEdgeRipple(xOffset, elapsedMs, reducedMotion = false) {
  if (reducedMotion || !Number.isFinite(elapsedMs)) return 0
  const phase = (elapsedMs / 1000) * Math.PI * 2 * SPECIAL_BEAM_RIPPLE_MAX_HZ + xOffset * 0.14
  return Math.round(Math.sin(phase))
}

export function createBeamDustParticles(
  seed = 202,
  feetX = 72,
  groundY = WALKING_LINE_Y,
  count = SPECIAL_BEAM_CHARGE_DUST_COUNT
) {
  const safeCount = Math.max(10, Math.min(14, Math.floor(count)))
  const rng = createSeededRng(seed)
  const colors = [W1_PALETTE.sand, W1_PALETTE.cream, W1_PALETTE.steel_light]
  const dust = []
  for (let i = 0; i < safeCount; i++) {
    dust.push({
      x: clampStageX(feetX + (rng() - 0.5) * 36),
      y: clampStageY(groundY - 2 - rng() * 4),
      vx: (rng() - 0.5) * 34,
      vy: -(12 + rng() * 20),
      ageMs: 0,
      lifetimeMs: 320 + Math.floor(rng() * 140),
      size: rng() > 0.5 ? 2 : 1,
      color: colors[i % colors.length],
    })
  }
  return dust
}

export function createBeamSustainSparks(
  seed = 303,
  impactX = 290,
  impactY = 156,
  count = SPECIAL_BEAM_SUSTAIN_SPARK_COUNT
) {
  const safeCount = Math.max(12, Math.min(16, Math.floor(count)))
  const rng = createSeededRng(seed)
  const colors = [W1_PALETTE.cream, W1_PALETTE.light_orange, W1_PALETTE.orange, W1_PALETTE.visor_cyan]
  const sparks = []
  for (let i = 0; i < safeCount; i++) {
    sparks.push({
      x: clampStageX(impactX),
      y: clampStageY(impactY + (rng() - 0.5) * 12),
      vx: -(70 + rng() * 110),
      vy: (rng() - 0.5) * 65,
      ageMs: 0,
      lifetimeMs: 220 + Math.floor(rng() * 140),
      size: rng() > 0.4 ? 2 : 1,
      color: colors[i % colors.length],
    })
  }
  return sparks
}

export function createBeamGroundCracks(seed = 404, impactX = 290, groundY = WALKING_LINE_Y) {
  const rng = createSeededRng(seed)
  const cracks = []
  for (let i = 0; i < 4; i++) {
    const x0 = clampStageX(impactX + (rng() - 0.5) * 24)
    const x1 = clampStageX(x0 + (rng() - 0.5) * 28)
    const y1 = clampStageY(groundY + 3 + rng() * 9)
    cracks.push({ x0, y0: groundY, x1, y1 })
  }
  return cracks
}

export function computeBeamFadeProgress(fadeElapsedMs) {
  return Math.max(0, Math.min(1, (Number.isFinite(fadeElapsedMs) ? fadeElapsedMs : 0) / SPECIAL_BEAM_FADE_MS))
}

import { W1_PALETTE } from '../assets/manifestLoader.js'
import { roundPos } from '../engine/scaling.js'

/**
 * Clamp a numeric count to [0, max]. NaN, negatives, and non-finite values become 0.
 */
export function clampVisualCount(value, max = 5) {
  const safeMax = Number.isFinite(max) && max > 0 ? Math.floor(max) : 0
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.min(safeMax, Math.floor(value))
}

/**
 * Pure presentational state for SpecialMeter (<= 2 Hz blink when ready, steady under reducedMotion).
 */
export function getSpecialMeterState(value, max = 5, elapsedSec = 0, reducedMotion = false) {
  const safeMax = Number.isFinite(max) && max > 0 ? Math.floor(max) : 5
  const clamped = clampVisualCount(value, safeMax)
  const isReady = clamped >= safeMax && safeMax > 0
  let frameIndex
  if (isReady) {
    if (reducedMotion) {
      frameIndex = 6
    } else {
      // 1 Hz cycle = 2 frame toggles/sec (<= 2 Hz limit)
      frameIndex = Math.floor(Math.max(0, elapsedSec) * 2) % 2 === 0 ? 6 : 7
    }
  } else {
    frameIndex = Math.min(5, Math.round((clamped / safeMax) * 5))
  }
  return {
    clamped,
    max: safeMax,
    isReady,
    frameIndex,
    percent: safeMax > 0 ? Math.round((clamped / safeMax) * 100) : 0,
  }
}

/**
 * Pure presentational state for Hearts: array of booleans (true = full, false = empty).
 */
export function getHeartsState(lives, maxLives = 3) {
  const safeMax = Number.isFinite(maxLives) && maxLives > 0 ? Math.floor(maxLives) : 0
  const clamped = clampVisualCount(lives, safeMax)
  return Array.from({ length: safeMax }, (_, i) => i < clamped)
}

/**
 * Runtime code-drawn health bar (no sprite). Whole-pixel coordinates, W1 palette.
 */
export function drawHealthBar(ctx, x, y, width, height, value, max, fillColor = W1_PALETTE.light_olive) {
  if (!ctx) return
  const rx = roundPos(x)
  const ry = roundPos(y)
  const rw = Math.max(4, roundPos(width))
  const rh = Math.max(4, roundPos(height))
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1
  const ratio = Math.max(0, Math.min(1, Number.isFinite(value) ? value / safeMax : 0))
  const innerW = Math.max(0, rw - 2)
  const fillW = Math.round(innerW * ratio)

  ctx.fillStyle = W1_PALETTE.outline
  ctx.fillRect(rx, ry, rw, rh)
  ctx.fillStyle = W1_PALETTE.steel_dark
  ctx.fillRect(rx + 1, ry + 1, innerW, rh - 2)
  if (fillW > 0) {
    ctx.fillStyle = ratio <= 0.25 ? W1_PALETTE.orange : fillColor
    ctx.fillRect(rx + 1, ry + 1, fillW, rh - 2)
  }
}

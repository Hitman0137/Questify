import { computeGroundedY, roundPos, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'
import {
  DEFLECT_BOX_WIDTH,
  ENGAGE_DISTANCE_BY_ENEMY,
  HERO_SCREEN_X,
  HURTBOX_INSET_PX,
  MUZZLE_OFFSET_X,
} from './combatConfig.js'

/**
 * Compute tight opaque bounding box from plain RGBA pixel data of a single frame.
 */
export function computeOpaqueBoundsFromPixels(pixelData, width, height, alphaThreshold = 1) {
  if (!pixelData || !Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    return null
  }
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = pixelData[(y * width + x) * 4 + 3]
      if (alpha >= alphaThreshold) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) return null
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  }
}

/**
 * Derive world-space hurtbox from sidecar metrics and optional opaque pixel bounds.
 * Falls back to 50% cell width and 70% cell height centred above the pivot.
 */
export function deriveHurtboxFromSidecar(
  sidecar,
  worldX,
  groundY = WALKING_LINE_Y,
  pixelBounds = null,
  yOffset = 0,
  insetPx = HURTBOX_INSET_PX
) {
  const fw = Number.isFinite(sidecar?.frameWidth) && sidecar.frameWidth > 0 ? sidecar.frameWidth : 48
  const fh = Number.isFinite(sidecar?.frameHeight) && sidecar.frameHeight > 0 ? sidecar.frameHeight : 48
  const px = Number.isFinite(sidecar?.pivot?.x) ? sidecar.pivot.x : fw / 2
  const py = Number.isFinite(sidecar?.pivot?.y) ? sidecar.pivot.y : fh

  const cellLeft = roundPos(worldX - px)
  const cellTop = computeGroundedY(py, groundY) + roundPos(yOffset)

  if (pixelBounds && pixelBounds.width > 0 && pixelBounds.height > 0) {
    const inset = Math.max(0, roundPos(insetPx))
    const rawW = pixelBounds.width - inset * 2
    const rawH = pixelBounds.height - inset * 2
    const w = Math.max(2, rawW)
    const h = Math.max(2, rawH)
    const x = cellLeft + pixelBounds.minX + Math.floor((pixelBounds.width - w) / 2)
    const y = cellTop + pixelBounds.minY + Math.floor((pixelBounds.height - h) / 2)
    return { x, y, width: w, height: h }
  }

  const w = Math.max(2, Math.round(fw * 0.5))
  const h = Math.max(2, Math.round(fh * 0.7))
  const x = roundPos(worldX - w / 2)
  const y = roundPos(groundY + yOffset - h)
  return { x, y, width: w, height: h }
}

/**
 * Thin deflect box directly in front (left) of the enemy hurtbox.
 */
export function deriveDeflectBox(hurtbox, width = DEFLECT_BOX_WIDTH) {
  if (!hurtbox) return null
  const w = Math.max(2, roundPos(width))
  return {
    x: hurtbox.x - w,
    y: hurtbox.y,
    width: w,
    height: hurtbox.height,
  }
}

/**
 * Resolve per-enemy engage distance (px from muzzle to enemy hurtbox left edge),
 * automatically reducing it if heroX + muzzleOffset + distance + hurtboxWidth >= STAGE_WIDTH.
 */
export function resolveSafeEngageDistance(
  kind,
  hurtboxWidth,
  muzzleScreenX = HERO_SCREEN_X + MUZZLE_OFFSET_X,
  stageWidth = STAGE_WIDTH
) {
  const desired = ENGAGE_DISTANCE_BY_ENEMY[kind] ?? 200
  const hw = Number.isFinite(hurtboxWidth) && hurtboxWidth > 0 ? hurtboxWidth : 24
  const maxAllowed = Math.max(24, stageWidth - muzzleScreenX - hw - 2)
  return Math.min(desired, maxAllowed)
}

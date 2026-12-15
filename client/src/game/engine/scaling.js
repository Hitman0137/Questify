export const STAGE_WIDTH = 480
export const STAGE_HEIGHT = 270
export const WALKING_LINE_Y = 200
export const GROUND_BAND_HEIGHT = 70
export const GROUND_TILE_PERIOD = 32

/**
 * Compute largest integer scale >= 1 that fits inside the container, centered.
 */
export function computeIntegerScale(
  containerWidth,
  containerHeight,
  stageWidth = STAGE_WIDTH,
  stageHeight = STAGE_HEIGHT
) {
  const cw = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : stageWidth
  const ch = Number.isFinite(containerHeight) && containerHeight > 0 ? containerHeight : stageHeight
  const rawScale = Math.floor(Math.min(cw / stageWidth, ch / stageHeight))
  const scale = Math.max(1, rawScale)
  const width = stageWidth * scale
  const height = stageHeight * scale
  const offsetX = Math.floor((cw - width) / 2)
  const offsetY = Math.floor((ch - height) / 2)
  return { scale, width, height, offsetX, offsetY }
}

/**
 * Round to whole pixel coordinate (no sub-pixel drawing).
 */
export function roundPos(value) {
  return Number.isFinite(value) ? Math.round(value) : 0
}

/**
 * Compute top-left Y coordinate so a sprite's pivot sits on groundY (default 200).
 * With lowest opaque row at pivotY - 1, the placed lowest opaque row is groundY - 1 (199).
 */
export function computeGroundedY(pivotY, groundY = WALKING_LINE_Y) {
  const py = Number.isFinite(pivotY) ? pivotY : 0
  return Math.round(groundY - py)
}

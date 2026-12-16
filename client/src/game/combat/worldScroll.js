import { W1_PALETTE } from '../assets/manifestLoader.js'
import { GROUND_TILE_PERIOD, roundPos, STAGE_WIDTH, WALKING_LINE_Y } from '../engine/scaling.js'

function createRng(seed = 1337) {
  let s = (seed >>> 0) || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function worldToScreenX(worldX, cameraX) {
  return roundPos(worldX) - roundPos(cameraX)
}

export function screenToWorldX(screenX, cameraX) {
  return roundPos(screenX) + roundPos(cameraX)
}

export function getGroundTileOffset(cameraX) {
  const cx = roundPos(cameraX)
  return ((cx % GROUND_TILE_PERIOD) + GROUND_TILE_PERIOD) % GROUND_TILE_PERIOD
}

/**
 * Deterministic code-drawn props standing on y = WALKING_LINE_Y (200).
 */
export function createWorldProps(seed = 1337, count = 28, spacing = 115) {
  const rng = createRng(seed)
  const kinds = ['crate', 'signpost', 'cable_stub']
  const props = []
  let x = 140
  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(rng() * kinds.length)]
    props.push({
      id: `prop_${i}`,
      kind,
      worldX: roundPos(x),
    })
    x += spacing + Math.floor(rng() * 65)
  }
  return props
}

/**
 * Draw a single W1-palette prop standing on groundY (200) with 1 px outline.
 */
export function drawWorldProp(ctx, prop, screenX, groundY = WALKING_LINE_Y) {
  if (!ctx || !prop) return
  const sx = roundPos(screenX)
  const gy = roundPos(groundY)
  if (sx < -32 || sx > STAGE_WIDTH + 32) return

  if (prop.kind === 'crate') {
    const w = 16
    const h = 14
    const top = gy - h
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx, top, w, h)
    ctx.fillStyle = W1_PALETTE.sand
    ctx.fillRect(sx + 1, top + 1, w - 2, h - 2)
    ctx.fillStyle = W1_PALETTE.dark_orange
    ctx.fillRect(sx + 2, top + 6, w - 4, 2)
    ctx.fillRect(sx + 7, top + 2, 2, h - 4)
  } else if (prop.kind === 'signpost') {
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx + 5, gy - 20, 4, 20)
    ctx.fillRect(sx, gy - 22, 14, 9)
    ctx.fillStyle = W1_PALETTE.steel
    ctx.fillRect(sx + 6, gy - 19, 2, 19)
    ctx.fillStyle = W1_PALETTE.cream
    ctx.fillRect(sx + 1, gy - 21, 12, 7)
    ctx.fillStyle = W1_PALETTE.visor_cyan
    ctx.fillRect(sx + 3, gy - 19, 8, 2)
  } else {
    // cable_stub
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx, gy - 9, 10, 9)
    ctx.fillStyle = W1_PALETTE.steel_dark
    ctx.fillRect(sx + 1, gy - 8, 8, 8)
    ctx.fillStyle = W1_PALETTE.orange
    ctx.fillRect(sx + 3, gy - 6, 4, 2)
  }
}

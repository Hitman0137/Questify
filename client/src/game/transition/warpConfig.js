import { W1_PALETTE } from '../assets/manifestLoader.js'

export const WARP_MIN_DURATION_MS = 700
export const WARP_DEFAULT_DURATION_MS = 900
export const WARP_MAX_DURATION_MS = 1200
export const WARP_LOADING_CAP_MS = 2000
export const WARP_REDUCED_MOTION_MS = 220
export const WARP_MAX_FLASH_HZ = 3

export const WORLD_WARP_PALETTES = {
  w1: [
    W1_PALETTE.outline,
    W1_PALETTE.olive,
    W1_PALETTE.sand,
    W1_PALETTE.orange,
    W1_PALETTE.visor_cyan,
  ],
  w2: ['#181629', '#3D2B56', '#7F5AF0', '#2CB67D', '#FFFFFE'],
  w3: ['#141B24', '#334155', '#64748B', '#F59E0B', '#E2E8F0'],
  w4: ['#0F172A', '#1E3A8A', '#06B6D4', '#A78BFA', '#F8FAFC'],
  w5: ['#132019', '#166534', '#22C55E', '#38BDF8', '#FEF08A'],
}

export function getWarpPalette(world = 'w1') {
  return WORLD_WARP_PALETTES[world] || WORLD_WARP_PALETTES.w1
}

export function computeWarpTiming({
  durationMs = WARP_DEFAULT_DURATION_MS,
  loadingWaitMs = 0,
  reducedMotion = false,
} = {}) {
  if (reducedMotion) {
    return {
      totalMs: WARP_REDUCED_MOTION_MS,
      inMs: 110,
      holdMs: 0,
      outMs: 110,
      reducedMotion: true,
    }
  }
  const base = Math.max(
    WARP_MIN_DURATION_MS,
    Math.min(WARP_MAX_DURATION_MS, Number.isFinite(durationMs) ? durationMs : WARP_DEFAULT_DURATION_MS)
  )
  const extraWait = Number.isFinite(loadingWaitMs) && loadingWaitMs > 0 ? loadingWaitMs : 0
  const totalMs = Math.min(WARP_LOADING_CAP_MS, base + extraWait)
  const inMs = Math.round(totalMs * 0.35)
  const outMs = Math.round(totalMs * 0.35)
  const holdMs = Math.max(0, totalMs - inMs - outMs)
  return { totalMs, inMs, holdMs, outMs, reducedMotion: false }
}

export function createWarpStars(count = 48) {
  const stars = []
  let seed = 42
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + nextRand() * 0.15
    stars.push({
      angle,
      dist: 6 + nextRand() * 40,
      speed: 25 + nextRand() * 55,
      colorIndex: 1 + (i % 4),
    })
  }
  return stars
}

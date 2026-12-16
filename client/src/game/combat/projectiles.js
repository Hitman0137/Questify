import { W1_PALETTE } from '../assets/manifestLoader.js'
import { roundPos, STAGE_HEIGHT, STAGE_WIDTH } from '../engine/scaling.js'
import {
  BULLET_HEIGHT,
  BULLET_LIFETIME_SEC,
  BULLET_POOL_MAX,
  BULLET_SPEED,
  BULLET_TAIL_LENGTH,
  BULLET_WIDTH,
  SPECIAL_DAMAGE_MULTIPLIER,
} from './combatConfig.js'

/**
 * Fixed-capacity projectile pool (no unbounded allocation, no leaks).
 */
export function createBulletPool(maxBullets = BULLET_POOL_MAX) {
  const cap = Math.max(1, Math.floor(maxBullets))
  const items = Array.from({ length: cap }, () => ({
    active: false,
    owner: 'hero',
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    dirX: 1,
    dirY: 0,
    speed: BULLET_SPEED,
    arcVy: 0,
    gravity: 0,
    width: BULLET_WIDTH,
    height: BULLET_HEIGHT,
    damage: 1,
    kind: 'normal',
    age: 0,
    lifetime: BULLET_LIFETIME_SEC,
  }))
  return { cap, items }
}

export function spawnBullet(
  pool,
  {
    owner = 'hero',
    x,
    y,
    dirX = 1,
    dirY = 0,
    speed = BULLET_SPEED,
    arcVy = 0,
    gravity = 0,
    width = BULLET_WIDTH,
    height = BULLET_HEIGHT,
    damage = 1,
    kind = 'normal',
    lifetime = BULLET_LIFETIME_SEC,
  }
) {
  if (!pool || !Array.isArray(pool.items)) return null
  const slot = pool.items.find((b) => !b.active)
  if (!slot) return null

  const mag = Math.hypot(dirX, dirY) || 1
  slot.active = true
  slot.owner = owner === 'enemy' ? 'enemy' : 'hero'
  slot.x = x
  slot.y = y
  slot.prevX = x
  slot.prevY = y
  slot.dirX = dirX / mag
  slot.dirY = dirY / mag
  slot.speed = speed
  slot.arcVy = arcVy
  slot.gravity = gravity
  slot.width = width
  slot.height = height
  slot.damage = kind === 'special' ? damage * SPECIAL_DAMAGE_MULTIPLIER : damage
  slot.kind = kind
  slot.age = 0
  slot.lifetime = lifetime
  return slot
}

export function despawnBullet(bullet) {
  if (bullet) bullet.active = false
}

export function stepBulletPool(pool, dtSec, cameraX = 0) {
  if (!pool || !Array.isArray(pool.items)) return
  const dt = Math.max(0, dtSec)
  const minX = cameraX - 32
  const maxX = cameraX + STAGE_WIDTH + 32

  for (let i = 0; i < pool.items.length; i++) {
    const b = pool.items[i]
    if (!b.active) continue
    b.prevX = b.x
    b.prevY = b.y
    b.x += b.dirX * b.speed * dt
    b.y += b.dirY * b.speed * dt + b.arcVy * dt
    if (b.gravity !== 0) {
      b.arcVy += b.gravity * dt
    }
    b.age += dt

    if (
      b.age >= b.lifetime ||
      b.x + b.width < minX ||
      b.x > maxX ||
      b.y + b.height < -16 ||
      b.y > STAGE_HEIGHT + 16
    ) {
      b.active = false
    }
  }
}

export function getActiveBullets(pool) {
  if (!pool || !Array.isArray(pool.items)) return []
  return pool.items.filter((b) => b.active)
}

export function getBulletRects(bullet) {
  return {
    prevRect: {
      x: bullet.prevX,
      y: bullet.prevY,
      width: bullet.width,
      height: bullet.height,
    },
    nextRect: {
      x: bullet.x,
      y: bullet.y,
      width: bullet.width,
      height: bullet.height,
    },
  }
}

/**
 * Draw code-rendered normal bullet: cream core, 6px light-orange tail, 1px #1B1F1A outline.
 */
export function drawNormalBullet(ctx, bullet, cameraX = 0) {
  if (!ctx || !bullet?.active) return
  const sx = roundPos(bullet.x - cameraX)
  const sy = roundPos(bullet.y)
  const w = roundPos(bullet.width)
  const h = roundPos(bullet.height)

  // Light-orange 6 px tail behind bullet
  ctx.fillStyle = W1_PALETTE.light_orange
  ctx.fillRect(sx - BULLET_TAIL_LENGTH, sy + 1, BULLET_TAIL_LENGTH, Math.max(1, h - 2))

  // 1 px outline
  ctx.fillStyle = W1_PALETTE.outline
  ctx.fillRect(sx - 1, sy - 1, w + 2, h + 2)

  // Cream core
  ctx.fillStyle = W1_PALETTE.cream
  ctx.fillRect(sx, sy, w, h)
}

/**
 * Draw code-rendered enemy projectiles (whole pixels, W1 palette, 1px #1B1F1A outline).
 */
export function drawEnemyProjectile(ctx, bullet, cameraX = 0) {
  if (!ctx || !bullet?.active) return
  const sx = roundPos(bullet.x - cameraX)
  const sy = roundPos(bullet.y)

  if (bullet.kind === 'slime_glob') {
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx - 1, sy - 1, 8, 8)
    ctx.fillStyle = W1_PALETTE.olive
    ctx.fillRect(sx, sy, 6, 6)
    ctx.fillStyle = W1_PALETTE.light_olive
    ctx.fillRect(sx + 1, sy + 1, 3, 2)
  } else if (bullet.kind === 'bug_dart') {
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx - 1, sy - 1, 10, 5)
    ctx.fillStyle = W1_PALETTE.orange
    ctx.fillRect(sx, sy, 8, 3)
    ctx.fillStyle = W1_PALETTE.light_orange
    ctx.fillRect(sx + 1, sy + 1, 4, 1)
  } else {
    // Fallback for golem_wave if sprite not loaded
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(sx - 1, sy - 1, 18, 10)
    ctx.fillStyle = W1_PALETTE.sand
    ctx.fillRect(sx, sy, 16, 8)
  }
}

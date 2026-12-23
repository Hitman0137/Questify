import { W1_PALETTE } from '../assets/manifestLoader'
import { HERO_MINUS_ONE_MS } from '../combat/combatConfig'
import { drawEnemyProjectile, drawNormalBullet, getActiveBullets } from '../combat/projectiles'
import { drawWorldProp, getGroundTileOffset, worldToScreenX } from '../combat/worldScroll'
import {
  computeGroundedY,
  GROUND_TILE_PERIOD,
  roundPos,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WALKING_LINE_Y,
} from '../engine/scaling'

/**
 * Draw layered world backgrounds, scrolling ground, and props.
 * Falls back to solid theme/palette colors if any texture is missing.
 */
export function drawCombatStageBackground(
  ctx,
  { bundle, art, theme, cameraX = 0, shakeX = 0, shakeY = 0, props = [] }
) {
  ctx.fillStyle = theme?.skyColor || '#070b14'
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)

  if (bundle && art) {
    for (const bgKey of art.backgrounds || []) {
      const tex = bundle.getTexture(bgKey)
      if (tex?.image) {
        ctx.drawImage(tex.image, 0, shakeY)
      }
    }

    const groundTex = bundle.getTexture(art.groundTexture) || bundle.getSprite(art.groundTexture)
    const gx = getGroundTileOffset(cameraX)
    if (groundTex?.image) {
      ctx.drawImage(groundTex.image, -gx + shakeX, WALKING_LINE_Y + shakeY)
      if (gx > 0) {
        ctx.drawImage(
          groundTex.image,
          0,
          0,
          GROUND_TILE_PERIOD,
          70,
          STAGE_WIDTH - gx + shakeX,
          WALKING_LINE_Y + shakeY,
          GROUND_TILE_PERIOD,
          70
        )
      }
    } else {
      ctx.fillStyle = W1_PALETTE.olive
      ctx.fillRect(0, WALKING_LINE_Y + shakeY, STAGE_WIDTH, STAGE_HEIGHT - WALKING_LINE_Y)
    }
  } else {
    ctx.fillStyle = theme?.groundColor || W1_PALETTE.olive
    ctx.fillRect(0, WALKING_LINE_Y, STAGE_WIDTH, STAGE_HEIGHT - WALKING_LINE_Y)
  }

  for (const prop of props) {
    const sx = worldToScreenX(prop.worldX, cameraX) + shakeX
    drawWorldProp(ctx, prop, sx, WALKING_LINE_Y + shakeY)
  }
}

/**
 * Draw the hero sprite with optional hurt flash tint and floating -1 indicator.
 */
export function drawCombatHero(
  ctx,
  {
    bundle,
    heroSpriteKey,
    heroPlayer,
    heroX,
    shakeX = 0,
    shakeY = 0,
    heroHurtFlashFrames = 0,
    reducedMotion = false,
    tintCanvasRef = null,
    heroMinusOneTimerMs = 0,
  }
) {
  if (!bundle || !heroPlayer) return
  const heroSp = bundle.getSprite(heroSpriteKey)
  if (!heroSp?.image) return

  const dx = roundPos(heroX - heroSp.pivot.x) + shakeX
  const dy = computeGroundedY(heroSp.pivot.y, WALKING_LINE_Y) + shakeY

  if (heroHurtFlashFrames > 0 && !reducedMotion && typeof document !== 'undefined' && tintCanvasRef) {
    if (!tintCanvasRef.current) {
      tintCanvasRef.current = document.createElement('canvas')
    }
    const scratch = tintCanvasRef.current
    if (scratch.width !== heroSp.frameWidth || scratch.height !== heroSp.frameHeight) {
      scratch.width = heroSp.frameWidth
      scratch.height = heroSp.frameHeight
    }
    const sctx = scratch.getContext('2d')
    if (sctx) {
      sctx.clearRect(0, 0, heroSp.frameWidth, heroSp.frameHeight)
      sctx.globalCompositeOperation = 'source-over'
      sctx.globalAlpha = 1
      sctx.drawImage(
        heroSp.image,
        heroPlayer.frameIndex * heroSp.frameWidth,
        0,
        heroSp.frameWidth,
        heroSp.frameHeight,
        0,
        0,
        heroSp.frameWidth,
        heroSp.frameHeight
      )
      sctx.globalCompositeOperation = 'source-atop'
      sctx.globalAlpha = 0.6
      sctx.fillStyle = W1_PALETTE.white
      sctx.fillRect(0, 0, heroSp.frameWidth, heroSp.frameHeight)
      ctx.drawImage(scratch, dx, dy)
    }
  } else {
    ctx.drawImage(
      heroSp.image,
      heroPlayer.frameIndex * heroSp.frameWidth,
      0,
      heroSp.frameWidth,
      heroSp.frameHeight,
      dx,
      dy,
      heroSp.frameWidth,
      heroSp.frameHeight
    )
  }

  if (heroMinusOneTimerMs > 0) {
    const rise = Math.round(((HERO_MINUS_ONE_MS - heroMinusOneTimerMs) / HERO_MINUS_ONE_MS) * 14)
    ctx.fillStyle = W1_PALETTE.outline
    ctx.font = '8px monospace'
    ctx.fillText('-1', roundPos(heroX) - 5, WALKING_LINE_Y - 76 - rise + 1)
    ctx.fillStyle = W1_PALETTE.orange
    ctx.fillText('-1', roundPos(heroX) - 6, WALKING_LINE_Y - 76 - rise)
  }
}

/**
 * Draw a clear fallback boss or enemy silhouette when the sprite sheet is missing or placeholder.
 */
export function drawFallbackCombatEnemy(
  ctx,
  { enemyScreenX, yOff = 0, shakeX = 0, shakeY = 0, isBoss = false }
) {
  const cx = roundPos(enemyScreenX) + shakeX
  const gy = WALKING_LINE_Y + roundPos(yOff) + shakeY

  if (isBoss) {
    const w = 54
    const h = 64
    const x = cx - Math.floor(w / 2)
    const y = gy - h
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4)
    ctx.fillStyle = '#4c1d95'
    ctx.fillRect(x, y, w, h)
    // Crown / horns
    ctx.fillStyle = W1_PALETTE.orange
    ctx.fillRect(x + 4, y - 8, 8, 8)
    ctx.fillRect(x + w - 12, y - 8, 8, 8)
    ctx.fillRect(x + Math.floor(w / 2) - 4, y - 10, 8, 10)
    // Glowing visor
    ctx.fillStyle = W1_PALETTE.visor_cyan
    ctx.fillRect(x + 10, y + 16, w - 20, 8)
    // Armor trim
    ctx.fillStyle = W1_PALETTE.light_orange
    ctx.fillRect(x + 8, y + 34, w - 16, 4)
    return
  }

  const w = 28
  const h = 28
  const x = cx - Math.floor(w / 2)
  const y = gy - h
  ctx.fillStyle = W1_PALETTE.outline
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
  ctx.fillStyle = W1_PALETTE.orange
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = W1_PALETTE.cream
  ctx.fillRect(x + 6, y + 8, 5, 5)
  ctx.fillRect(x + 16, y + 8, 5, 5)
}

/**
 * Draw the enemy or boss sprite grounded on the walking line.
 */
export function drawCombatEnemy(
  ctx,
  {
    bundle,
    enemySpriteKey,
    enemyPlayer,
    enemyScreenX,
    yOff = 0,
    forceIdle0 = false,
    shakeX = 0,
    shakeY = 0,
    isBoss = false,
  }
) {
  if (!bundle || !enemyPlayer) {
    drawFallbackCombatEnemy(ctx, { enemyScreenX, yOff, shakeX, shakeY, isBoss })
    return
  }
  const enemySp = bundle.getSprite(enemySpriteKey)
  if (!enemySp?.image || enemySp.isPlaceholder) {
    drawFallbackCombatEnemy(ctx, { enemyScreenX, yOff, shakeX, shakeY, isBoss })
    return
  }

  const fIdx = forceIdle0 ? 0 : enemyPlayer.frameIndex
  const dx = roundPos(enemyScreenX - enemySp.pivot.x) + shakeX
  const dy = computeGroundedY(enemySp.pivot.y, WALKING_LINE_Y) + roundPos(yOff) + shakeY
  ctx.drawImage(
    enemySp.image,
    fIdx * enemySp.frameWidth,
    0,
    enemySp.frameWidth,
    enemySp.frameHeight,
    dx,
    dy,
    enemySp.frameWidth,
    enemySp.frameHeight
  )
}

/**
 * Draw active normal bullets, enemy projectiles, and boss shockwaves.
 */
export function drawCombatProjectiles(
  ctx,
  { bundle, pool, shockwaveSpriteKey = 'fx_shockwave', shockwavePlayer = null, cameraX = 0 }
) {
  for (const b of getActiveBullets(pool)) {
    if (b.owner === 'enemy') {
      if (b.kind === 'golem_wave' && bundle && shockwavePlayer) {
        const sp = bundle.getSprite(shockwaveSpriteKey)
        if (sp?.image) {
          ctx.drawImage(
            sp.image,
            shockwavePlayer.frameIndex * sp.frameWidth,
            0,
            sp.frameWidth,
            sp.frameHeight,
            worldToScreenX(b.x, cameraX) - Math.round(sp.frameWidth / 4),
            roundPos(WALKING_LINE_Y - sp.pivot.y),
            sp.frameWidth,
            sp.frameHeight
          )
          continue
        }
      }
      drawEnemyProjectile(ctx, b, cameraX)
      continue
    }
    if (b.kind === 'normal') {
      drawNormalBullet(ctx, b, cameraX)
    }
  }
}

export function drawNineSlicePanel(ctx, sprite, x, y, w, h, border = 8) {
  if (!sprite?.image) {
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = W1_PALETTE.steel_dark
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4)
    return
  }
  const img = sprite.image
  const sw = sprite.frameWidth || 48
  const sh = sprite.frameHeight || 48
  const b = Math.min(border, Math.floor(sw / 3), Math.floor(sh / 3))
  const midSrcW = sw - b * 2
  const midSrcH = sh - b * 2
  const midDstW = Math.max(1, w - b * 2)
  const midDstH = Math.max(1, h - b * 2)

  ctx.drawImage(img, 0, 0, b, b, x, y, b, b)
  ctx.drawImage(img, b, 0, midSrcW, b, x + b, y, midDstW, b)
  ctx.drawImage(img, sw - b, 0, b, b, x + w - b, y, b, b)

  ctx.drawImage(img, 0, b, b, midSrcH, x, y + b, b, midDstH)
  ctx.drawImage(img, b, b, midSrcW, midSrcH, x + b, y + b, midDstW, midDstH)
  ctx.drawImage(img, sw - b, b, b, midSrcH, x + w - b, y + b, b, midDstH)

  ctx.drawImage(img, 0, sh - b, b, b, x, y + h - b, b, b)
  ctx.drawImage(img, b, sh - b, midSrcW, b, x + b, y + h - b, midDstW, b)
  ctx.drawImage(img, sw - b, sh - b, b, b, x + w - b, y + h - b, b, b)
}

const BUSY_PHASES = new Set([
  'FIRE',
  'FLIGHT',
  'IMPACT',
  'RETALIATE',
  'HOLD',
  'ADVANCE',
  'HERO_DYING',
  'SPECIAL_CHARGE',
  'BEAM_CHARGE',
  'BEAM_EXTEND',
  'BEAM_SUSTAIN',
  'BEAM_FADE',
])

export function isWavePhaseBusy(phase) {
  return BUSY_PHASES.has(phase)
}

import { useEffect, useRef } from 'react'
import { computeIntegerScale, roundPos, STAGE_HEIGHT, STAGE_WIDTH } from '../engine/scaling'
import { createWarpStars, getWarpPalette } from './warpConfig'

function drawDitheredRing(ctx, cx, cy, radius, color, step = 2) {
  ctx.fillStyle = color
  const r2 = radius * radius
  const inner2 = Math.max(0, (radius - 6) * (radius - 6))
  for (let dy = -radius; dy <= radius; dy += step) {
    for (let dx = -radius; dx <= radius; dx += step) {
      const d2 = dx * dx + dy * dy
      if (d2 <= r2 && d2 >= inner2 && ((dx + dy) & 2) === 0) {
        ctx.fillRect(cx + dx, cy + dy, 1, 1)
      }
    }
  }
}

export default function WarpOverlay({ active, timing, world = 'w1', variant = 'default', onComplete }) {
  const canvasRef = useRef(null)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    if (!active || !timing) return undefined

    let completed = false
    const finish = () => {
      if (completed) return
      completed = true
      onCompleteRef.current?.()
    }

    // Hard failsafe so the overlay can never stay mounted longer than 2s + small margin
    const failsafeId = setTimeout(finish, Math.min(2200, timing.totalMs + 200))

    if (timing.reducedMotion) {
      const t = setTimeout(finish, timing.totalMs)
      return () => {
        clearTimeout(t)
        clearTimeout(failsafeId)
      }
    }

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) {
      const t = setTimeout(finish, timing.totalMs)
      return () => {
        clearTimeout(t)
        clearTimeout(failsafeId)
      }
    }

    const palette = getWarpPalette(world)
    const stars = createWarpStars(48)
    const cx = STAGE_WIDTH / 2
    const cy = STAGE_HEIGHT / 2
    let rafId = null
    const startTs = performance.now()

    const renderFrame = (now) => {
      const elapsed = now - startTs
      const progress = Math.min(1, elapsed / timing.totalMs)
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = palette[0]
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)

      // 2 slow dithered nebula layers
      const nebShift = Math.round(elapsed * 0.015)
      ctx.fillStyle = palette[1]
      for (let y = 16; y < STAGE_HEIGHT; y += 16) {
        for (let x = (y + nebShift) % 16; x < STAGE_WIDTH; x += 24) {
          ctx.fillRect(x, y, 2, 2)
        }
      }
      ctx.fillStyle = palette[2]
      for (let y = 24; y < STAGE_HEIGHT; y += 28) {
        for (let x = (y * 2 - nebShift + 480) % 28; x < STAGE_WIDTH; x += 36) {
          ctx.fillRect(x, y, 1, 1)
        }
      }

      // Optional tiny pixel moon
      ctx.fillStyle = palette[2]
      ctx.fillRect(42, 34, 6, 6)
      ctx.fillStyle = palette[0]
      ctx.fillRect(45, 35, 3, 4)

      // 3 steady dithered center glow rings (no pulse)
      drawDitheredRing(ctx, cx, cy, 18, palette[4], 2)
      drawDitheredRing(ctx, cx, cy, 30, palette[3], 2)
      drawDitheredRing(ctx, cx, cy, 42, palette[2], 3)

      // Hexagon-portal variant for boss entry
      if (variant === 'boss') {
        ctx.strokeStyle = palette[4]
        ctx.lineWidth = 2
        ctx.beginPath()
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2
          const px = roundPos(cx + Math.cos(a) * 34)
          const py = roundPos(cy + Math.sin(a) * 34)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.stroke()
      }

      // Accelerating star streaks from center
      const accel = 1 + progress * 3.5
      for (const s of stars) {
        const d0 = s.dist + elapsed * 0.08 * accel * (s.speed / 40)
        const d1 = d0 + 4 + Math.round(progress * 18)
        const x0 = roundPos(cx + Math.cos(s.angle) * d0)
        const y0 = roundPos(cy + Math.sin(s.angle) * d0)
        const x1 = roundPos(cx + Math.cos(s.angle) * d1)
        const y1 = roundPos(cy + Math.sin(s.angle) * d1)
        ctx.strokeStyle = palette[s.colorIndex % palette.length]
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }

      if (elapsed < timing.totalMs) {
        rafId = requestAnimationFrame(renderFrame)
      } else {
        finish()
      }
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      clearTimeout(failsafeId)
    }
  }, [active, timing, world, variant])

  if (!active || !timing) return null

  const scaleLayout =
    typeof window !== 'undefined'
      ? computeIntegerScale(window.innerWidth, window.innerHeight)
      : { width: STAGE_WIDTH, height: STAGE_HEIGHT }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-auto bg-black/90 flex items-center justify-center"
    >
      {timing.reducedMotion ? (
        <div
          className="w-full h-full bg-black transition-opacity duration-200"
          style={{ opacity: 0.85 }}
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={STAGE_WIDTH}
          height={STAGE_HEIGHT}
          style={{
            width: `${scaleLayout.width}px`,
            height: `${scaleLayout.height}px`,
            imageRendering: 'pixelated',
          }}
        />
      )}
    </div>
  )
}

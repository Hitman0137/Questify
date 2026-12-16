import { useEffect, useRef } from 'react'
import {
  BOSS_CAMERA_END_MS,
  BOSS_CAMERA_MAX_SCALE,
  BOSS_CRACKS_END_MS,
  BOSS_CRACKS_MAX_ALPHA,
  BOSS_CRACKS_START_MS,
  BOSS_HONEYCOMB_FADE_IN_END_MS,
  BOSS_HONEYCOMB_MAX_ALPHA,
  BOSS_HONEYCOMB_MAX_FILL_ALPHA,
  BOSS_HONEYCOMB_START_MS,
  BOSS_NEBULA_COLORS,
  BOSS_OPEN_START_MS,
  BOSS_PORTAL_COLORS,
  BOSS_PORTAL_START_MS,
  BOSS_STARFIELD_FADE_END_MS,
  BOSS_STARFIELD_FADE_START_MS,
  BOSS_STREAK_MAX_TINT,
  BOSS_STREAK_TINT_COLOR,
  computeArrivalFlashOpacity,
  computeBossCellShatter,
  computeBossColorMix,
  computeBossCoreDimMultiplier,
  computeBossCrackGrowth,
  computeBossHoleAlpha,
  computeBossPortalRadius,
  computeBossRimFade,
  computeStreakLengthFactor,
  computeWarpSpeed,
  createBossHoneycombLayout,
  createWarpStars,
  DEFAULT_STREAK_COUNT,
  generateBossCracks,
  getBossInterpolatedPalette,
  getRegularHexagonVertices,
  getWarpPalette,
  lerpLinearRgb,
  LOW_END_FRAME_MS,
  MAX_DPR,
  MAX_STREAK_COUNT,
  WARP_CORE_RADIUS_FACTOR,
  WARP_FAILSAFE_MARGIN_MS,
  WARP_LOADING_CAP_MS,
} from './warpConfig'

function easeOutCubic(t) {
  const inv = 1 - t
  return 1 - inv * inv * inv
}

function traceHexagonPath(ctx, cx, cy, radius) {
  const verts = getRegularHexagonVertices(cx, cy, radius)
  ctx.beginPath()
  for (let i = 0; i < verts.length; i++) {
    if (i === 0) ctx.moveTo(verts[i].x, verts[i].y)
    else ctx.lineTo(verts[i].x, verts[i].y)
  }
  ctx.closePath()
}

function drawPolylineFraction(ctx, points, fraction) {
  if (!points || points.length < 2 || fraction <= 0) return
  const totalSegs = points.length - 1
  const exactSeg = Math.min(totalSegs, Math.max(0, fraction * totalSegs))
  const fullSegs = Math.floor(exactSeg)
  const rem = exactSeg - fullSegs

  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i <= fullSegs; i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  if (rem > 0 && fullSegs < totalSegs) {
    const a = points[fullSegs]
    const b = points[fullSegs + 1]
    ctx.lineTo(a.x + (b.x - a.x) * rem, a.y + (b.y - a.y) * rem)
  }
  ctx.stroke()
}

function drawBossHexRim(ctx, cx, cy, radius, alpha, glowEnabled) {
  if (radius <= 0.5 || alpha <= 0.01) return
  traceHexagonPath(ctx, cx, cy, radius)
  ctx.lineJoin = 'round'
  if (glowEnabled) {
    ctx.strokeStyle = BOSS_PORTAL_COLORS.rimAmber
    ctx.lineWidth = 6.5
    ctx.globalAlpha = alpha * 0.24
    ctx.stroke()

    ctx.strokeStyle = BOSS_PORTAL_COLORS.rimGlow
    ctx.lineWidth = 4
    ctx.globalAlpha = alpha * 0.45
    ctx.stroke()
  }
  ctx.strokeStyle = BOSS_PORTAL_COLORS.rimCore
  ctx.lineWidth = 1.8
  ctx.globalAlpha = alpha * 0.92
  ctx.stroke()
}

function renderWarpStarfield({
  ctx,
  cssW,
  cssH,
  cx,
  cy,
  maxDiag,
  focal,
  elapsed,
  dtSec,
  warpProgress,
  speedValue,
  streakLenFactor,
  overlayAlpha,
  starfieldFade,
  stars,
  activeStreakCount,
  palette,
  streakTintHex = null,
  streakTintMix = 0,
  coreAlphaMultiplier = 1,
  amberNebulaMix = 0,
}) {
  if (starfieldFade <= 0.01) return

  const drift = (elapsed / 1000) * 16
  ctx.globalAlpha = overlayAlpha * starfieldFade

  const neb1 = ctx.createRadialGradient(
    cx - cssW * 0.16 + drift,
    cy - cssH * 0.1,
    10,
    cx - cssW * 0.16 + drift,
    cy - cssH * 0.1,
    maxDiag * 0.65
  )
  neb1.addColorStop(0, `${palette.nebula[0]}55`)
  neb1.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = neb1
  ctx.fillRect(0, 0, cssW, cssH)

  const neb2 = ctx.createRadialGradient(
    cx + cssW * 0.18 - drift * 0.7,
    cy + cssH * 0.14,
    10,
    cx + cssW * 0.18 - drift * 0.7,
    cy + cssH * 0.14,
    maxDiag * 0.6
  )
  neb2.addColorStop(0, `${palette.nebula[1]}44`)
  if (amberNebulaMix > 0 && palette.nebula[2]) {
    const amberAlpha = Math.round(amberNebulaMix * 48).toString(16).padStart(2, '0')
    neb2.addColorStop(0.55, `${palette.nebula[2]}${amberAlpha}`)
  }
  neb2.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = neb2
  ctx.fillRect(0, 0, cssW, cssH)

  const densityRatio = 0.4 + 0.6 * warpProgress
  const visibleCount = Math.max(1, Math.floor(activeStreakCount * densityRatio))
  const maxStreakPx = maxDiag * Math.max(0.02, streakLenFactor)

  ctx.lineCap = 'round'
  for (let i = 0; i < visibleCount; i++) {
    const s = stars[i]
    const zPrev = s.z
    s.z -= s.speed * (0.35 + speedValue * 0.95) * dtSec

    const px = cx + (Math.cos(s.angle) * s.radialOffset * focal) / Math.max(0.03, s.z)
    const py = cy + (Math.sin(s.angle) * s.radialOffset * focal) / Math.max(0.03, s.z)

    if (s.z <= 0.03 || px < -40 || px > cssW + 40 || py < -40 || py > cssH + 40) {
      s.z = 1.0
      s.prevX = null
      s.prevY = null
      continue
    }

    const ox = s.prevX !== null ? s.prevX : cx + (Math.cos(s.angle) * s.radialOffset * focal) / zPrev
    const oy = s.prevY !== null ? s.prevY : cy + (Math.sin(s.angle) * s.radialOffset * focal) / zPrev

    let dx = px - ox
    let dy = py - oy
    const segLen = Math.hypot(dx, dy)
    if (segLen > maxStreakPx && segLen > 0) {
      const k = maxStreakPx / segLen
      dx *= k
      dy *= k
    }
    const x0 = px - dx
    const y0 = py - dy

    const closeness = Math.min(1, Math.max(0, 1 - s.z))
    let strokeColor = palette.streaks.strongBlue
    if (s.isYellow && closeness > 0.35) {
      strokeColor = palette.streaks.lightYellow
    } else if (closeness > 0.72) {
      strokeColor = palette.streaks.white
    } else if (closeness > 0.38) {
      strokeColor = palette.streaks.iceBlue
    }

    if (streakTintHex && streakTintMix > 0) {
      strokeColor = lerpLinearRgb(strokeColor, streakTintHex, streakTintMix)
    }

    ctx.strokeStyle = strokeColor
    ctx.globalAlpha = overlayAlpha * starfieldFade * (0.28 + 0.72 * closeness)
    ctx.lineWidth = 1 + closeness * 2
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(px, py)
    ctx.stroke()

    s.prevX = px
    s.prevY = py
  }

  if (coreAlphaMultiplier > 0.01) {
    ctx.globalAlpha = overlayAlpha * starfieldFade * coreAlphaMultiplier
    const coreRadius = (24 + warpProgress * maxDiag * 0.22) * WARP_CORE_RADIUS_FACTOR
    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreRadius)
    core.addColorStop(0, `${palette.streaks.white}DD`)
    core.addColorStop(0.45, `${palette.streaks.iceBlue}66`)
    core.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = core
    ctx.fillRect(0, 0, cssW, cssH)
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

    const failsafeMs = Math.min(
      WARP_LOADING_CAP_MS + WARP_FAILSAFE_MARGIN_MS,
      timing.totalMs + WARP_FAILSAFE_MARGIN_MS
    )
    const failsafeId = setTimeout(finish, failsafeMs)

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
    let cssW = window.innerWidth || 1280
    let cssH = window.innerHeight || 720
    let needsFullClear = true

    const syncSize = () => {
      cssW = window.innerWidth || 1280
      cssH = window.innerHeight || 720
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.floor(cssW * dpr))
      canvas.height = Math.max(1, Math.floor(cssH * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      needsFullClear = true
    }

    syncSize()
    window.addEventListener('resize', syncSize)
    window.addEventListener('orientationchange', syncSize)

    const stars = createWarpStars(Math.min(MAX_STREAK_COUNT, DEFAULT_STREAK_COUNT))
    let activeStreakCount = stars.length
    let trailEnabled = true
    let glowEnabled = true

    let bossLayout = variant === 'boss' ? createBossHoneycombLayout(cssW, cssH, false) : null
    let bossCracks =
      variant === 'boss'
        ? generateBossCracks({
            seed: 4242,
            cx: cssW / 2,
            cy: cssH / 2,
            portalRadius: Math.min(cssW, cssH) * 0.07,
            viewportWidth: cssW,
            viewportHeight: cssH,
          })
        : []

    const computeCellCrackTouch = (layout, cracks) => {
      if (!layout || !cracks.length) return
      const touchR = layout.cellRadius * 1.15
      for (const cell of layout.cells) {
        let minD = Infinity
        for (const cr of cracks) {
          for (const pt of cr.mainPoints) {
            const d = Math.hypot(pt.x - cell.x, pt.y - cell.y)
            if (d < minD) minD = d
          }
          for (const pt of cr.branchPoints) {
            const d = Math.hypot(pt.x - cell.x, pt.y - cell.y)
            if (d < minD) minD = d
          }
        }
        cell.crackTouch = minD <= touchR ? Math.max(0, 1 - minD / touchR) : 0
      }
    }
    if (variant === 'boss') {
      computeCellCrackTouch(bossLayout, bossCracks)
    }

    let lastLayoutW = cssW
    let lastLayoutH = cssH
    let frameCount = 0
    let frameTimeSum = 0
    let prevTs = null
    let rafId = null
    const startTs = performance.now()

    const renderBossFrame = (elapsed, dtSec) => {
      const { totalMs, inMs, outMs } = timing
      const outStart = Math.max(inMs, totalMs - outMs)
      const overlayIn = elapsed < inMs ? Math.min(1, elapsed / Math.max(1, inMs)) : 1

      const cx = cssW / 2
      const cy = cssH / 2
      const minDim = Math.min(cssW, cssH)
      const maxDiag = Math.hypot(cx, cy)
      const focal = minDim * 0.42

      if (cssW !== lastLayoutW || cssH !== lastLayoutH) {
        bossLayout = createBossHoneycombLayout(cssW, cssH, !glowEnabled)
        bossCracks = generateBossCracks({
          seed: 4242,
          cx,
          cy,
          portalRadius: minDim * 0.07,
          viewportWidth: cssW,
          viewportHeight: cssH,
        })
        computeCellCrackTouch(bossLayout, bossCracks)
        lastLayoutW = cssW
        lastLayoutH = cssH
      }

      const mix = computeBossColorMix(elapsed)
      const bossPal = getBossInterpolatedPalette(mix, world)

      // Starfield fades out 1000-1300ms; motion-blur trails MUST be disabled from 1000ms
      const starfieldFade =
        elapsed <= BOSS_STARFIELD_FADE_START_MS
          ? 1
          : Math.max(
              0,
              1 - (elapsed - BOSS_STARFIELD_FADE_START_MS) / (BOSS_STARFIELD_FADE_END_MS - BOSS_STARFIELD_FADE_START_MS)
            )
      const allowTrail = trailEnabled && elapsed < BOSS_STARFIELD_FADE_START_MS

      if (needsFullClear || !allowTrail) {
        ctx.clearRect(0, 0, cssW, cssH)
        ctx.fillStyle = bossPal.bg
        ctx.globalAlpha = overlayIn
        ctx.fillRect(0, 0, cssW, cssH)
        needsFullClear = false
      } else {
        ctx.globalAlpha = 0.22
        ctx.fillStyle = bossPal.bg
        ctx.fillRect(0, 0, cssW, cssH)
      }

      const warpProgress = Math.min(1, elapsed / Math.max(1, outStart))
      const speedValue = computeWarpSpeed(warpProgress)
      const streakLenFactor = computeStreakLengthFactor(speedValue)

      const camScale =
        1 + (BOSS_CAMERA_MAX_SCALE - 1) * Math.min(1, elapsed / Math.max(1, BOSS_CAMERA_END_MS))

      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(camScale, camScale)
      ctx.translate(-cx, -cy)

      // Phase 1 (0-1000ms+, fading 1000-1300ms): shared normal warp starfield + colour shift
      renderWarpStarfield({
        ctx,
        cssW,
        cssH,
        cx,
        cy,
        maxDiag,
        focal,
        elapsed,
        dtSec,
        warpProgress,
        speedValue,
        streakLenFactor,
        overlayAlpha: overlayIn,
        starfieldFade,
        stars,
        activeStreakCount,
        palette: bossPal,
        streakTintHex: BOSS_STREAK_TINT_COLOR,
        streakTintMix: mix * BOSS_STREAK_MAX_TINT,
        coreAlphaMultiplier: computeBossCoreDimMultiplier(elapsed),
        amberNebulaMix: mix,
      })

      // Phase 2 (700-1700ms) & Phase 5 (1250-1700ms): Honeycomb barrier & shatter
      if (elapsed >= BOSS_HONEYCOMB_START_MS && bossLayout && bossLayout.cells.length > 0) {
        const hcFadeIn = Math.min(
          1,
          (elapsed - BOSS_HONEYCOMB_START_MS) / (BOSS_HONEYCOMB_FADE_IN_END_MS - BOSS_HONEYCOMB_START_MS)
        )
        const wavePos = hcFadeIn * maxDiag * 1.1
        const crackGrowth = computeBossCrackGrowth(elapsed)
        const crackTouchActive =
          elapsed >= BOSS_CRACKS_START_MS && elapsed <= BOSS_CRACKS_END_MS ? crackGrowth : 0
        const cellStrokeColor = lerpLinearRgb(BOSS_PORTAL_COLORS.rimCore, BOSS_STREAK_TINT_COLOR, mix * 0.65)
        const cellFillColor = lerpLinearRgb(BOSS_PORTAL_COLORS.rimCore, BOSS_NEBULA_COLORS.toxicBright, mix * 0.7)

        for (let i = 0; i < bossLayout.cells.length; i++) {
          const cell = bossLayout.cells[i]
          const shatter = computeBossCellShatter(cell, maxDiag, elapsed)
          if (shatter.alpha <= 0.01) continue

          const waveDist = Math.abs(cell.dist - wavePos)
          const rippleBoost = hcFadeIn < 1 ? Math.max(0, 1 - waveDist / (bossLayout.cellRadius * 2.2)) * 0.45 : 0
          const crackBoost = cell.crackTouch * crackTouchActive * 0.65
          const baseAlpha = overlayIn * hcFadeIn * shatter.alpha

          const ox = cell.x + shatter.offsetX * bossLayout.cellRadius * 0.25
          const oy = cell.y + shatter.offsetY * bossLayout.cellRadius * 0.25

          ctx.save()
          ctx.translate(ox, oy)
          ctx.rotate(shatter.rotation)
          ctx.scale(shatter.scale, shatter.scale)
          traceHexagonPath(ctx, 0, 0, bossLayout.cellRadius * 0.96)

          ctx.fillStyle = cellFillColor
          ctx.globalAlpha = Math.min(BOSS_HONEYCOMB_MAX_FILL_ALPHA, baseAlpha * BOSS_HONEYCOMB_MAX_FILL_ALPHA)
          ctx.fill()

          ctx.strokeStyle = cellStrokeColor
          ctx.lineWidth = 1
          ctx.globalAlpha = Math.min(
            BOSS_HONEYCOMB_MAX_ALPHA,
            baseAlpha * BOSS_HONEYCOMB_MAX_ALPHA * (0.65 + rippleBoost + crackBoost)
          )
          ctx.stroke()
          ctx.restore()
        }
      }

      const portalR = computeBossPortalRadius(elapsed, minDim, maxDiag)

      // Phase 3 (800-1300ms): Black hexagon portal
      if (elapsed >= BOSS_PORTAL_START_MS && elapsed < BOSS_OPEN_START_MS && portalR > 0.5) {
        ctx.globalAlpha = overlayIn
        traceHexagonPath(ctx, cx, cy, portalR)
        const fillGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, portalR)
        fillGrad.addColorStop(0, BOSS_PORTAL_COLORS.fillCenter)
        fillGrad.addColorStop(1, BOSS_PORTAL_COLORS.fill)
        ctx.fillStyle = fillGrad
        ctx.fill()
        drawBossHexRim(ctx, cx, cy, portalR, overlayIn, glowEnabled)
      }

      // Phase 4 (1000-1350ms): 6 jagged cracks growing outward, fading 1000-1350ms
      if (elapsed >= BOSS_CRACKS_START_MS && elapsed <= BOSS_CRACKS_END_MS) {
        const growth = computeBossCrackGrowth(elapsed)
        const crackFade =
          elapsed <= BOSS_STARFIELD_FADE_START_MS + 200
            ? 1
            : Math.max(0, 1 - (elapsed - (BOSS_STARFIELD_FADE_START_MS + 200)) / (BOSS_CRACKS_END_MS - (BOSS_STARFIELD_FADE_START_MS + 200)))
        const crackAlpha = overlayIn * crackFade * BOSS_CRACKS_MAX_ALPHA
        if (crackAlpha > 0.01 && growth > 0) {
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          for (let i = 0; i < bossCracks.length; i++) {
            const cr = bossCracks[i]
            if (glowEnabled) {
              ctx.strokeStyle = BOSS_PORTAL_COLORS.rimGlow
              ctx.lineWidth = 4
              ctx.globalAlpha = crackAlpha * 0.28
              drawPolylineFraction(ctx, cr.mainPoints, growth)
              if (growth > 0.45) {
                ctx.lineWidth = 2.8
                drawPolylineFraction(ctx, cr.branchPoints, (growth - 0.45) / 0.55)
              }
            }
            ctx.strokeStyle = BOSS_PORTAL_COLORS.rimCore
            ctx.lineWidth = 1.6
            ctx.globalAlpha = crackAlpha
            drawPolylineFraction(ctx, cr.mainPoints, growth)
            if (growth > 0.45) {
              ctx.lineWidth = 1.1
              drawPolylineFraction(ctx, cr.branchPoints, (growth - 0.45) / 0.55)
            }
          }
        }
      }

      ctx.restore()

      // Phase 6 (1300-1700ms): Hexagon opens (destination-out hole + rim glow stroke)
      if (elapsed >= BOSS_OPEN_START_MS) {
        const holeAlpha = computeBossHoleAlpha(elapsed, timing.reducedMotion)
        if (holeAlpha > 0.005) {
          ctx.save()
          ctx.globalCompositeOperation = 'destination-out'
          ctx.globalAlpha = holeAlpha
          traceHexagonPath(ctx, cx, cy, portalR)
          ctx.fillStyle = '#000000'
          ctx.fill()
          ctx.restore()
        }

        const rimFade = computeBossRimFade(elapsed)
        if (rimFade > 0.01) {
          ctx.save()
          ctx.globalCompositeOperation = 'source-over'
          drawBossHexRim(ctx, cx, cy, portalR, overlayIn * rimFade, glowEnabled)
          ctx.restore()
        }
      }

      if (elapsed < totalMs) {
        rafId = requestAnimationFrame(renderFrame)
      } else {
        finish()
      }
    }

    const renderFrame = (now) => {
      const dtSec = prevTs !== null ? Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000)) : 1 / 60
      if (prevTs !== null && frameCount < 20) {
        frameTimeSum += now - prevTs
        frameCount += 1
        if (frameCount === 20 && frameTimeSum / 20 > LOW_END_FRAME_MS) {
          activeStreakCount = Math.max(1, Math.floor(stars.length / 2))
          trailEnabled = false
          glowEnabled = false
          if (variant === 'boss') {
            bossLayout = createBossHoneycombLayout(cssW, cssH, true)
            computeCellCrackTouch(bossLayout, bossCracks)
          }
        }
      }
      prevTs = now

      const elapsed = now - startTs
      if (variant === 'boss') {
        renderBossFrame(elapsed, dtSec)
        return
      }
      const { totalMs, inMs, outMs } = timing
      const outStart = Math.max(inMs, totalMs - outMs)

      let overlayAlpha = 1
      if (elapsed < inMs) {
        overlayAlpha = Math.min(1, elapsed / Math.max(1, inMs))
      } else if (elapsed > outStart) {
        const outProgress = Math.min(1, (elapsed - outStart) / Math.max(1, outMs))
        overlayAlpha = Math.max(0, 1 - easeOutCubic(outProgress))
      }

      // Fade starfield and centre glow out smoothly between 1000 and 1250 ms
      const starfieldFade =
        elapsed <= 1000 ? 1 : Math.max(0, 1 - (elapsed - 1000) / 250)

      const warpProgress = Math.min(1, elapsed / Math.max(1, outStart))
      const speedValue = computeWarpSpeed(warpProgress)
      const streakLenFactor = computeStreakLengthFactor(speedValue)

      const cx = cssW / 2
      const cy = cssH / 2
      const maxDiag = Math.hypot(cx, cy)
      const focal = Math.min(cssW, cssH) * 0.42

      // Motion-blur trail (0.22 alpha of background) or full clear on start/resize/low-end
      if (needsFullClear || !trailEnabled || starfieldFade <= 0.02) {
        ctx.clearRect(0, 0, cssW, cssH)
        if (starfieldFade > 0.02) {
          ctx.fillStyle = palette.bg
          ctx.globalAlpha = overlayAlpha * starfieldFade
          ctx.fillRect(0, 0, cssW, cssH)
        }
        needsFullClear = false
      } else {
        ctx.globalAlpha = 0.22
        ctx.fillStyle = palette.bg
        ctx.fillRect(0, 0, cssW, cssH)
      }

      ctx.save()

      renderWarpStarfield({
        ctx,
        cssW,
        cssH,
        cx,
        cy,
        maxDiag,
        focal,
        elapsed,
        dtSec,
        warpProgress,
        speedValue,
        streakLenFactor,
        overlayAlpha,
        starfieldFade,
        stars,
        activeStreakCount,
        palette,
      })

      // Single smooth arrival flash (0 before 950ms, <=0.92 at 1100ms, 0 at 1400ms)
      const flashAlpha = computeArrivalFlashOpacity(elapsed, timing.reducedMotion)
      if (flashAlpha > 0) {
        const flashGrad = ctx.createRadialGradient(cx, cy, maxDiag * 0.2, cx, cy, maxDiag)
        flashGrad.addColorStop(0, '#FFFFFF')
        flashGrad.addColorStop(1, '#FFFCEB')
        ctx.globalAlpha = flashAlpha
        ctx.fillStyle = flashGrad
        ctx.fillRect(0, 0, cssW, cssH)
      }

      ctx.restore()

      if (elapsed < totalMs) {
        rafId = requestAnimationFrame(renderFrame)
      } else {
        finish()
      }
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      clearTimeout(failsafeId)
      window.removeEventListener('resize', syncSize)
      window.removeEventListener('orientationchange', syncSize)
    }
  }, [active, timing, world, variant])

  if (!active || !timing) return null

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-auto"
      style={{ width: '100vw', height: '100dvh', minHeight: '100vh' }}
    >
      {timing.reducedMotion ? (
        <div
          className="w-full h-full bg-[#070B16] transition-opacity duration-200"
          style={{ opacity: 0.9 }}
        />
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { computeIntegerScale, STAGE_HEIGHT, STAGE_WIDTH } from './scaling'

const FIXED_DT = 1 / 60
const MAX_FRAME_DT = 0.1

/**
 * React-friendly 480x270 pixel canvas with integer scaling,
 * fixed-timestep rAF loop, visibility pause, and clean unmount.
 */
export default function GameCanvas({
  onUpdate,
  onRender,
  className = '',
  ariaLabel = 'Game canvas',
  fillWidth = false,
  fillContainer = false,
}) {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const onUpdateRef = useRef(onUpdate)
  const onRenderRef = useRef(onRender)
  const [layout, setLayout] = useState(() => computeIntegerScale(STAGE_WIDTH, STAGE_HEIGHT))

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    onRenderRef.current = onRender
  }, [onRender])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const measure = () => {
      const rect = container.getBoundingClientRect()
      setLayout(computeIntegerScale(rect.width, rect.height))
    }
    measure()

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure)
      ro.observe(container)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.imageSmoothingEnabled = false

    let rafId = null
    let lastTs = null
    let acc = 0
    let stopped = false

    const tick = (ts) => {
      if (stopped) return
      if (typeof document !== 'undefined' && document.hidden) {
        lastTs = null
        rafId = null
        return
      }
      if (lastTs === null) {
        lastTs = ts
      }
      const dt = Math.min(MAX_FRAME_DT, Math.max(0, (ts - lastTs) / 1000))
      lastTs = ts
      acc += dt

      while (acc >= FIXED_DT) {
        onUpdateRef.current?.(FIXED_DT)
        acc -= FIXED_DT
      }

      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)
      onRenderRef.current?.(ctx)

      rafId = requestAnimationFrame(tick)
    }

    const handleVisibility = () => {
      if (typeof document === 'undefined') return
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId)
          rafId = null
        }
        lastTs = null
      } else if (rafId === null && !stopped) {
        lastTs = null
        rafId = requestAnimationFrame(tick)
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      stopped = true
      if (rafId !== null) cancelAnimationFrame(rafId)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility)
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-black flex items-center justify-center overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        aria-label={ariaLabel}
        style={
          fillContainer
            ? {
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: '50% 78%',
                imageRendering: 'pixelated',
                display: 'block',
              }
            : fillWidth
              ? {
                  width: '100%',
                  height: 'auto',
                  aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}`,
                  imageRendering: 'pixelated',
                  display: 'block',
                }
              : {
                  width: `${layout.width}px`,
                  height: `${layout.height}px`,
                  imageRendering: 'pixelated',
                }
        }
      />
    </div>
  )
}

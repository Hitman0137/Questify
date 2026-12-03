import { useEffect, useRef } from 'react'
import { FLOATING_OBJECTS } from './floatingObjects.config'

const VARIANT_GLOW = {
  cyan: 'drop-shadow(0 0 10px rgba(34, 211, 238, 0.55))',
  gold: 'drop-shadow(0 0 10px rgba(255, 185, 95, 0.55))',
  magenta: 'drop-shadow(0 0 10px rgba(244, 114, 182, 0.55))',
  emerald: 'drop-shadow(0 0 10px rgba(78, 222, 163, 0.55))',
  crimson: 'drop-shadow(0 0 10px rgba(239, 68, 68, 0.55))',
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

function createBounceState(obj, vw, vh) {
  const maxX = Math.max(0, vw - obj.size)
  const maxY = Math.max(0, vh - obj.size)
  const speed = randomBetween(obj.minSpeed, obj.maxSpeed)
  // Avoid near-cardinal angles so objects roam diagonally across the screen
  const angle = randomBetween(0.35, Math.PI * 2 - 0.35)
  const spinDir = Math.random() < 0.5 ? -1 : 1

  return {
    mode: 'bounce',
    x: randomBetween(0, maxX),
    y: randomBetween(0, maxY),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle: randomBetween(0, 360),
    spinSpeed: obj.spin * spinDir,
    arcY: 0,
    waitTimer: 0,
    lastEdge: -1,
    active: true,
  }
}

function createThrownState(obj, vw, vh, previousEdge = -1, initialDelay = 0) {
  const margin = obj.size + 24
  let edge = Math.floor(Math.random() * 4)
  if (edge === previousEdge) {
    edge = (edge + 1 + Math.floor(Math.random() * 3)) % 4
  }

  const speed = randomBetween(obj.minSpeed, obj.maxSpeed)
  const spinDir = Math.random() < 0.5 ? -1 : 1

  let x
  let y
  let targetX
  let targetY

  if (edge === 0) {
    // Left edge -> thrown rightwards
    x = -margin
    y = randomBetween(vh * 0.1, vh * 0.9)
    targetX = vw + margin
    targetY = randomBetween(vh * 0.1, vh * 0.9)
  } else if (edge === 1) {
    // Right edge -> thrown leftwards
    x = vw + margin
    y = randomBetween(vh * 0.1, vh * 0.9)
    targetX = -margin
    targetY = randomBetween(vh * 0.1, vh * 0.9)
  } else if (edge === 2) {
    // Top edge -> thrown downwards
    x = randomBetween(vw * 0.1, vw * 0.9)
    y = -margin
    targetX = randomBetween(vw * 0.1, vw * 0.9)
    targetY = vh + margin
  } else {
    // Bottom edge -> thrown upwards
    x = randomBetween(vw * 0.1, vw * 0.9)
    y = vh + margin
    targetX = randomBetween(vw * 0.1, vw * 0.9)
    targetY = -margin
  }

  const dx = targetX - x
  const dy = targetY - y
  const dist = Math.hypot(dx, dy) || 1
  const vx = (dx / dist) * speed
  const vy = (dy / dist) * speed

  return {
    mode: 'thrown',
    x,
    y,
    vx,
    vy,
    angle: randomBetween(0, 360),
    spinSpeed: obj.spin * spinDir,
    // Gentle arc curve during flight
    arcY: randomBetween(10, 26),
    waitTimer: initialDelay,
    lastEdge: edge,
    active: initialDelay <= 0,
  }
}

function SpriteGraphic({ type, size }) {
  switch (type) {
    case 'alien':
      return (
        <svg width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges">
          <path fill="#22D3EE" d="M3 1h4v1h1v1h1v6H8V8H7v1H5V8H4v1H2V8H1V3h1V2h1V1z" />
          <rect x="2" y="3" width="2" height="2" fill="#FFFFFF" />
          <rect x="6" y="3" width="2" height="2" fill="#FFFFFF" />
          <rect x="3" y="4" width="1" height="1" fill="#000000" />
          <rect x="7" y="4" width="1" height="1" fill="#000000" />
        </svg>
      )
    case 'coin':
      return (
        <svg width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges">
          <path fill="#FACC15" d="M3 1h4v1h1v6H7v1H3V8H2V2h1V1z" />
          <rect x="4" y="3" width="2" height="4" fill="#FEF08A" />
        </svg>
      )
    case 'gem':
      return (
        <svg width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges">
          <path fill="#2563EB" d="M3 1h5v1h2v2h1v3h-1v2H8v1H3V9H1V7H0V4h1V2h2V1z" />
          <rect x="2" y="3" width="2" height="2" fill="#22D3EE" />
          <rect x="6" y="6" width="2" height="2" fill="#60A5FA" />
        </svg>
      )
    case 'star':
      return (
        <svg width={size} height={size} viewBox="0 0 7 7" shapeRendering="crispEdges">
          <rect x="3" y="0" width="1" height="7" fill="#F472B6" />
          <rect x="0" y="3" width="7" height="1" fill="#F472B6" />
          <rect x="2" y="2" width="3" height="3" fill="#FBCFE8" />
        </svg>
      )
    case 'slime':
      return (
        <svg width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges">
          <path fill="#4EDEA3" d="M3 3h4v1h1v1h1v3H1V5h1V4h1V3z" />
          <rect x="3" y="5" width="1" height="1" fill="#000000" />
          <rect x="6" y="5" width="1" height="1" fill="#000000" />
        </svg>
      )
    case 'rocket':
      return (
        <svg width={size} height={size} viewBox="0 0 11 12" shapeRendering="crispEdges">
          <rect x="5" y="0" width="1" height="2" fill="#E2E8F0" />
          <rect x="4" y="2" width="3" height="2" fill="#F8FAFC" />
          <rect x="3" y="4" width="5" height="4" fill="#CBD5E1" />
          <rect x="5" y="4" width="1" height="2" fill="#22D3EE" />
          <rect x="1" y="6" width="2" height="2" fill="#2563EB" />
          <rect x="8" y="6" width="2" height="2" fill="#2563EB" />
          <rect x="4" y="9" width="1" height="2" fill="#F97316" />
          <rect x="6" y="9" width="1" height="2" fill="#F97316" />
          <rect x="5" y="9" width="1" height="3" fill="#FACC15" />
        </svg>
      )
    case 'bug':
      return (
        <svg width={size} height={size} viewBox="0 0 9 10" shapeRendering="crispEdges">
          <rect x="2" y="1" width="5" height="1" fill="#EF4444" />
          <rect x="1" y="2" width="7" height="3" fill="#DC2626" />
          <rect x="3" y="3" width="3" height="1" fill="#FACC15" />
          <rect x="2" y="5" width="1" height="4" fill="#F87171" />
          <rect x="4" y="5" width="1" height="4" fill="#FACC15" />
          <rect x="6" y="5" width="1" height="4" fill="#F87171" />
        </svg>
      )
    case 'gamepad':
      return (
        <svg width={size} height={size} viewBox="0 0 12 8" shapeRendering="crispEdges">
          <path fill="#F472B6" d="M2 1h8v1h1v4h-1v1H9V6H3v1H2V6H1V2h1V1z" />
          <rect x="3" y="3" width="2" height="1" fill="#FFFFFF" />
          <rect x="8" y="3" width="1" height="1" fill="#22D3EE" />
        </svg>
      )
    case 'brackets':
    default:
      return (
        <span
          className="font-code font-bold text-neon-cyan select-none"
          style={{ fontSize: `${Math.round(size * 0.72)}px`, lineHeight: 1 }}
        >
          {'</>'}
        </span>
      )
  }
}

export default function FloatingObjects() {
  const elRefs = useRef([])
  const statesRef = useRef([])

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let vw = window.innerWidth
    let vh = window.innerHeight
    let rafId = null
    let lastTime = performance.now()
    let isReduced = motionQuery.matches

    const applyTransform = (index, state, opacity) => {
      const el = elRefs.current[index]
      if (!el) return
      el.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) rotate(${state.angle.toFixed(1)}deg)`
      el.style.opacity = state.active ? String(opacity) : '0'
    }

    const placeStaticForReducedMotion = () => {
      const cols = 3
      FLOATING_OBJECTS.forEach((obj, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        const x = ((col + 0.5) / cols) * Math.max(0, vw - obj.size)
        const y = ((row + 0.5) / Math.ceil(FLOATING_OBJECTS.length / cols)) * Math.max(0, vh - obj.size)
        const staticState = { x, y, angle: 0, active: true }
        statesRef.current[i] = staticState
        applyTransform(i, staticState, obj.opacity)
      })
    }

    const initStates = () => {
      statesRef.current = FLOATING_OBJECTS.map((obj, i) => {
        if (obj.mode === 'thrown') {
          return createThrownState(obj, vw, vh, -1, i * 0.45)
        }
        return createBounceState(obj, vw, vh)
      })
      statesRef.current.forEach((state, i) => {
        applyTransform(i, state, FLOATING_OBJECTS[i].opacity)
      })
    }

    const step = (now) => {
      if (isReduced || document.hidden) {
        rafId = null
        return
      }

      const rawDt = (now - lastTime) / 1000
      lastTime = now
      // Clamp delta time so background tabs or frame hitches never cause jumps
      const dt = Math.min(Math.max(rawDt, 0), 0.05)

      FLOATING_OBJECTS.forEach((obj, i) => {
        const s = statesRef.current[i]
        if (!s) return

        if (s.mode === 'bounce') {
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.angle = (s.angle + s.spinSpeed * dt) % 360

          const maxX = Math.max(0, vw - obj.size)
          const maxY = Math.max(0, vh - obj.size)

          if (s.x <= 0) {
            s.x = 0
            s.vx = Math.abs(s.vx)
          } else if (s.x >= maxX) {
            s.x = maxX
            s.vx = -Math.abs(s.vx)
          }

          if (s.y <= 0) {
            s.y = 0
            s.vy = Math.abs(s.vy)
          } else if (s.y >= maxY) {
            s.y = maxY
            s.vy = -Math.abs(s.vy)
          }
        } else {
          // Thrown mode: wait between throws, then cross screen with slight curved arc
          if (!s.active) {
            s.waitTimer -= dt
            if (s.waitTimer <= 0) {
              const next = createThrownState(obj, vw, vh, s.lastEdge, 0)
              statesRef.current[i] = next
              applyTransform(i, next, obj.opacity)
              return
            }
          } else {
            s.vy += s.arcY * dt
            s.x += s.vx * dt
            s.y += s.vy * dt
            s.angle = (s.angle + s.spinSpeed * dt) % 360

            const exitMargin = obj.size + 48
            if (
              s.x < -exitMargin ||
              s.x > vw + exitMargin ||
              s.y < -exitMargin ||
              s.y > vh + exitMargin
            ) {
              s.active = false
              s.waitTimer = randomBetween(0.8, 2.4)
            }
          }
        }

        applyTransform(i, s, obj.opacity)
      })

      rafId = window.requestAnimationFrame(step)
    }

    const startLoop = () => {
      if (isReduced || document.hidden || rafId !== null) return
      lastTime = performance.now()
      rafId = window.requestAnimationFrame(step)
    }

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const handleResize = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      if (isReduced) {
        placeStaticForReducedMotion()
        return
      }
      FLOATING_OBJECTS.forEach((obj, i) => {
        const s = statesRef.current[i]
        if (!s || s.mode !== 'bounce') return
        s.x = Math.min(Math.max(0, s.x), Math.max(0, vw - obj.size))
        s.y = Math.min(Math.max(0, s.y), Math.max(0, vh - obj.size))
        applyTransform(i, s, obj.opacity)
      })
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop()
      } else {
        startLoop()
      }
    }

    const handleMotionChange = (e) => {
      isReduced = e.matches
      stopLoop()
      if (isReduced) {
        placeStaticForReducedMotion()
      } else {
        initStates()
        startLoop()
      }
    }

    if (isReduced) {
      placeStaticForReducedMotion()
    } else {
      initStates()
      startLoop()
    }

    window.addEventListener('resize', handleResize)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    motionQuery.addEventListener('change', handleMotionChange)

    return () => {
      stopLoop()
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      motionQuery.removeEventListener('change', handleMotionChange)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-10"
    >
      {FLOATING_OBJECTS.map((obj, index) => (
        <div
          key={obj.id}
          ref={(el) => {
            elRefs.current[index] = el
          }}
          data-object-id={obj.id}
          data-action={obj.action ?? ''}
          className={`absolute top-0 left-0 will-change-transform ${
            obj.hideOnMobile ? 'hidden md:block' : ''
          }`}
          style={{
            opacity: obj.opacity,
            pointerEvents: obj.interactive ? 'auto' : 'none',
            filter: VARIANT_GLOW[obj.variant] ?? VARIANT_GLOW.cyan,
          }}
        >
          <SpriteGraphic type={obj.type} size={obj.size} />
        </div>
      ))}
    </div>
  )
}

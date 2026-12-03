import { FLOATING_OBJECTS } from './floatingObjects.config'

const VARIANT_GLOW = {
  cyan: 'drop-shadow(0 0 10px rgba(34, 211, 238, 0.55))',
  gold: 'drop-shadow(0 0 10px rgba(255, 185, 95, 0.55))',
  magenta: 'drop-shadow(0 0 10px rgba(244, 114, 182, 0.55))',
  emerald: 'drop-shadow(0 0 10px rgba(78, 222, 163, 0.55))',
  crimson: 'drop-shadow(0 0 10px rgba(239, 68, 68, 0.55))',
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
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-10"
    >
      {FLOATING_OBJECTS.map((obj) => (
        <div
          key={obj.id}
          data-object-id={obj.id}
          data-action={obj.action ?? ''}
          className={`floating-sprite floating-${obj.driftPattern} absolute ${
            obj.hideOnMobile ? 'hidden md:block' : ''
          }`}
          style={{
            ...obj.startPosition,
            animationDuration: obj.speed,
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

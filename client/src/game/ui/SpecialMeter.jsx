import { useEffect, useState, useSyncExternalStore } from 'react'
import { getSpecialMeterState } from './visualHelpers'

function readReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

function subscribeReducedMotion(onChange) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener?.('change', onChange)
  return () => mq.removeEventListener?.('change', onChange)
}

/**
 * Purely presentational SpecialMeter (no network, no storage, no game logic).
 */
export default function SpecialMeter({ value = 0, max = 5, className = '' }) {
  const [tick, setTick] = useState(0)
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false)

  const initial = getSpecialMeterState(value, max, 0, reducedMotion)

  useEffect(() => {
    if (!initial.isReady || reducedMotion) return undefined
    const id = setInterval(() => {
      setTick((t) => (t + 1) % 2)
    }, 500)
    return () => clearInterval(id)
  }, [initial.isReady, reducedMotion])

  const state = getSpecialMeterState(value, max, tick * 0.5, reducedMotion)
  const segCount = state.max

  return (
    <div
      className={`inline-flex items-center gap-2 px-2 py-1 border-2 bg-[#3A4048] ${
        state.isReady
          ? state.frameIndex === 6
            ? 'border-[#5FD3E8]'
            : 'border-[#F5A04A]'
          : 'border-[#1B1F1A]'
      } ${className}`}
      role="progressbar"
      aria-label="Special meter"
      aria-valuemin={0}
      aria-valuemax={state.max}
      aria-valuenow={state.clamped}
    >
      <span className="font-label text-[10px] tracking-wider text-[#EFE6C0]">SPECIAL</span>
      <div className="flex items-center gap-0.5">
        {Array.from({ length: segCount }, (_, i) => {
          const filled = i < state.clamped
          return (
            <span
              key={i}
              className="w-2.5 h-3 border border-[#1B1F1A] transition-colors duration-200"
              style={{
                backgroundColor: filled ? (state.isReady ? '#F5A04A' : '#E8742A') : '#2F3A25',
              }}
            />
          )
        })}
      </div>
      <span className="font-label text-[10px] text-[#EFE6C0]">
        {state.clamped}/{state.max}
      </span>
    </div>
  )
}

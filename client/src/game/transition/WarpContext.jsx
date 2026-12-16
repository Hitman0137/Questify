import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BOSS_WARP_DURATION_MS, computeWarpTiming, WARP_DEFAULT_DURATION_MS } from './warpConfig'
import { WarpContext } from './warpContextValue'
import WarpOverlay from './WarpOverlay'

export function WarpProvider({ children }) {
  const navigate = useNavigate()
  const [warpState, setWarpState] = useState({
    active: false,
    timing: null,
    world: 'w1',
    variant: 'default',
  })

  const startWarp = useCallback(
    (
      to,
      {
        replace = false,
        state,
        world = 'w1',
        variant = 'default',
        durationMs,
      } = {}
    ) => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const resolvedDuration =
        durationMs ?? (variant === 'boss' ? BOSS_WARP_DURATION_MS : WARP_DEFAULT_DURATION_MS)
      const timing = computeWarpTiming({ durationMs: resolvedDuration, reducedMotion })
      setWarpState({ active: true, timing, world, variant })
      navigate(to, { replace, state })
    },
    [navigate]
  )

  // Dev-only preview helper: shows the overlay without calling navigate()
  const previewWarp = useCallback(
    (world = 'w1', { reducedMotion = false, variant = 'default', durationMs } = {}) => {
      const systemReduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const resolvedDuration =
        durationMs ?? (variant === 'boss' ? BOSS_WARP_DURATION_MS : WARP_DEFAULT_DURATION_MS)
      const timing = computeWarpTiming({
        durationMs: resolvedDuration,
        reducedMotion: Boolean(reducedMotion || systemReduced),
      })
      setWarpState({ active: true, timing, world, variant })
    },
    []
  )

  const handleComplete = useCallback(() => {
    setWarpState((prev) => ({ ...prev, active: false }))
  }, [])

  return (
    <WarpContext.Provider value={{ startWarp, previewWarp, isWarping: warpState.active }}>
      {children}
      <WarpOverlay
        active={warpState.active}
        timing={warpState.timing}
        world={warpState.world}
        variant={warpState.variant}
        onComplete={handleComplete}
      />
    </WarpContext.Provider>
  )
}

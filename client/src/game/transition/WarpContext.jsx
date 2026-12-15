import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { computeWarpTiming } from './warpConfig'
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
    (to, { replace = false, state, world = 'w1', variant = 'default', durationMs = 900 } = {}) => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches

      const timing = computeWarpTiming({ durationMs, reducedMotion })
      setWarpState({ active: true, timing, world, variant })
      navigate(to, { replace, state })
    },
    [navigate]
  )

  const handleComplete = useCallback(() => {
    setWarpState((prev) => ({ ...prev, active: false }))
  }, [])

  return (
    <WarpContext.Provider value={{ startWarp, isWarping: warpState.active }}>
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

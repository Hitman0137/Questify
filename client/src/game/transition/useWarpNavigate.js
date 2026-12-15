import { useCallback, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { WarpContext } from './warpContextValue'

/**
 * Purely visual warp navigation hook. Route guards and permissions always run normally.
 */
export function useWarpNavigate() {
  const navigate = useNavigate()
  const warpCtx = useContext(WarpContext)

  return useCallback(
    (to, options = {}) => {
      if (warpCtx?.startWarp) {
        warpCtx.startWarp(to, options)
        return
      }
      navigate(to, { replace: options.replace, state: options.state })
    },
    [navigate, warpCtx]
  )
}

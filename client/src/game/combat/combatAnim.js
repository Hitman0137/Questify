import { createAnimPlayer } from '../assets/manifestLoader.js'

/**
 * Combat animation player supporting looping and explicit one-shot modes:
 * - holdLastFrame: true (for die): plays once, sets finished=true, holds last frame with no restart.
 * - holdLastFrame: false (for hurt): plays once, sets finished=true, then returns to returnTo ('idle').
 */
export function createCombatAnimPlayer(sprite, initialAnim = 'idle', options = {}) {
  const base = createAnimPlayer(sprite, initialAnim, options)
  let mode = 'loop' // 'loop' | 'oneshot_hold' | 'oneshot_return'
  let returnToAnim = 'idle'
  let oneShotDone = false

  const getAnimCount = () => {
    const anim = sprite?.animations?.[base.animName]
    return Number.isInteger(anim?.count) && anim.count > 0 ? anim.count : 1
  }

  return {
    get animName() {
      return base.animName
    },
    get frameIndex() {
      return base.frameIndex
    },
    get localFrame() {
      return base.localFrame
    },
    get animCount() {
      return getAnimCount()
    },
    get finished() {
      return mode === 'loop' ? base.finished : oneShotDone
    },
    hasAnimation(name) {
      return Boolean(sprite?.animations?.[name])
    },
    playLoop(name) {
      mode = 'loop'
      oneShotDone = false
      base.setAnimation(name, true)
    },
    playOneShot(name, { holdLastFrame = true, returnTo = 'idle' } = {}) {
      const targetMode = holdLastFrame ? 'oneshot_hold' : 'oneshot_return'
      // Never restart an active or finished one-shot of the same animation
      if (base.animName === name && mode === targetMode) return
      mode = targetMode
      returnToAnim = returnTo
      oneShotDone = false
      base.setAnimation(name, false)
    },
    reset() {
      oneShotDone = false
      base.reset()
    },
    step(dtSec) {
      const idx = base.step(dtSec)
      if (mode !== 'loop' && base.finished) {
        oneShotDone = true
        if (mode === 'oneshot_return') {
          mode = 'loop'
          oneShotDone = false
          base.setAnimation(returnToAnim, true)
        }
      }
      return idx
    },
  }
}

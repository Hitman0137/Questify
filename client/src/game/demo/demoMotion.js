/**
 * DEMO ONLY: Code-driven movement helper for World 1 enemies/boss in the dev demo scene.
 * Not game logic and must not be reused for gameplay rules.
 */

const SLIME_HOP_Y = [0, -3, -5, -3, 0, 0]
const SLIME_HOP_DX = [-4, -4, -4, -4, -4, 0]

export function stepDemoEnemyMotion(kind, state, { reducedMotion = false, stageWidth = 480, spriteWidth = 64 } = {}) {
  const step = state.step || 0
  let x = Number.isFinite(state.x) ? state.x : 400
  let yOff = 0
  let forceIdle0 = false
  let shakeTimer = state.shakeTimer || 0

  if (kind === 'nan_slime') {
    const phase = step % 6
    x += SLIME_HOP_DX[phase]
    yOff = SLIME_HOP_Y[phase]
    forceIdle0 = phase === 5
  } else if (kind === 'typo_bug') {
    // 2x slime average speed (~6.67 px/step) + 0/-1 px y jitter every second frame
    x -= 6.67
    yOff = step % 2 === 1 ? -1 : 0
  } else if (kind === 'syntax_golem') {
    // 0.5x slime average speed (~1.67 px/step) + every 6th logical frame 1px drop & 1px shake for 2 frames
    const phase = step % 6
    x -= 1.67
    yOff = phase === 5 ? 1 : 0
    if (phase === 5 && !reducedMotion) {
      shakeTimer = 2
    }
  }

  if (x < -spriteWidth) {
    x = stageWidth
  }

  const stageShakeY = !reducedMotion && shakeTimer > 0 ? 1 : 0
  const nextShakeTimer = shakeTimer > 0 ? shakeTimer - 1 : 0

  return {
    x: Math.round(x),
    rawX: x,
    yOff: Math.round(yOff),
    step: step + 1,
    forceIdle0,
    shakeTimer: nextShakeTimer,
    stageShakeY,
  }
}

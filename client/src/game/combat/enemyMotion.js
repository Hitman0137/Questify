import { roundPos } from '../engine/scaling.js'
import { ENEMY_APPROACH_SPEED } from './combatConfig.js'

const SLIME_HOP_OFFSETS = [0, -3, -5, -3, 0]

export function createEnemyMotionState(worldX = 0) {
  return {
    worldX: roundPos(worldX),
    rawX: worldX,
    yOff: 0,
    logicalStep: 0,
    accSec: 0,
    forceIdle0: false,
    shakeFrames: 0,
    stageShakeY: 0,
  }
}

/**
 * Code-driven enemy movement (whole pixels, facing LEFT).
 * - nan_slime: hop cycle (0, -3, -5, -3, 0) + 1-frame landing pause on idle frame 0
 * - typo_bug: fast scuttle (2x slime speed), 0/-1 px y jitter every 2nd logical frame
 * - syntax_golem: slow stomp (0.5x slime speed), 1 px drop + 1 px stage shake for 2 frames every 6th frame
 */
export function stepCombatEnemyMotion(
  kind,
  state,
  { dtSec = 1 / 60, baseSpeed = ENEMY_APPROACH_SPEED, reducedMotion = false } = {}
) {
  const s = { ...state }
  const dt = Math.max(0, dtSec)

  const speedMult = kind === 'typo_bug' ? 2.0 : kind === 'syntax_golem' ? 0.5 : 1.0
  s.rawX -= baseSpeed * speedMult * dt
  s.worldX = roundPos(s.rawX)

  s.accSec += dt
  while (s.accSec >= 0.1) {
    s.accSec -= 0.1
    s.logicalStep += 1

    if (kind === 'nan_slime') {
      const cycle = s.logicalStep % (SLIME_HOP_OFFSETS.length + 1)
      if (cycle === SLIME_HOP_OFFSETS.length) {
        s.yOff = 0
        s.forceIdle0 = true
      } else {
        s.yOff = SLIME_HOP_OFFSETS[cycle]
        s.forceIdle0 = false
      }
      s.stageShakeY = 0
    } else if (kind === 'typo_bug') {
      s.forceIdle0 = false
      s.yOff = s.logicalStep % 2 === 1 ? -1 : 0
      s.stageShakeY = 0
    } else if (kind === 'syntax_golem') {
      s.forceIdle0 = false
      if (s.logicalStep % 6 === 0) {
        s.shakeFrames = 2
      }
      if (s.shakeFrames > 0) {
        s.shakeFrames -= 1
        s.yOff = 1
        s.stageShakeY = reducedMotion ? 0 : 1
      } else {
        s.yOff = 0
        s.stageShakeY = 0
      }
    }
  }

  return s
}

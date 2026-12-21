import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyBossError,
  applyBossSessionResponse,
  canSubmitBossAnswer,
  createInitialBossState,
  shouldUseBossMode,
} from './bossSessionUtils.js'

describe('bossSessionUtils (pure)', () => {
  it('initializes boss state without network calls', () => {
    const state = createInitialBossState()
    assert.equal(state.phase, 1)
    assert.equal(state.bossHp, 3)
    assert.equal(state.maxBossHp, 3)
    assert.equal(state.lives, 3)
    assert.equal(state.status, 'active')
    assert.equal(shouldUseBossMode({ isBoss: true }), true)
    assert.equal(shouldUseBossMode({ isBoss: false }), false)
    assert.equal(canSubmitBossAnswer(state, null), false)
    assert.equal(canSubmitBossAnswer(state, 1), true)
  })

  it('transitions phases 1 -> 2 -> 3 and drops bossHp per phase', () => {
    let state = createInitialBossState()
    state = applyBossSessionResponse(state, {
      lives: 3,
      attempts: 1,
      status: 'active',
      phase: 2,
      bossHp: 2,
      maxBossHp: 3,
      correct: true,
      question: { id: 'q2', concept: 'strings', prompt: 'P2', choices: ['a', 'b'] },
    })
    assert.equal(state.phase, 2)
    assert.equal(state.bossHp, 2)
    assert.equal(state.feedback, 'Direct hit! Boss phase cleared.')

    state = applyBossSessionResponse(state, {
      lives: 2,
      attempts: 2,
      status: 'active',
      phase: 2,
      bossHp: 2,
      correct: false,
    })
    assert.equal(state.lives, 2)
    assert.equal(state.feedback, 'Wrong answer! You lost 1 heart.')

    state = applyBossSessionResponse(state, {
      lives: 2,
      attempts: 3,
      status: 'active',
      phase: 3,
      bossHp: 1,
      question: { type: 'combo', prompt: 'Combo' },
    })
    assert.equal(state.phase, 3)
    assert.equal(state.bossHp, 1)
    assert.equal(canSubmitBossAnswer(state, 0), false)

    state = applyBossSessionResponse(state, {
      lives: 2,
      attempts: 4,
      status: 'cleared',
      phase: 3,
      bossHp: 0,
      reward: { xpAwarded: 72, stars: 2, level: 2, leveledUp: true, trophiesUnlocked: ['first_clear'], cappedByDailyLimit: false },
    })
    assert.equal(state.status, 'cleared')
    assert.equal(state.bossHp, 0)
    assert.equal(state.reward.xpAwarded, 72)

    const errState = applyBossError(state, 'Network issue')
    assert.equal(errState.serverNote, 'Network issue')
  })
})

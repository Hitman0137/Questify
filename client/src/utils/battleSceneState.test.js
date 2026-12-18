import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createBattleSceneState,
  DEFAULT_ENEMY_HP,
  ENEMY_ATTACK_DURATION,
  ENEMY_HIT_DAMAGE,
  ENEMY_HIT_DURATION,
  HERO_ATTACK_DURATION,
  HERO_HURT_DURATION,
  reduce,
} from '../game/battle/battleSceneState.js'

describe('battleSceneState.reduce', () => {
  it('handles passing attack: hero_attack -> enemy_hit + enemyHp drop -> idle', () => {
    let state = createBattleSceneState()
    state = reduce(state, { type: 'ATTACK_RESULT', allPassed: true, passedCount: 2, total: 2 })
    assert.equal(state.phase, 'hero_attack')
    assert.equal(state.enemyHp, DEFAULT_ENEMY_HP)

    state = reduce(state, { type: 'TICK', dt: HERO_ATTACK_DURATION + 0.01 })
    assert.equal(state.phase, 'enemy_hit')
    assert.equal(state.enemyHp, DEFAULT_ENEMY_HP - ENEMY_HIT_DAMAGE)

    state = reduce(state, { type: 'TICK', dt: ENEMY_HIT_DURATION + 0.01 })
    assert.equal(state.phase, 'idle')
  })

  it('handles failing attack: hero_attack -> enemy_attack -> hero_hurt -> idle', () => {
    let state = createBattleSceneState()
    state = reduce(state, { type: 'ATTACK_RESULT', allPassed: false, passedCount: 0, total: 2 })
    assert.equal(state.phase, 'hero_attack')

    state = reduce(state, { type: 'TICK', dt: HERO_ATTACK_DURATION + 0.01 })
    assert.equal(state.phase, 'enemy_attack')
    assert.equal(state.enemyHp, DEFAULT_ENEMY_HP)

    state = reduce(state, { type: 'TICK', dt: ENEMY_ATTACK_DURATION + 0.01 })
    assert.equal(state.phase, 'hero_hurt')

    state = reduce(state, { type: 'TICK', dt: HERO_HURT_DURATION + 0.01 })
    assert.equal(state.phase, 'idle')
  })

  it('handles defeat and reset', () => {
    let state = createBattleSceneState({ lives: 1, maxLives: 3 })
    state = reduce(state, { type: 'ATTACK_RESULT', allPassed: true, passedCount: 1, total: 1 })
    state = reduce(state, { type: 'TICK', dt: HERO_ATTACK_DURATION + 0.01 })
    assert.ok(state.enemyHp < DEFAULT_ENEMY_HP)

    state = reduce(state, { type: 'DEFEATED' })
    assert.equal(state.defeated, true)
    assert.equal(state.phase, 'defeated')
    assert.equal(state.heroHp, 0)

    state = reduce(state, { type: 'RESET', lives: 3, maxLives: 3 })
    assert.equal(state.defeated, false)
    assert.equal(state.phase, 'idle')
    assert.equal(state.heroHp, 3)
    assert.equal(state.enemyHp, DEFAULT_ENEMY_HP)
  })

  it('ignores unknown or malformed events', () => {
    const initial = createBattleSceneState()
    assert.equal(reduce(initial, { type: 'UNKNOWN_EVENT' }), initial)
    assert.equal(reduce(initial, null), initial)
    assert.equal(reduce(initial, {}), initial)
  })

  it('never drops enemyHp below 0', () => {
    let state = createBattleSceneState()
    for (let i = 0; i < 10; i += 1) {
      state = reduce(state, { type: 'ATTACK_RESULT', allPassed: true, passedCount: 1, total: 1 })
      state = reduce(state, { type: 'TICK', dt: HERO_ATTACK_DURATION + 0.01 })
      state = reduce(state, { type: 'TICK', dt: ENEMY_HIT_DURATION + 0.01 })
    }
    assert.equal(state.enemyHp, 0)
  })
})

describe('battle scene source safety', () => {
  it('contains no eval or Function constructor in new battle files', () => {
    const files = ['../game/battle/battleSceneState.js', '../game/battle/BattleScene.jsx']
    for (const rel of files) {
      const src = readFileSync(new URL(rel, import.meta.url), 'utf8')
      assert.equal(/\beval\s*\(/.test(src), false, `${rel} must not use eval(`)
      assert.equal(/\bnew\s+Function\b/.test(src), false, `${rel} must not use new Function`)
      assert.equal(/\bFunction\s*\(/.test(src), false, `${rel} must not use Function(`)
      assert.equal(/dangerouslySetInnerHTML/.test(src), false, `${rel} must not use dangerouslySetInnerHTML`)
      assert.equal(/<iframe\b/i.test(src), false, `${rel} must not use iframe`)
    }
  })
})

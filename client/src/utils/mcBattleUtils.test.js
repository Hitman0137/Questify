import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyMcBattleError,
  applyMcBattleResponse,
  canSubmitMcAnswer,
  createInitialMcState,
  isMcPlayMode,
} from './mcBattleUtils.js'
import { canSubmitBossAnswer, createInitialBossState } from './bossSessionUtils.js'
import { getWorldTheme, WORLD_THEMES } from '../game/battle/worldThemes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe('mcBattleUtils & worldThemes (pure)', () => {
  it('initializes MC state without network calls and detects MC mode', () => {
    const state = createInitialMcState()
    assert.equal(state.lives, 3)
    assert.equal(state.status, 'active')
    assert.equal(state.currentIndex, 0)
    assert.equal(isMcPlayMode({ battleMode: 'mc' }), true)
    assert.equal(isMcPlayMode({ battleMode: 'code' }), false)
    assert.equal(isMcPlayMode(null), false)
    assert.equal(canSubmitMcAnswer(state, 0), false)
  })

  it('handles MC state transitions: start, wrong answer, advance, and clear reward', () => {
    let state = createInitialMcState()
    state = applyMcBattleResponse(state, {
      lives: 3,
      attempts: 0,
      status: 'active',
      currentIndex: 0,
      totalQuestions: 2,
      question: { id: 'q1', prompt: 'P1', choices: ['a', 'b', 'c', 'd'] },
    })
    assert.equal(canSubmitMcAnswer(state, null), false)
    assert.equal(canSubmitMcAnswer(state, 2), true)

    state = applyMcBattleResponse(state, {
      correct: false,
      lives: 2,
      attempts: 1,
      status: 'active',
      currentIndex: 0,
      totalQuestions: 2,
      question: { id: 'q1', prompt: 'P1', choices: ['a', 'b', 'c', 'd'] },
    })
    assert.equal(state.lives, 2)
    assert.equal(state.feedback, 'Wrong answer! You lost 1 heart.')

    state = applyMcBattleResponse(state, {
      correct: true,
      lives: 2,
      attempts: 2,
      status: 'active',
      currentIndex: 1,
      totalQuestions: 2,
      question: { id: 'q2', prompt: 'P2', choices: ['a', 'b', 'c', 'd'] },
    })
    assert.equal(state.currentIndex, 1)
    assert.equal(state.feedback, 'Correct! Next question.')

    state = applyMcBattleResponse(state, {
      correct: true,
      lives: 2,
      attempts: 3,
      status: 'cleared',
      currentIndex: 2,
      totalQuestions: 2,
      question: null,
      reward: { xpAwarded: 28, stars: 2, level: 2, leveledUp: true, trophiesUnlocked: ['first_clear'], cappedByDailyLimit: false },
    })
    assert.equal(state.status, 'cleared')
    assert.equal(state.reward.xpAwarded, 28)

    const errState = applyMcBattleError(state, 'Offline')
    assert.equal(errState.serverNote, 'Offline')
  })

  it('supports phase 3 in canSubmitBossAnswer only for MC boss', () => {
    const bossPhase3 = { ...createInitialBossState(), phase: 3, status: 'active' }
    assert.equal(canSubmitBossAnswer(bossPhase3, 1, false), false)
    assert.equal(canSubmitBossAnswer(bossPhase3, 1, true), true)
  })

  it('resolves world themes with safe fallback', () => {
    assert.equal(getWorldTheme({ themeId: 'emerald-functions' }), WORLD_THEMES['emerald-functions'])
    assert.equal(getWorldTheme('crimson-browser'), WORLD_THEMES['crimson-browser'])
    assert.equal(getWorldTheme('unknown-theme'), WORLD_THEMES['neon-foundations'])
    assert.equal(getWorldTheme(null), WORLD_THEMES['neon-foundations'])
  })

  it('changed client files contain no eval, Function, or dangerouslySetInnerHTML', () => {
    const files = [
      path.resolve(__dirname, '../pages/PlayQuest.jsx'),
      path.resolve(__dirname, './mcBattleUtils.js'),
      path.resolve(__dirname, './bossSessionUtils.js'),
      path.resolve(__dirname, '../game/battle/BattleScene.jsx'),
      path.resolve(__dirname, '../game/battle/worldThemes.js'),
      path.resolve(__dirname, '../services/missionService.js'),
    ]
    for (const filePath of files) {
      const src = fs.readFileSync(filePath, 'utf-8')
      assert.equal(/\beval\s*\(/.test(src), false, `Found eval( in ${filePath}`)
      assert.equal(/\bnew\s+Function\b|\bFunction\s*\(/.test(src), false, `Found Function( in ${filePath}`)
      assert.equal(src.includes('dangerouslySetInnerHTML'), false, `Found dangerouslySetInnerHTML in ${filePath}`)
    }
  })
})

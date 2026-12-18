import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyBattleAttackFailure,
  applyBattleAttackResponse,
  applyBattleStartResponse,
  createInitialBattleState,
  shouldSyncBattleMode,
} from './battleSessionUtils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLAY_QUEST_PATH = path.resolve(__dirname, '../pages/PlayQuest.jsx')

describe('battleSessionUtils pure state helpers', () => {
  it('updates hearts and attempts from battle/start and battle/attack responses', () => {
    const s0 = createInitialBattleState()
    assert.equal(s0.lives, 3)
    assert.equal(s0.defeated, false)

    const s1 = applyBattleStartResponse(s0, { lives: 2, attempts: 1, status: 'active' })
    assert.equal(s1.lives, 2)
    assert.equal(s1.attempts, 1)
    assert.equal(s1.defeated, false)

    const s2 = applyBattleAttackResponse(s1, {
      lives: 0,
      attempts: 3,
      status: 'defeated',
      defeated: true,
      recapAvailable: true,
    })
    assert.equal(s2.lives, 0)
    assert.equal(s2.status, 'defeated')
    assert.equal(s2.defeated, true)
  })

  it('does not change hearts locally when attack sync fails', () => {
    const s1 = applyBattleStartResponse(createInitialBattleState(), {
      lives: 2,
      attempts: 1,
      status: 'active',
    })
    const sFailed = applyBattleAttackFailure(s1)
    assert.equal(sFailed.lives, 2)
    assert.ok(sFailed.serverNote.length > 0)
  })

  it('never syncs RUN mode with the server and syncs only ATTACK mode', () => {
    assert.equal(shouldSyncBattleMode('run'), false)
    assert.equal(shouldSyncBattleMode('attack'), true)
  })
})

describe('PlayQuest.jsx source safety check', () => {
  it('contains no eval or Function constructor', () => {
    const source = fs.readFileSync(PLAY_QUEST_PATH, 'utf-8')
    assert.equal(/\beval\s*\(/.test(source), false)
    assert.equal(/\bnew\s+Function\b/.test(source), false)
    assert.equal(/\bFunction\s*\(/.test(source), false)
  })
})

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyBattleAttackResponse,
  applyBattleStartResponse,
  createInitialBattleState,
  isBattleCleared,
  isBattleFinished,
  shouldSyncBattleMode,
} from './battleSessionUtils.js'
import { applyMcBattleResponse, canSubmitMcAnswer, createInitialMcState } from './mcBattleUtils.js'
import { applyBossSessionResponse, canSubmitBossAnswer, createInitialBossState } from './bossSessionUtils.js'
import { resolveNextQuestChoice } from './missionUtils.js'
import { createBattleSceneState, reduce } from '../game/battle/battleSceneState.js'
import { computeEnemyHpFromBattle, mapServerResponseToSceneEvents } from '../game/battle/serverBattleAdapter.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe('isBattleFinished & isBattleCleared (pure)', () => {
  it('returns false for an active battle with lives > 0', () => {
    const state = createInitialBattleState()
    assert.equal(isBattleFinished(state), false)
    assert.equal(isBattleCleared(state), false)
  })

  it('locks when status is cleared or alreadyFinal is true', () => {
    const cleared = applyBattleAttackResponse(createInitialBattleState(), {
      status: 'cleared',
      lives: 2,
      attempts: 1,
    })
    assert.equal(isBattleFinished(cleared), true)
    assert.equal(isBattleCleared(cleared), true)

    const alreadyFinal = applyMcBattleResponse(createInitialMcState(), {
      status: 'cleared',
      alreadyFinal: true,
      lives: 3,
    })
    assert.equal(isBattleFinished(alreadyFinal), true)
    assert.equal(isBattleCleared(alreadyFinal), true)
    assert.equal(canSubmitMcAnswer(alreadyFinal, 0), false)

    const finalFlagOnly = { ...createInitialBossState(), alreadyFinal: true }
    assert.equal(isBattleFinished(finalFlagOnly), true)
    assert.equal(isBattleCleared(finalFlagOnly), true)
    assert.equal(canSubmitBossAnswer(finalFlagOnly, 0, true), false)
  })

  it('locks when defeated or lives <= 0, without marking cleared', () => {
    const defeated = applyBossSessionResponse(createInitialBossState(), {
      status: 'defeated',
      defeated: true,
      lives: 0,
    })
    assert.equal(isBattleFinished(defeated), true)
    assert.equal(isBattleCleared(defeated), false)
    assert.equal(canSubmitBossAnswer(defeated, 1, false), false)

    const restarted = applyBattleStartResponse(defeated, {
      status: 'active',
      lives: 3,
      attempts: 2,
    })
    assert.equal(isBattleFinished(restarted), false)
    assert.equal(isBattleCleared(restarted), false)
  })
})

describe('resolveNextQuestChoice (pure)', () => {
  const worlds = [
    {
      _id: 'w1',
      order: 1,
      missions: [
        { _id: 'm1', order: 1, title: 'Q1', isBoss: false, isCompleted: true, unlocked: true },
        { _id: 'm2', order: 2, title: 'Q2', isBoss: false, isCompleted: false, unlocked: true },
        { _id: 'm3', order: 3, title: 'Boss 1', isBoss: true, isCompleted: false, unlocked: false },
      ],
    },
    {
      _id: 'w2',
      order: 2,
      missions: [
        { _id: 'm4', order: 1, title: 'Q4', isBoss: false, isCompleted: false, unlocked: false },
      ],
    },
  ]

  it('returns next unlocked mission in order with battle-entry target', () => {
    const res = resolveNextQuestChoice(worlds, 'm1')
    assert.equal(res.kind, 'next')
    assert.equal(res.reason, 'next_unlocked')
    assert.equal(res.mission._id, 'm2')
    assert.equal(res.worldOrder, 1)
    assert.equal(res.target, '/missions/m2/play')
  })

  it('returns world_map when next mission is still locked', () => {
    const res = resolveNextQuestChoice(worlds, 'm2')
    assert.equal(res.kind, 'world_map')
    assert.equal(res.reason, 'locked_next')
  })

  it('returns world_map when current mission is last in world', () => {
    const res = resolveNextQuestChoice(worlds, 'm3')
    assert.equal(res.kind, 'world_map')
    assert.equal(res.reason, 'last_in_world')
  })

  it('returns world_map when mission or worlds list has no next match', () => {
    assert.equal(resolveNextQuestChoice(worlds, 'missing').reason, 'no_next')
    assert.equal(resolveNextQuestChoice([], 'm1').reason, 'no_next')
    assert.equal(resolveNextQuestChoice(null, 'm1').reason, 'no_next')
  })
})

describe('battleSceneState cleared & reset (pure)', () => {
  it('sets enemyHp to 0 and phase to cleared, ignores attacks, and resets both bars', () => {
    let scene = createBattleSceneState({ lives: 3, maxLives: 3 })
    scene = reduce(scene, { type: 'SYNC_LIVES', lives: 2, maxLives: 3, defeated: false, cleared: true })
    assert.equal(scene.cleared, true)
    assert.equal(scene.phase, 'cleared')
    assert.equal(scene.enemyHp, 0)

    const afterAttack = reduce(scene, { type: 'ATTACK_RESULT', allPassed: false, passedCount: 0, total: 1 })
    assert.equal(afterAttack, scene)

    const reset = reduce(scene, { type: 'RESET', lives: 3, maxLives: 3 })
    assert.equal(reset.cleared, false)
    assert.equal(reset.defeated, false)
    assert.equal(reset.phase, 'idle')
    assert.equal(reset.heroHp, 3)
    assert.equal(reset.enemyHp, reset.enemyMaxHp)
  })
})

describe('code quest failed attack, defeat, and Run mode (pure)', () => {
  it('failed attack loses one heart, third failed attack defeats, and Try again restores 3 hearts', () => {
    let state = createInitialBattleState()
    assert.equal(state.lives, 3)

    state = applyBattleAttackResponse(state, { lives: 2, attempts: 1, status: 'active', defeated: false })
    assert.equal(state.lives, 2)
    assert.equal(isBattleFinished(state), false)

    state = applyBattleAttackResponse(state, { lives: 1, attempts: 2, status: 'active', defeated: false })
    assert.equal(state.lives, 1)
    assert.equal(isBattleFinished(state), false)

    state = applyBattleAttackResponse(state, { lives: 0, attempts: 3, status: 'defeated', defeated: true })
    assert.equal(state.lives, 0)
    assert.equal(state.defeated, true)
    assert.equal(isBattleFinished(state), true)
    assert.equal(isBattleCleared(state), false)

    const retried = applyBattleStartResponse(state, { lives: 3, attempts: 3, status: 'active' })
    assert.equal(retried.lives, 3)
    assert.equal(retried.defeated, false)
    assert.equal(isBattleFinished(retried), false)
  })

  it('Run mode never syncs battle lives while Attack mode does', () => {
    assert.equal(shouldSyncBattleMode('run'), false)
    assert.equal(shouldSyncBattleMode('attack'), true)
  })

  it('no heart loss in battleSceneState after cleared or defeated', () => {
    const defeatedScene = createBattleSceneState({ lives: 0, maxLives: 3, defeated: true })
    assert.equal(reduce(defeatedScene, { type: 'ATTACK_RESULT', allPassed: false, passedCount: 0, total: 4 }), defeatedScene)

    const clearedScene = createBattleSceneState({ lives: 2, maxLives: 3, cleared: true })
    assert.equal(reduce(clearedScene, { type: 'ATTACK_RESULT', allPassed: false, passedCount: 0, total: 4 }), clearedScene)
  })
})

describe('serverBattleAdapter (pure)', () => {
  it('computes enemy HP for MC, boss, and code quests, with 0 only when cleared', () => {
    // MC: (required - correct) / required
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'mc',
        isBoss: false,
        battleState: { status: 'active', currentIndex: 1, totalQuestions: 4 },
      }),
      { hp: 3, maxHp: 4, cleared: false }
    )
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'mc',
        isBoss: false,
        battleState: { status: 'cleared', currentIndex: 4, totalQuestions: 4 },
      }),
      { hp: 0, maxHp: 4, cleared: true }
    )

    // Boss: remaining phases
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'mc',
        isBoss: true,
        battleState: { status: 'active', bossHp: 2, maxBossHp: 3 },
      }),
      { hp: 2, maxHp: 3, cleared: false }
    )
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'code',
        isBoss: true,
        battleState: { status: 'cleared', bossHp: 0, maxBossHp: 3 },
      }),
      { hp: 0, maxHp: 3, cleared: true }
    )

    // Code quest: 100 until cleared
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'code',
        isBoss: false,
        battleState: { status: 'active', lives: 1 },
      }),
      { hp: 100, maxHp: 100, cleared: false }
    )
    assert.deepEqual(
      computeEnemyHpFromBattle({
        mode: 'code',
        isBoss: false,
        battleState: { status: 'cleared', lives: 2 },
      }),
      { hp: 0, maxHp: 100, cleared: true }
    )
  })

  it('maps correct, wrong, cleared, defeated, alreadyFinal, and reset responses to scene events', () => {
    const prevActive = { status: 'active', lives: 3, maxLives: 3, defeated: false, currentIndex: 0, totalQuestions: 2 }

    // Correct MC answer (not last)
    const nextCorrect = { ...prevActive, currentIndex: 1 }
    const resCorrect = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: prevActive,
      nextState: nextCorrect,
      response: { correct: true, status: 'active', lives: 3 },
    })
    assert.deepEqual(resCorrect.events, [
      { type: 'HERO_ATTACK', cleared: false, isBoss: false, special: false },
      { type: 'ENEMY_DIES' },
      { type: 'ADVANCE_ENEMY', nextEnemyIndex: 2, totalEnemies: 2 },
    ])
    assert.equal(resCorrect.enemyHp, 1)

    // Wrong answer
    const nextWrong = { ...prevActive, lives: 2 }
    const resWrong = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: prevActive,
      nextState: nextWrong,
      response: { correct: false, status: 'active', lives: 2 },
    })
    assert.deepEqual(resWrong.events, [
      { type: 'ENEMY_ATTACK', defeated: false, isBoss: false },
      { type: 'HEART_LOST', lives: 2, maxLives: 3 },
    ])
    assert.equal(resWrong.enemyHp, 2)

    // Cleared (LAST correct answer)
    const nextCleared = { ...prevActive, status: 'cleared', currentIndex: 2 }
    const resCleared = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: nextCorrect,
      nextState: nextCleared,
      response: { correct: true, status: 'cleared', lives: 3 },
    })
    assert.deepEqual(resCleared.events, [
      { type: 'HERO_ATTACK', cleared: true, isBoss: false, special: false },
      { type: 'ENEMY_DIES' },
      { type: 'CLEARED' },
    ])
    assert.equal(resCleared.enemyHp, 0)

    // Explicit LAST correct answer in a 3-question wave
    const prevLast = { status: 'active', lives: 3, maxLives: 3, defeated: false, currentIndex: 2, totalQuestions: 3 }
    const nextLast = { ...prevLast, status: 'cleared', currentIndex: 3 }
    const resLastCorrect = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: prevLast,
      nextState: nextLast,
      response: { correct: true, status: 'cleared', lives: 3 },
    })
    assert.deepEqual(
      resLastCorrect.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'CLEARED']
    )
    assert.equal(resLastCorrect.events[0].cleared, true)
    assert.equal(resLastCorrect.cleared, true)
    assert.equal(resLastCorrect.enemyHp, 0)

    // Defeated
    const nextDefeated = { ...prevActive, status: 'defeated', defeated: true, lives: 0 }
    const resDefeated = mapServerResponseToSceneEvents({
      mode: 'code',
      isBoss: false,
      prevState: { ...prevActive, lives: 1 },
      nextState: nextDefeated,
      response: { passedCount: 1, total: 4, status: 'defeated', defeated: true, lives: 0 },
    })
    assert.deepEqual(resDefeated.events, [
      { type: 'ENEMY_ATTACK', defeated: true, isBoss: false },
      { type: 'HEART_LOST', lives: 0, maxLives: 3 },
      { type: 'HERO_DOWN' },
    ])
    assert.equal(resDefeated.defeated, true)

    // alreadyFinal produces no attack/hit events
    const resAlreadyFinal = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: nextCleared,
      nextState: { ...nextCleared, alreadyFinal: true },
      response: { alreadyFinal: true, status: 'cleared', lives: 3 },
    })
    assert.deepEqual(resAlreadyFinal.events, [])
  })

  it('reusable scene module and real battle files contain no demo-only imports or leak strings', () => {
    const prodFiles = [
      path.resolve(__dirname, '../game/battle/CombatStageCanvas.jsx'),
      path.resolve(__dirname, '../game/battle/BattleScene.jsx'),
      path.resolve(__dirname, '../game/battle/serverBattleAdapter.js'),
      path.resolve(__dirname, '../game/battle/worldThemes.js'),
      path.resolve(__dirname, '../pages/PlayQuest.jsx'),
    ]
    const forbidden = [
      'combat-demo',
      'DEMO OUTCOME PROVIDER',
      'Debug: fill meter',
      'game-demo',
      'outcomeProvider',
      'CombatDemo',
      'GameDemo',
    ]
    for (const filePath of prodFiles) {
      const src = fs.readFileSync(filePath, 'utf-8')
      for (const token of forbidden) {
        assert.equal(src.includes(token), false, `Found forbidden token "${token}" in ${filePath}`)
      }
    }
  })
})

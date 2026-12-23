import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  areStageWorldConfigsEqual,
  computeEnemyHpFromBattle,
  computeWaveProgress,
  createBattleEventQueue,
  enqueueBattleEvent,
  getQuestionDisplayState,
  mapServerResponseToSceneEvents,
  shiftBattleEvent,
  shouldEmitSyncOnMount,
} from '../game/battle/serverBattleAdapter.js'
import { isBattleFinished } from './battleSessionUtils.js'
import { canSubmitMcAnswer, createInitialMcState } from './mcBattleUtils.js'
import { canSubmitBossAnswer, createInitialBossState } from './bossSessionUtils.js'
import { resolveNextQuestChoice } from './missionUtils.js'
import { getWorldEnemySpec } from '../game/battle/worldThemes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe('wave battle adapter & progress', () => {
  it('computes enemy count and reload position at 3 of 6 correct', () => {
    const wave = computeWaveProgress({
      mode: 'mc',
      isBoss: false,
      battleState: { status: 'active', currentIndex: 3, totalQuestions: 6 },
    })
    assert.equal(wave.totalEnemies, 6)
    assert.equal(wave.currentEnemyIndex, 4)
    assert.equal(wave.clearedCount, 3)
    assert.equal(wave.cleared, false)
  })

  it('emits HERO_ATTACK, ENEMY_DIES, ADVANCE_ENEMY on correct MC answer', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'active', lives: 3, currentIndex: 0, totalQuestions: 6 },
      nextState: { status: 'active', lives: 3, currentIndex: 1, totalQuestions: 6 },
      response: { correct: true, lives: 3, status: 'active', currentIndex: 1, totalQuestions: 6 },
    })
    assert.deepEqual(
      res.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'ADVANCE_ENEMY']
    )
    assert.equal(res.events[2].nextEnemyIndex, 2)
    assert.equal(res.events[2].totalEnemies, 6)
  })

  it('emits ENEMY_ATTACK, HEART_LOST on wrong MC answer and keeps same enemy', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'active', lives: 3, currentIndex: 2, totalQuestions: 6 },
      nextState: { status: 'active', lives: 2, currentIndex: 2, totalQuestions: 6 },
      response: { correct: false, lives: 2, status: 'active', currentIndex: 2, totalQuestions: 6 },
    })
    assert.deepEqual(
      res.events.map((e) => e.type),
      ['ENEMY_ATTACK', 'HEART_LOST']
    )
    assert.equal(res.waveIndex, 3)
    assert.equal(res.lives, 2)
  })

  it('emits HERO_ATTACK, ENEMY_DIES, CLEARED on last correct MC answer', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'active', lives: 2, currentIndex: 5, totalQuestions: 6 },
      nextState: { status: 'cleared', lives: 2, currentIndex: 6, totalQuestions: 6 },
      response: { correct: true, lives: 2, status: 'cleared', currentIndex: 6, totalQuestions: 6 },
    })
    assert.deepEqual(
      res.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'CLEARED']
    )
    assert.equal(res.cleared, true)
    assert.equal(res.enemyHp, 0)
  })

  it('emits HERO_ATTACK, BOSS_DAMAGE on non-lethal boss hit', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: true,
      prevState: { status: 'active', lives: 3, bossHp: 3, maxBossHp: 3 },
      nextState: { status: 'active', lives: 3, bossHp: 2, maxBossHp: 3 },
      response: { correct: true, lives: 3, status: 'active', bossHp: 2, maxBossHp: 3 },
    })
    assert.deepEqual(
      res.events.map((e) => e.type),
      ['HERO_ATTACK', 'BOSS_DAMAGE']
    )
    assert.equal(res.events[1].bossHp, 2)
  })

  it('emits HERO_DOWN on defeated and RESET on retry', () => {
    const defeatedRes = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'active', lives: 1, currentIndex: 1, totalQuestions: 6 },
      nextState: { status: 'defeated', defeated: true, lives: 0, currentIndex: 1, totalQuestions: 6 },
      response: { correct: false, defeated: true, lives: 0, status: 'defeated' },
    })
    assert.deepEqual(
      defeatedRes.events.map((e) => e.type),
      ['ENEMY_ATTACK', 'HEART_LOST', 'HERO_DOWN']
    )

    const resetRes = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'defeated', defeated: true, lives: 0, currentIndex: 1, totalQuestions: 6 },
      nextState: { status: 'active', defeated: false, lives: 3, currentIndex: 0, totalQuestions: 6 },
      response: { lives: 3, status: 'active', currentIndex: 0, totalQuestions: 6 },
    })
    assert.deepEqual(
      resetRes.events.map((e) => e.type),
      ['RESET']
    )
    assert.equal(resetRes.events[0].waveIndex, 1)
  })

  it('ignores hit/attack events when alreadyFinal is true', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'cleared', lives: 3, currentIndex: 6, totalQuestions: 6 },
      nextState: { status: 'cleared', alreadyFinal: true, lives: 3, currentIndex: 6, totalQuestions: 6 },
      response: { alreadyFinal: true, status: 'cleared', lives: 3, correct: false },
    })
    assert.deepEqual(res.events, [])
    assert.equal(computeEnemyHpFromBattle({ mode: 'mc', battleState: { status: 'cleared' } }).hp, 0)
  })

  it('locks submission when battle is finished', () => {
    const finishedMc = { ...createInitialMcState(), status: 'cleared', question: { prompt: 'Q' } }
    assert.equal(isBattleFinished(finishedMc), true)
    assert.equal(canSubmitMcAnswer(finishedMc, 0), false)

    const finishedBoss = { ...createInitialBossState(), status: 'defeated', defeated: true, lives: 0 }
    assert.equal(isBattleFinished(finishedBoss), true)
    assert.equal(canSubmitBossAnswer(finishedBoss, 0, true), false)
  })

  it('resolves next quest choice for unlocked, locked, and last mission', () => {
    const worlds = [
      {
        order: 1,
        missions: [
          { _id: 'm1', order: 1, unlocked: true, isCompleted: true },
          { _id: 'm2', order: 2, unlocked: true, isCompleted: false },
          { _id: 'm3', order: 3, unlocked: false, isCompleted: false },
        ],
      },
    ]
    assert.equal(resolveNextQuestChoice(worlds, 'm1').kind, 'next')
    assert.equal(resolveNextQuestChoice(worlds, 'm1').target, '/missions/m2/play')
    assert.equal(resolveNextQuestChoice(worlds, 'm2').kind, 'world_map')
    assert.equal(resolveNextQuestChoice(worlds, 'm3').kind, 'world_map')
  })

  it('rotates World 1 enemy specs and falls back safely for worlds 2-5', () => {
    assert.equal(getWorldEnemySpec({ worldNumber: 1 }, 1, false).spriteKey, 'enemy_w1_nan_slime')
    assert.equal(getWorldEnemySpec({ worldNumber: 1 }, 2, false).spriteKey, 'enemy_w1_typo_bug')
    assert.equal(getWorldEnemySpec({ worldNumber: 1 }, 1, true).spriteKey, 'boss_w1_syntax_golem')
    assert.equal(getWorldEnemySpec({ worldNumber: 3 }, 1, false).spriteKey, 'enemy_w1_nan_slime')
  })

  it('reusable scene module and real battle files contain no demo imports or leak strings', () => {
    const leakStrings = [
      'combat-demo',
      'DEMO OUTCOME PROVIDER',
      'Debug: fill meter',
      'game-demo',
      'AI_SERVICE',
      'exercise.solution',
    ]
    const demoRefs = ['outcomeProvider', 'CombatDemo', 'GameDemo']
    const files = [
      path.resolve(__dirname, '../game/battle/WaveBattleStage.jsx'),
      path.resolve(__dirname, '../game/battle/BattleScene.jsx'),
      path.resolve(__dirname, '../game/battle/serverBattleAdapter.js'),
      path.resolve(__dirname, '../game/battle/worldThemes.js'),
      path.resolve(__dirname, '../game/combat/encounterDirector.js'),
      path.resolve(__dirname, '../pages/PlayQuest.jsx'),
    ]
    for (const filePath of files) {
      const src = fs.readFileSync(filePath, 'utf-8')
      for (const word of leakStrings) {
        assert.equal(src.includes(word), false, `Found leak string "${word}" in ${filePath}`)
      }
      for (const ref of demoRefs) {
        assert.equal(src.includes(ref), false, `Found demo ref "${ref}" in ${filePath}`)
      }
    }
  })
})

describe('battle queue, mount-only SYNC, post-ADVANCE question, and stage stability (pure)', () => {
  it('emits SYNC only on first mount for a quest and not on subsequent progress updates', () => {
    assert.equal(shouldEmitSyncOnMount(null, 'm1'), true)
    assert.equal(shouldEmitSyncOnMount('m1', 'm1'), false)
    assert.equal(shouldEmitSyncOnMount('m1', 'm2'), true)
  })

  it('queues HERO_ATTACK, ENEMY_DIES, ADVANCE_ENEMY in order and exposes next question only after ADVANCE completes', () => {
    const res = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: { status: 'active', lives: 3, currentIndex: 0, totalQuestions: 4 },
      nextState: { status: 'active', lives: 3, currentIndex: 1, totalQuestions: 4 },
      response: { correct: true, lives: 3, status: 'active', currentIndex: 1, totalQuestions: 4 },
    })
    assert.deepEqual(
      res.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'ADVANCE_ENEMY']
    )

    let queue = createBattleEventQueue()
    queue = enqueueBattleEvent(queue, { id: 1, events: res.events })
    assert.equal(queue.items.length, 1)
    assert.deepEqual(
      queue.items[0].events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'ADVANCE_ENEMY']
    )

    const q1 = { id: 'q1', prompt: 'Question 1' }
    const q2 = { id: 'q2', prompt: 'Question 2' }
    assert.equal(
      getQuestionDisplayState({ currentQuestion: q1, pendingQuestion: q2, animatingAdvance: true }),
      q1
    )
    assert.equal(
      getQuestionDisplayState({ currentQuestion: q1, pendingQuestion: q2, animatingAdvance: false }),
      q2
    )

    const shifted = shiftBattleEvent(queue)
    assert.equal(shifted.next.id, 1)
    assert.equal(shifted.queue.items.length, 0)
  })

  it('treats repeated re-renders with equal worldConfig data as stable for stage setup', () => {
    assert.equal(
      areStageWorldConfigsEqual(
        { worldNumber: 1, themeId: 'neon-foundations', heroName: 'Sergeant Bit', bossName: 'Syntax Golem' },
        { worldNumber: 1, themeId: 'neon-foundations', heroName: 'Sergeant Bit', bossName: 'Syntax Golem' }
      ),
      true
    )
    assert.equal(
      areStageWorldConfigsEqual(
        { worldNumber: 1, themeId: 'neon-foundations' },
        { worldNumber: 2, themeId: 'emerald-functions' }
      ),
      false
    )
  })
})

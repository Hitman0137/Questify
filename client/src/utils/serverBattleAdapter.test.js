import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  computeEnemyHpFromBattle,
  computeWaveProgress,
  createServerOutcomeProvider,
  mapServerResponseToSceneEvents,
} from '../game/battle/serverBattleAdapter.js'
import {
  applyBattleAttackResponse,
  createInitialBattleState,
  isBattleCleared,
  isBattleFinished,
} from './battleSessionUtils.js'
import {
  applyMcBattleResponse,
  canSubmitMcAnswer,
  createInitialMcState,
} from './mcBattleUtils.js'
import {
  applyBossSessionResponse,
  canSubmitBossAnswer,
  createInitialBossState,
} from './bossSessionUtils.js'
import { resolveNextQuestChoice } from './missionUtils.js'
import { canSubmitTypedAnswers, shouldSubmitTypedOnKey } from './questPlayUtils.js'
import { getTheme, getWorldArtConfig, WORLD_ART_CONFIGS } from '../game/battle/worldThemes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const LEAK_STRINGS = [
  'combat-demo',
  'DEMO OUTCOME PROVIDER',
  'Debug: fill meter',
  'game-demo',
]

describe('serverBattleAdapter outcomes', () => {
  it('derives enemy count from server totalQuestions and handles reload at 3 of 6', () => {
    const startState = applyMcBattleResponse(createInitialMcState(), {
      lives: 3,
      status: 'active',
      currentIndex: 3,
      totalQuestions: 6,
      question: { id: 'q4', prompt: 'Q4', choices: ['a', 'b'] },
    })

    const wave = computeWaveProgress({ mode: 'mc', battleState: startState, isBoss: false })
    assert.deepEqual(wave, {
      currentEnemyIndex: 4,
      totalEnemies: 6,
      clearedCount: 3,
      cleared: false,
    })

    const hp = computeEnemyHpFromBattle({ mode: 'mc', battleState: startState, isBoss: false })
    assert.deepEqual(hp, { hp: 3, maxHp: 6, cleared: false })
  })

  it('maps correct, special, wrong, last correct (cleared), defeated, alreadyFinal, boss damage, and reset', () => {
    // 1. Correct MC answer advances to next enemy
    const mcPrev = applyMcBattleResponse(createInitialMcState(), {
      lives: 3,
      status: 'active',
      currentIndex: 0,
      totalQuestions: 5,
      question: { id: 'q1', prompt: 'Q1', choices: ['a', 'b'] },
    })
    const mcNext = applyMcBattleResponse(mcPrev, {
      correct: true,
      lives: 3,
      status: 'active',
      currentIndex: 1,
      totalQuestions: 5,
      question: { id: 'q2', prompt: 'Q2', choices: ['a', 'b'] },
    })
    const correctMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcPrev,
      nextState: mcNext,
      response: { correct: true, status: 'active' },
      special: true,
    })
    assert.equal(correctMapped.waveIndex, 2)
    assert.equal(correctMapped.totalWaves, 5)
    assert.deepEqual(
      correctMapped.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'ADVANCE_ENEMY']
    )
    assert.equal(correctMapped.events[0].special, true)

    // 2. Wrong answer triggers enemy attack and loses a heart
    const mcWrong = applyMcBattleResponse(mcNext, {
      correct: false,
      lives: 2,
      status: 'active',
      currentIndex: 1,
      totalQuestions: 5,
      question: { id: 'q2', prompt: 'Q2', choices: ['a', 'b'] },
    })
    const wrongMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcNext,
      nextState: mcWrong,
      response: { correct: false, status: 'active', lives: 2 },
    })
    assert.deepEqual(
      wrongMapped.events.map((e) => e.type),
      ['ENEMY_ATTACK', 'HEART_LOST']
    )
    assert.equal(wrongMapped.lives, 2)
    assert.equal(wrongMapped.waveIndex, 2)

    // 3. Defeated on 0 lives
    const mcDefeated = applyMcBattleResponse(mcWrong, {
      correct: false,
      lives: 0,
      status: 'defeated',
      defeated: true,
      currentIndex: 1,
      totalQuestions: 5,
    })
    const defeatMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcWrong,
      nextState: mcDefeated,
      response: { correct: false, status: 'defeated', defeated: true, lives: 0 },
    })
    assert.deepEqual(
      defeatMapped.events.map((e) => e.type),
      ['ENEMY_ATTACK', 'HEART_LOST', 'HERO_DOWN']
    )
    assert.equal(defeatMapped.defeated, true)

    // 4. Reset from defeated -> active
    const mcReset = applyMcBattleResponse(mcDefeated, {
      lives: 3,
      status: 'active',
      defeated: false,
      currentIndex: 0,
      totalQuestions: 5,
    })
    const resetMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcDefeated,
      nextState: mcReset,
      response: { status: 'active', lives: 3 },
    })
    assert.deepEqual(
      resetMapped.events.map((e) => e.type),
      ['RESET']
    )
    assert.equal(resetMapped.lives, 3)

    // 5. Last correct clears the quest
    const mcBeforeClear = applyMcBattleResponse(createInitialMcState(), {
      lives: 2,
      status: 'active',
      currentIndex: 4,
      totalQuestions: 5,
    })
    const mcCleared = applyMcBattleResponse(mcBeforeClear, {
      correct: true,
      lives: 2,
      status: 'cleared',
      currentIndex: 5,
      totalQuestions: 5,
      reward: { xpAwarded: 50, stars: 2 },
    })
    const clearMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcBeforeClear,
      nextState: mcCleared,
      response: { correct: true, status: 'cleared' },
    })
    assert.deepEqual(
      clearMapped.events.map((e) => e.type),
      ['HERO_ATTACK', 'ENEMY_DIES', 'CLEARED']
    )
    assert.equal(clearMapped.enemyHp, 0)

    // 6. alreadyFinal never produces attack/hit events
    const finalMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcCleared,
      nextState: mcCleared,
      response: { alreadyFinal: true, status: 'cleared' },
    })
    assert.deepEqual(finalMapped.events, [])

    // 7. Boss damage drops HP but keeps boss alive until cleared
    const bossPrev = createInitialBossState()
    const bossNext = applyBossSessionResponse(bossPrev, {
      lives: 3,
      status: 'active',
      phase: 2,
      bossHp: 2,
      maxBossHp: 3,
      correct: true,
    })
    const bossMapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: true,
      prevState: bossPrev,
      nextState: bossNext,
      response: { correct: true, status: 'active', bossHp: 2, maxBossHp: 3 },
    })
    assert.deepEqual(
      bossMapped.events.map((e) => e.type),
      ['HERO_ATTACK', 'BOSS_DAMAGE']
    )
    assert.equal(bossMapped.enemyHp, 2)
    assert.equal(bossMapped.cleared, false)
  })

  it('createServerOutcomeProvider ignores requests when finished', async () => {
    let calls = 0
    const finishedState = applyBattleAttackResponse(createInitialBattleState(), {
      status: 'cleared',
      lives: 3,
      alreadyFinal: true,
    })
    const provider = createServerOutcomeProvider({
      mode: 'mc',
      getState: () => finishedState,
      requestOutcome: async () => {
        calls += 1
        return { correct: true }
      },
    })

    const res = await provider.requestAttackOutcome(1, { choice: 0 })
    assert.equal(calls, 0)
    assert.equal(res.ignored, true)
    assert.equal(res.alreadyFinal, true)
    assert.deepEqual(res.events, [])
  })

  it('finished lock disables MC and Boss submissions', () => {
    const clearedMc = applyMcBattleResponse(createInitialMcState(), {
      status: 'cleared',
      lives: 3,
      currentIndex: 5,
      totalQuestions: 5,
    })
    assert.equal(isBattleFinished(clearedMc), true)
    assert.equal(isBattleCleared(clearedMc), true)
    assert.equal(canSubmitMcAnswer(clearedMc, 0), false)

    const defeatedBoss = applyBossSessionResponse(createInitialBossState(), {
      status: 'defeated',
      defeated: true,
      lives: 0,
      phase: 1,
    })
    assert.equal(isBattleFinished(defeatedBoss), true)
    assert.equal(canSubmitBossAnswer(defeatedBoss, 0, true), false)
  })
})

describe('next-mission choice resolution', () => {
  it('returns next unlocked mission, or world_map when last or locked', () => {
    const worlds = [
      {
        order: 1,
        missions: [
          { _id: 'm1', order: 1, unlocked: true, isCompleted: true },
          { _id: 'm2', order: 2, unlocked: true, isCompleted: false, isBoss: false },
          { _id: 'm3', order: 3, unlocked: false, isCompleted: false, isBoss: true },
        ],
      },
    ]

    const c1 = resolveNextQuestChoice(worlds, 'm1')
    assert.equal(c1.kind, 'next')
    assert.equal(c1.target, '/missions/m2/play')

    const c2 = resolveNextQuestChoice(worlds, 'm2')
    assert.equal(c2.kind, 'world_map')
    assert.equal(c2.reason, 'locked_next')

    const c3 = resolveNextQuestChoice(worlds, 'm3')
    assert.equal(c3.kind, 'world_map')
    assert.equal(c3.reason, 'last_in_world')
  })
})

describe('shared engine isolation, single Play button, and leak-free checks', () => {
  it('reusable engine imports no demo-only code and contains no leak strings', () => {
    const engineFiles = [
      path.resolve(__dirname, '../game/battle/WaveBattleStage.jsx'),
      path.resolve(__dirname, '../game/battle/BattleScene.jsx'),
      path.resolve(__dirname, '../game/battle/CombatStageCanvas.jsx'),
      path.resolve(__dirname, '../game/battle/serverBattleAdapter.js'),
      path.resolve(__dirname, '../game/battle/worldThemes.js'),
      path.resolve(__dirname, '../game/combat/encounterDirector.js'),
    ]

    for (const filePath of engineFiles) {
      const src = fs.readFileSync(filePath, 'utf-8')
      assert.equal(src.includes('outcomeProvider.js'), false, `Demo provider imported in ${filePath}`)
      assert.equal(src.includes('createDemoOutcomeProvider'), false, `Demo provider referenced in ${filePath}`)
      assert.equal(src.includes('CombatDemo'), false, `CombatDemo referenced in ${filePath}`)
      for (const leak of LEAK_STRINGS) {
        assert.equal(src.includes(leak), false, `Found leak string "${leak}" in ${filePath}`)
      }
    }
  })

  it('CombatDemo and BattleScene both import the exact same WaveBattleStage module and MissionDetailView has one Play entry', () => {
    const demoSrc = fs.readFileSync(path.resolve(__dirname, '../pages/CombatDemo.jsx'), 'utf-8')
    const sceneSrc = fs.readFileSync(path.resolve(__dirname, '../game/battle/BattleScene.jsx'), 'utf-8')
    const stageSrc = fs.readFileSync(path.resolve(__dirname, '../game/battle/WaveBattleStage.jsx'), 'utf-8')
    const detailSrc = fs.readFileSync(path.resolve(__dirname, '../components/MissionDetailView.jsx'), 'utf-8')

    assert.equal(demoSrc.includes("from '../game/battle/WaveBattleStage'"), true)
    assert.equal(sceneSrc.includes("from './WaveBattleStage'"), true)
    assert.equal(stageSrc.includes('isWavePhaseBusy'), true)
    assert.equal(sceneSrc.includes('onAnimatingChange'), true)
    assert.equal(detailSrc.includes('Play (new flow)'), false)
    assert.equal(detailSrc.includes('Start quiz'), false)
    assert.equal(detailSrc.includes('/play'), true)
  })

  it('collision-driven hit/hurt rules, no Simulate defeat button, and wide fill-width layout', () => {
    const directorSrc = fs.readFileSync(path.resolve(__dirname, '../game/combat/encounterDirector.js'), 'utf-8')
    const playSrc = fs.readFileSync(path.resolve(__dirname, '../pages/PlayQuest.jsx'), 'utf-8')
    const layoutSrc = fs.readFileSync(path.resolve(__dirname, '../layouts/TempLayout.jsx'), 'utf-8')
    const canvasSrc = fs.readFileSync(path.resolve(__dirname, '../game/engine/GameCanvas.jsx'), 'utf-8')

    assert.equal(directorSrc.includes('sweptRectOverlap(prevRect, nextRect, hb)'), true)
    assert.equal(directorSrc.includes('sweptRectOverlap(prevRect, nextRect, heroHb)'), true)
    assert.equal(directorSrc.includes('Combat safety timeout: bullet collision did not occur'), true)
    assert.equal(directorSrc.includes('Combat safety timeout: enemy attack collision did not occur'), true)
    assert.equal(/simulate defeat/i.test(playSrc), false)
    assert.equal(layoutSrc.includes('max-w-[1440px]'), true)
    assert.equal(canvasSrc.includes('fillWidth'), true)
    assert.equal(canvasSrc.includes("imageRendering: 'pixelated'"), true)
  })
})

describe('6-world theme config and typed-answer helpers', () => {
  it('returns a valid theme and art config for worlds 1-6 and unknown ids', () => {
    for (let w = 1; w <= 6; w++) {
      const art = getWorldArtConfig({ worldNumber: w })
      assert.ok(art && typeof art.heroName === 'string' && art.heroName.length > 0)
      assert.ok(Array.isArray(art.enemyNames) && art.enemyNames.length > 0)
      assert.ok(typeof art.bossName === 'string' && art.bossName.length > 0)
      assert.ok(WORLD_ART_CONFIGS[w], `Missing WORLD_ART_CONFIGS[${w}]`)
      const theme = getTheme({ worldNumber: w })
      assert.ok(theme && typeof theme.skyColor === 'string' && typeof theme.groundColor === 'string')
    }

    const fallbackArt = getWorldArtConfig({ worldNumber: 99 })
    assert.equal(fallbackArt.heroName, WORLD_ART_CONFIGS[1].heroName)
    assert.equal(getTheme('unknown-world').themeId, 'neon-foundations')
    assert.equal(getTheme(null).themeId, 'neon-foundations')
  })

  it('typed-answer submit ignores empty input and submits on Enter when filled', () => {
    assert.equal(canSubmitTypedAnswers([]), false)
    assert.equal(canSubmitTypedAnswers([['']]), false)
    assert.equal(canSubmitTypedAnswers([['  ']]), false)
    assert.equal(canSubmitTypedAnswers([['let', '']]), false)
    assert.equal(canSubmitTypedAnswers([['let', 'const']]), true)
    assert.equal(shouldSubmitTypedOnKey('Enter', [['']]), false)
    assert.equal(shouldSubmitTypedOnKey('a', [['let']]), false)
    assert.equal(shouldSubmitTypedOnKey('Enter', [['let']]), true)
  })
})

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DASHBOARD_PLACEHOLDER } from '../data/dashboardPlaceholder.js'
import {
  classifyMissionError,
  resolveQuestArenaTarget,
  shapeMissionForDisplay,
} from './missionUtils.js'

describe('classifyMissionError', () => {
  it('maps 400 VALIDATION_ERROR to invalid', () => {
    const err = { response: { status: 400, data: { error: { code: 'VALIDATION_ERROR' } } } }
    assert.deepEqual(classifyMissionError(err), { kind: 'invalid' })
  })

  it('maps 403 QUEST_LOCKED to locked', () => {
    const err = { response: { status: 403, data: { error: { code: 'QUEST_LOCKED' } } } }
    assert.deepEqual(classifyMissionError(err), { kind: 'locked' })
  })

  it('maps 404 NOT_FOUND to notFound', () => {
    const err = { response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } }
    assert.deepEqual(classifyMissionError(err), { kind: 'notFound' })
  })

  it('maps missing response to network', () => {
    assert.deepEqual(classifyMissionError({ message: 'Network Error' }), { kind: 'network' })
    assert.deepEqual(classifyMissionError({}), { kind: 'network' })
  })

  it('maps 500 and garbage inputs to unknown', () => {
    assert.deepEqual(classifyMissionError({ response: { status: 500 } }), { kind: 'unknown' })
    assert.deepEqual(classifyMissionError(null), { kind: 'unknown' })
    assert.deepEqual(classifyMissionError(undefined), { kind: 'unknown' })
    assert.deepEqual(classifyMissionError('bad'), { kind: 'unknown' })
  })
})

describe('shapeMissionForDisplay', () => {
  it('shapes a full API mission with safe fields and status', () => {
    const shaped = shapeMissionForDisplay({
      _id: 'm1',
      title: 'Variables',
      gameName: 'Quest 1',
      description: 'Learn let and const.',
      order: 1,
      isBoss: false,
      xpReward: 100,
      requiredScore: 60,
      topicTags: ['variables', 'let'],
      lessonSections: [{ heading: 'Intro', body: 'OUTLINE' }],
      exercise: { prompt: 'Declare x', starterCode: 'let x = 1;', hint: 'Use let' },
      world: { _id: 'w1', name: 'Foundations', order: 1 },
      isCompleted: false,
      unlocked: true,
    })

    assert.equal(shaped.status, 'unlocked')
    assert.deepEqual(shaped.topicTags, ['variables', 'let'])
    assert.deepEqual(shaped.lessonSections, [{ heading: 'Intro', body: 'OUTLINE', isOutline: true }])
    assert.equal(shaped.exercise.starterCode, 'let x = 1;')
    assert.equal(shaped.world.name, 'Foundations')
  })

  it('defaults missing fields and unknown status to locked', () => {
    const shaped = shapeMissionForDisplay({ status: 'mystery' })
    assert.equal(shaped.status, 'locked')
    assert.deepEqual(shaped.topicTags, [])
    assert.deepEqual(shaped.lessonSections, [])
    assert.equal(shaped.exercise, null)
    assert.equal(shaped.world, null)
    assert.equal(shaped.title, 'Untitled Quest')
  })

  it('handles garbage input safely', () => {
    const shaped = shapeMissionForDisplay(null)
    assert.equal(shaped.status, 'locked')
    assert.deepEqual(shaped.topicTags, [])
    assert.deepEqual(shaped.lessonSections, [])
  })
})

describe('resolveQuestArenaTarget', () => {
  it('returns /missions/:id for a valid nextMissionId', () => {
    assert.equal(
      resolveQuestArenaTarget({ nextMissionId: '65f1a2b3c4d5e6f7a8b9c0d1' }),
      '/missions/65f1a2b3c4d5e6f7a8b9c0d1'
    )
  })

  it('returns /learning-path when nextMissionId is null or empty', () => {
    assert.equal(resolveQuestArenaTarget({ nextMissionId: null }), '/learning-path')
    assert.equal(resolveQuestArenaTarget({ nextMissionId: '   ' }), '/learning-path')
  })

  it('returns /learning-path when data is missing or garbage', () => {
    assert.equal(resolveQuestArenaTarget({}), '/learning-path')
    assert.equal(resolveQuestArenaTarget(null), '/learning-path')
    assert.equal(resolveQuestArenaTarget(undefined), '/learning-path')
    assert.equal(resolveQuestArenaTarget('bad'), '/learning-path')
  })

  it('dashboard placeholder links never hardcode invalid /missions/1 ids', () => {
    assert.equal(DASHBOARD_PLACEHOLDER.dailyQuest.to, '/quest-arena')
    assert.equal(DASHBOARD_PLACEHOLDER.continueQuest.to, '/quest-arena')
    assert.equal(DASHBOARD_PLACEHOLDER.recommendedQuests[0].to, '/quest-arena')
  })
})

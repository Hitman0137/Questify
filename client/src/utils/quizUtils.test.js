import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyQuizError,
  buildSubmitPayload,
  countAnswered,
  normalizeCompletion,
  shouldShowReplayNotice,
} from './quizUtils.js'

test('classifyQuizError handles QUIZ_NOT_AVAILABLE and delegates others', () => {
  assert.deepEqual(
    classifyQuizError({ response: { status: 404, data: { error: { code: 'QUIZ_NOT_AVAILABLE' } } } }),
    { kind: 'notAvailable' }
  )
  assert.deepEqual(
    classifyQuizError({ response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } }),
    { kind: 'notFound' }
  )
  assert.deepEqual(
    classifyQuizError({ response: { status: 403, data: { error: { code: 'QUEST_LOCKED' } } } }),
    { kind: 'locked' }
  )
  assert.deepEqual(
    classifyQuizError({ response: { status: 400, data: { error: { code: 'VALIDATION_ERROR' } } } }),
    { kind: 'invalid' }
  )
  assert.deepEqual(classifyQuizError({ message: 'Network Error' }), { kind: 'network' })
})

test('buildSubmitPayload includes integers only', () => {
  const payload = buildSubmitPayload({
    q1: 0,
    q2: 3,
    q3: null,
    q4: undefined,
    q5: '1',
    q6: 1.5,
    q7: -1,
  })

  assert.deepEqual(payload, [
    { questionId: 'q1', selectedIndex: 0 },
    { questionId: 'q2', selectedIndex: 3 },
  ])
})

test('countAnswered counts valid integer selections for given questions', () => {
  const questions = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }]
  assert.equal(countAnswered(questions, { q1: 2, q2: null, q3: 0, extra: 1 }), 2)
  assert.equal(countAnswered([], { q1: 0 }), 0)
  assert.equal(countAnswered(questions, null), 0)
})

test('normalizeCompletion normalizes valid completion and returns null for missing/malformed', () => {
  assert.equal(normalizeCompletion(null), null)
  assert.equal(normalizeCompletion(undefined), null)
  assert.equal(normalizeCompletion([]), null)
  assert.equal(normalizeCompletion({ newlyCompleted: 'yes' }), null)
  assert.equal(
    normalizeCompletion({ newlyCompleted: true, alreadyCompleted: false, xpAwarded: -5 }),
    null
  )

  assert.deepEqual(
    normalizeCompletion({
      newlyCompleted: true,
      alreadyCompleted: false,
      xpAwarded: 100,
      nextMission: { id: 'm2', slug: 'operators', title: 'Operators', gameName: 'Logic Gates' },
    }),
    {
      newlyCompleted: true,
      alreadyCompleted: false,
      xpAwarded: 100,
      nextMission: { id: 'm2', slug: 'operators', title: 'Operators', gameName: 'Logic Gates' },
    }
  )

  assert.deepEqual(
    normalizeCompletion({
      newlyCompleted: false,
      alreadyCompleted: true,
      xpAwarded: 0,
      nextMission: null,
    }),
    {
      newlyCompleted: false,
      alreadyCompleted: true,
      xpAwarded: 0,
      nextMission: null,
    }
  )
})

test('shouldShowReplayNotice returns true only when alreadyCompleted === true', () => {
  assert.equal(shouldShowReplayNotice({ alreadyCompleted: true }), true)
  assert.equal(shouldShowReplayNotice({ alreadyCompleted: false }), false)
  assert.equal(shouldShowReplayNotice({}), false)
  assert.equal(shouldShowReplayNotice({ alreadyCompleted: 'true' }), false)
  assert.equal(shouldShowReplayNotice(null), false)
  assert.equal(shouldShowReplayNotice(undefined), false)
})

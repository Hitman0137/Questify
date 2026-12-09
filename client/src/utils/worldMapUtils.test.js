import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  getMissionStatus,
  worldProgress,
  countCompleted,
  findCurrentQuest,
} from './worldMapUtils.js'

describe('worldMapUtils', () => {
  it('handles a fresh user (first mission unlocked, rest locked)', () => {
    const worlds = [
      {
        _id: 'w1',
        order: 1,
        gameName: 'Syntax Plains',
        missions: [
          { _id: 'm1', order: 1, title: 'Variables', isCompleted: false, unlocked: true },
          { _id: 'm2', order: 2, title: 'Types', isCompleted: false, unlocked: false },
        ],
      },
      {
        _id: 'w2',
        order: 2,
        gameName: 'Logic Forest',
        missions: [
          { _id: 'm3', order: 1, title: 'Conditions', isCompleted: false, unlocked: false },
        ],
      },
    ]

    assert.equal(countCompleted(worlds), 0)
    assert.deepEqual(worldProgress(worlds[0]), { completed: 0, total: 2 })
    assert.deepEqual(worldProgress(worlds[1]), { completed: 0, total: 1 })
    assert.equal(findCurrentQuest(worlds)?._id, 'm1')
  })

  it('handles mid-progress across multiple worlds', () => {
    const worlds = [
      {
        _id: 'w1',
        order: 1,
        missions: [
          { _id: 'm1', isCompleted: true, unlocked: true },
          { _id: 'm2', isCompleted: true, unlocked: true },
        ],
      },
      {
        _id: 'w2',
        order: 2,
        missions: [
          { _id: 'm3', isCompleted: false, unlocked: true },
          { _id: 'm4', isCompleted: false, unlocked: false },
        ],
      },
    ]

    assert.equal(countCompleted(worlds), 2)
    assert.deepEqual(worldProgress(worlds[0]), { completed: 2, total: 2 })
    assert.deepEqual(worldProgress(worlds[1]), { completed: 0, total: 2 })
    assert.equal(findCurrentQuest(worlds)?._id, 'm3')
  })

  it('handles all missions completed (returns null for current quest)', () => {
    const worlds = [
      {
        _id: 'w1',
        order: 1,
        missions: [
          { _id: 'm1', isCompleted: true, unlocked: true },
          { _id: 'm2', isCompleted: true, unlocked: true },
        ],
      },
    ]

    assert.equal(countCompleted(worlds), 2)
    assert.deepEqual(worldProgress(worlds[0]), { completed: 2, total: 2 })
    assert.equal(findCurrentQuest(worlds), null)
  })

  it('treats unknown or missing status as locked', () => {
    assert.equal(getMissionStatus(null), 'locked')
    assert.equal(getMissionStatus({}), 'locked')
    assert.equal(getMissionStatus({ status: 'in_progress' }), 'locked')
    assert.equal(getMissionStatus({ status: 'banana' }), 'locked')

    const worlds = [
      {
        _id: 'w1',
        missions: [
          { _id: 'm1', status: 'mystery' },
          { _id: 'm2' },
        ],
      },
    ]

    assert.equal(countCompleted(worlds), 0)
    assert.deepEqual(worldProgress(worlds[0]), { completed: 0, total: 2 })
    assert.equal(findCurrentQuest(worlds), null)
  })

  it('handles an empty list', () => {
    assert.equal(countCompleted([]), 0)
    assert.deepEqual(worldProgress({ missions: [] }), { completed: 0, total: 0 })
    assert.equal(findCurrentQuest([]), null)
  })
})

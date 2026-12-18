import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createGuideProgressPoster,
  createGuideState,
  formatTestCaseSummary,
  goToGuideCard,
  insertSpacesAtSelection,
  markGuideSkipped,
  parseBlankTemplate,
} from './questPlayUtils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLAY_QUEST_PATH = path.resolve(__dirname, '../pages/PlayQuest.jsx')

describe('parseBlankTemplate', () => {
  it('splits codeTemplate around ___ placeholders into text and blank segments', () => {
    const segments = parseBlankTemplate('___ hero = "Rogue";\n___ gold = 50;')
    assert.deepEqual(segments, [
      { type: 'blank', blankIndex: 0 },
      { type: 'text', value: ' hero = "Rogue";\n' },
      { type: 'blank', blankIndex: 1 },
      { type: 'text', value: ' gold = 50;' },
    ])
  })

  it('handles templates without blanks or empty inputs', () => {
    assert.deepEqual(parseBlankTemplate('const x = 1;'), [{ type: 'text', value: 'const x = 1;' }])
    assert.deepEqual(parseBlankTemplate(''), [])
    assert.deepEqual(parseBlankTemplate(null), [])
  })
})

describe('insertSpacesAtSelection (Tab handling)', () => {
  it('inserts 2 spaces at cursor and advances selection', () => {
    const res = insertSpacesAtSelection('const a = 1;\nreturn a;', 13, 13)
    assert.equal(res.value, 'const a = 1;\n  return a;')
    assert.equal(res.selectionStart, 15)
    assert.equal(res.selectionEnd, 15)
  })

  it('replaces selected range with 2 spaces', () => {
    const res = insertSpacesAtSelection('abcdef', 1, 4)
    assert.equal(res.value, 'a  ef')
    assert.equal(res.selectionStart, 3)
    assert.equal(res.selectionEnd, 3)
  })
})

describe('guide step, skip, and completion state', () => {
  it('starts without acting and only marks completedGuide when all cards are viewed', () => {
    const s0 = createGuideState(3, { viewedCards: [], skipped: false })
    assert.equal(s0.hasActed, false)
    assert.equal(s0.completedGuide, false)
    assert.deepEqual(s0.viewedCards, [])

    const s1 = goToGuideCard(s0, 1, 3)
    assert.equal(s1.hasActed, true)
    assert.equal(s1.activeIndex, 1)
    assert.deepEqual(s1.viewedCards, [0, 1])
    assert.equal(s1.completedGuide, false)

    const s2 = goToGuideCard(s1, 2, 3)
    assert.deepEqual(s2.viewedCards, [0, 1, 2])
    assert.equal(s2.completedGuide, true)
  })

  it('marks skipped without forcing completedGuide', () => {
    const s0 = createGuideState(4)
    const s1 = markGuideSkipped(s0, 4)
    assert.equal(s1.hasActed, true)
    assert.equal(s1.skipped, true)
    assert.equal(s1.completedGuide, false)
  })
})

describe('guide progress poster (no network call before learner acts)', () => {
  it('does not call postFn on creation and debounces calls after learner acts', async () => {
    const calls = []
    const poster = createGuideProgressPoster(async (payload) => {
      calls.push(payload)
    }, 20)

    await new Promise((r) => setTimeout(r, 35))
    assert.equal(calls.length, 0)

    poster.schedule({ cardsViewed: [0], skipped: false })
    poster.schedule({ cardsViewed: [0, 1], skipped: false })
    await new Promise((r) => setTimeout(r, 45))

    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0], { cardsViewed: [0, 1], skipped: false })
  })

  it('swallows postFn rejections so failures never block', async () => {
    const poster = createGuideProgressPoster(async () => {
      throw new Error('Network down')
    }, 10)

    poster.schedule({ cardsViewed: [0], skipped: true })
    await new Promise((r) => setTimeout(r, 30))
    assert.ok(true)
  })
})

describe('formatTestCaseSummary', () => {
  it('formats call, variable, and output test cases', () => {
    assert.equal(formatTestCaseSummary({ type: 'call', fn: 'add', args: [1, 2], expected: 3 }), 'add(1, 2) === 3')
    assert.equal(formatTestCaseSummary({ type: 'variable', name: 'gold', expected: 75 }), 'gold === 75')
    assert.equal(formatTestCaseSummary({ type: 'output', expected: ['ok'] }), 'console.log -> ok')
  })
})

describe('PlayQuest source safety checks', () => {
  it('does not use eval, Function constructor, dangerouslySetInnerHTML, or iframe', () => {
    const source = fs.readFileSync(PLAY_QUEST_PATH, 'utf-8')
    assert.equal(/\beval\s*\(/.test(source), false)
    assert.equal(/\bnew\s+Function\b/.test(source), false)
    assert.equal(/\bFunction\s*\(/.test(source), false)
    assert.equal(/dangerouslySetInnerHTML/.test(source), false)
    assert.equal(/<\s*iframe\b/i.test(source), false)
  })
})

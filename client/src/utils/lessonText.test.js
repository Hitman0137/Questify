import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseInlineSegments, parseLessonBody } from './lessonText.js'

describe('lessonText', () => {
  it('parses paragraphs separated by blank lines with inline code', () => {
    const blocks = parseLessonBody('Use `const` first.\n\nUse `let` when needed.')
    assert.equal(blocks.length, 2)
    assert.equal(blocks[0].type, 'paragraph')
    assert.deepEqual(blocks[0].segments, [
      { type: 'text', text: 'Use ' },
      { type: 'code', text: 'const' },
      { type: 'text', text: ' first.' },
    ])
    assert.equal(blocks[1].type, 'paragraph')
  })

  it('parses fenced code blocks', () => {
    const blocks = parseLessonBody('Intro:\n\n```js\nconst x = 1;\nconsole.log(x); // 1\n```')
    assert.equal(blocks.length, 2)
    assert.equal(blocks[0].type, 'paragraph')
    assert.deepEqual(blocks[1], {
      type: 'code',
      language: 'js',
      code: 'const x = 1;\nconsole.log(x); // 1',
    })
  })

  it('parses bullet lists with inline code', () => {
    const blocks = parseLessonBody('- `string` for text\n- `number` for math')
    assert.equal(blocks.length, 1)
    assert.equal(blocks[0].type, 'list')
    assert.equal(blocks[0].items.length, 2)
    assert.deepEqual(blocks[0].items[0], [
      { type: 'code', text: 'string' },
      { type: 'text', text: ' for text' },
    ])
  })

  it('handles unclosed code fences safely', () => {
    const blocks = parseLessonBody('```js\nconst a = 2;')
    assert.equal(blocks.length, 1)
    assert.deepEqual(blocks[0], {
      type: 'code',
      language: 'js',
      code: 'const a = 2;',
    })
  })

  it('handles empty body and garbage input safely', () => {
    assert.deepEqual(parseLessonBody(''), [])
    assert.deepEqual(parseLessonBody('   \n\n  '), [])
    assert.deepEqual(parseLessonBody(null), [])
    assert.deepEqual(parseLessonBody(undefined), [])
    assert.deepEqual(parseLessonBody(123), [])
    assert.deepEqual(parseInlineSegments('unclosed `tick'), [{ type: 'text', text: 'unclosed `tick' }])
  })
})

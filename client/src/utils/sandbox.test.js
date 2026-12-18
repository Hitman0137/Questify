import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  MAX_CODE_LENGTH,
  MAX_OUTPUT_LINES,
  MAX_OUTPUT_LINE_LENGTH,
  createOutputCapturer,
  deepEqual,
  evaluateTestResults,
  validateCodeInput,
} from '../game/sandbox/sandboxUtils.js'
import { createSandboxRunner } from '../game/sandbox/sandboxRunner.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLAY_QUEST_PATH = path.resolve(__dirname, '../pages/PlayQuest.jsx')
const RUNNER_PATH = path.resolve(__dirname, '../game/sandbox/sandboxRunner.js')
const WORKER_PATH = path.resolve(__dirname, '../game/sandbox/sandboxWorker.js')

describe('sandboxUtils deepEqual & evaluateTestResults', () => {
  it('deep-compares primitives, arrays, objects, and NaN', () => {
    assert.equal(deepEqual(1, 1), true)
    assert.equal(deepEqual(NaN, NaN), true)
    assert.equal(deepEqual([1, { a: 2 }], [1, { a: 2 }]), true)
    assert.equal(deepEqual([1, 2], [1, 3]), false)
    assert.equal(deepEqual({ a: 1 }, { a: 1, b: 2 }), false)
    assert.equal(deepEqual(null, {}), false)
  })

  it('evaluates call, variable, and output tests accurately', () => {
    const tests = [
      { type: 'variable', name: 'gold', expected: 75 },
      { type: 'call', fn: 'add', args: [2, 3], expected: 5 },
      { type: 'output', expected: ['Rogue 75'] },
    ]
    const results = evaluateTestResults(tests, {
      getVar: (n) => (n === 'gold' ? 75 : undefined),
      callFn: (fn, args) => (fn === 'add' ? args[0] + args[1] : undefined),
      outputLines: ['Rogue 75'],
    })

    assert.deepEqual(results, [
      { pass: true, got: 75 },
      { pass: true, got: 5 },
      { pass: true, got: ['Rogue 75'] },
    ])
  })
})

describe('sandboxUtils console capture & code length caps', () => {
  it('caps captured console output at 50 lines and 200 chars per line', () => {
    const capturer = createOutputCapturer()
    for (let i = 0; i < MAX_OUTPUT_LINES + 10; i++) {
      capturer.log('x'.repeat(MAX_OUTPUT_LINE_LENGTH + 50))
    }
    const lines = capturer.getLines()
    assert.equal(lines.length, MAX_OUTPUT_LINES)
    assert.equal(lines[0].length, MAX_OUTPUT_LINE_LENGTH)
  })

  it('rejects code exceeding 5000 characters or non-string input', () => {
    assert.equal(validateCodeInput('const a = 1;').valid, true)
    assert.equal(validateCodeInput('a'.repeat(MAX_CODE_LENGTH)).valid, true)
    assert.equal(validateCodeInput('a'.repeat(MAX_CODE_LENGTH + 1)).valid, false)
    assert.equal(validateCodeInput(null).valid, false)
  })
})

describe('sandboxRunner timeout & worker lifecycle', () => {
  it('terminates the worker and returns timedOut: true when worker does not respond', async () => {
    let terminated = false
    const fakeWorker = {
      onmessage: null,
      onerror: null,
      postMessage() {},
      terminate() {
        terminated = true
      },
    }

    const runCode = createSandboxRunner({
      createWorker: () => fakeWorker,
      timeoutMs: 15,
    })

    const res = await runCode('while(true){}', [])
    assert.equal(res.timedOut, true)
    assert.equal(terminated, true)
    assert.match(res.error, /Time limit exceeded/)
  })

  it('resolves worker result and terminates worker on success', async () => {
    let terminated = false
    const fakeWorker = {
      onmessage: null,
      onerror: null,
      postMessage() {
        setTimeout(() => {
          this.onmessage({
            data: {
              results: [{ pass: true, got: 10 }],
              output: ['10'],
              error: null,
            },
          })
        }, 5)
      },
      terminate() {
        terminated = true
      },
    }

    const runCode = createSandboxRunner({
      createWorker: () => fakeWorker,
      timeoutMs: 500,
    })

    const res = await runCode('const x = 10;', [{ type: 'variable', name: 'x', expected: 10 }])
    assert.equal(res.timedOut, false)
    assert.equal(terminated, true)
    assert.deepEqual(res.results, [{ pass: true, got: 10 }])
    assert.deepEqual(res.output, ['10'])
    assert.equal(res.error, null)
  })
})

describe('Sandbox source-level safety checks', () => {
  it('PlayQuest.jsx and sandboxRunner.js contain no eval, Function constructor, dangerouslySetInnerHTML, or iframe', () => {
    for (const filePath of [PLAY_QUEST_PATH, RUNNER_PATH]) {
      const src = fs.readFileSync(filePath, 'utf-8')
      assert.equal(/\beval\s*\(/.test(src), false, `${filePath} must not use eval`)
      assert.equal(/\bnew\s+Function\b/.test(src), false, `${filePath} must not use new Function`)
      assert.equal(/\bFunction\s*\(/.test(src), false, `${filePath} must not use Function()`)
      assert.equal(/dangerouslySetInnerHTML/.test(src), false, `${filePath} must not use dangerouslySetInnerHTML`)
      assert.equal(/<\s*iframe\b/i.test(src), false, `${filePath} must not use iframe`)
    }
    const workerSrc = fs.readFileSync(WORKER_PATH, 'utf-8')
    assert.equal(/\bnew\s+Function\b/.test(workerSrc), true)
  })
})

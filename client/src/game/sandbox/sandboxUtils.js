export const MAX_CODE_LENGTH = 5000
export const MAX_OUTPUT_LINES = 50
export const MAX_OUTPUT_LINE_LENGTH = 200
export const SANDBOX_TIMEOUT_MS = 1000

export function deepEqual(a, b) {
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false

  if (Array.isArray(a)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }

  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false
    if (!deepEqual(a[key], b[key])) return false
  }
  return true
}

function formatLogArg(arg) {
  if (typeof arg === 'string') return arg
  if (arg !== null && typeof arg === 'object') {
    try {
      return JSON.stringify(arg)
    } catch {
      return String(arg)
    }
  }
  return String(arg)
}

export function createOutputCapturer(
  maxLines = MAX_OUTPUT_LINES,
  maxLineLength = MAX_OUTPUT_LINE_LENGTH
) {
  const lines = []
  return {
    log(...args) {
      if (lines.length >= maxLines) return
      const line = args.map(formatLogArg).join(' ').slice(0, maxLineLength)
      lines.push(line)
    },
    getLines() {
      return [...lines]
    },
  }
}

export function validateCodeInput(code) {
  if (typeof code !== 'string') {
    return { valid: false, error: 'Code must be a string' }
  }
  if (code.length > MAX_CODE_LENGTH) {
    return { valid: false, error: `Code exceeds ${MAX_CODE_LENGTH} character limit` }
  }
  return { valid: true }
}

export function evaluateTestResults(tests, { getVar, callFn, outputLines }) {
  const safeTests = Array.isArray(tests) ? tests : []
  return safeTests.map((tc) => {
    if (!tc || typeof tc !== 'object') {
      return { pass: false, got: undefined }
    }
    if (tc.type === 'variable') {
      const got = getVar(tc.name)
      return { pass: deepEqual(got, tc.expected), got }
    }
    if (tc.type === 'call') {
      const got = callFn(tc.fn, Array.isArray(tc.args) ? tc.args : [])
      return { pass: deepEqual(got, tc.expected), got }
    }
    if (tc.type === 'output') {
      const got = Array.isArray(outputLines) ? outputLines : []
      return { pass: deepEqual(got, tc.expected), got }
    }
    return { pass: false, got: undefined }
  })
}

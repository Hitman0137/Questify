import { createOutputCapturer, evaluateTestResults, validateCodeInput } from './sandboxUtils.js'

const replyToHost = self.postMessage.bind(self)

const BLOCKED_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'caches',
  'BroadcastChannel',
  'postMessage',
  'close',
]

for (const name of BLOCKED_GLOBALS) {
  try {
    Object.defineProperty(self, name, {
      value: undefined,
      writable: false,
      configurable: true,
    })
  } catch {
    try {
      self[name] = undefined
    } catch {
      // Ignore non-configurable worker properties
    }
  }
}

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function buildProbeSnippet(tests) {
  const safeTests = Array.isArray(tests) ? tests : []
  const varNames = [
    ...new Set(
      safeTests
        .filter((t) => t?.type === 'variable' && IDENTIFIER_RE.test(t.name))
        .map((t) => t.name)
    ),
  ]
  const fnNames = [
    ...new Set(
      safeTests
        .filter((t) => t?.type === 'call' && IDENTIFIER_RE.test(t.fn))
        .map((t) => t.fn)
    ),
  ]

  const varEntries = varNames.map((name) => {
    const typeFallback =
      name.endsWith('Type') && name.length > 4 && IDENTIFIER_RE.test(name.slice(0, -4))
        ? `return typeof ${name.slice(0, -4)};`
        : 'return undefined;'
    return `${JSON.stringify(name)}: (() => { try { return ${name}; } catch { ${typeFallback} } })()`
  })

  const fnEntries = fnNames.map(
    (fn) =>
      `${JSON.stringify(fn)}: (() => { try { return typeof ${fn} === 'function' ? ${fn} : undefined; } catch { return undefined; } })()`
  )

  return `\n;return { __vars: { ${varEntries.join(', ')} }, __fns: { ${fnEntries.join(', ')} } };`
}

self.onmessage = (event) => {
  const { code, tests } = event?.data || {}
  const check = validateCodeInput(code)
  if (!check.valid) {
    replyToHost({ results: [], output: [], error: check.error })
    return
  }

  const capturer = createOutputCapturer()
  const sandboxConsole = {
    log: (...args) => capturer.log(...args),
    warn: (...args) => capturer.log(...args),
    error: (...args) => capturer.log(...args),
  }

  let scopeResult = { __vars: {}, __fns: {} }
  let runtimeError = null

  try {
    const probe = buildProbeSnippet(tests)
    const executor = new Function(
      'console',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'importScripts',
      'indexedDB',
      'caches',
      'BroadcastChannel',
      'postMessage',
      'close',
      'self',
      'globalThis',
      'window',
      'document',
      `${code}${probe}`
    )
    scopeResult = executor(
      sandboxConsole,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    ) || { __vars: {}, __fns: {} }
  } catch (err) {
    runtimeError = err && typeof err.message === 'string' ? err.message : String(err)
  }

  const output = capturer.getLines()
  if (runtimeError) {
    replyToHost({
      results: (Array.isArray(tests) ? tests : []).map(() => ({ pass: false, got: undefined })),
      output,
      error: runtimeError,
    })
    return
  }

  const results = evaluateTestResults(tests, {
    getVar: (name) => scopeResult.__vars?.[name],
    callFn: (fnName, args) => {
      const fn = scopeResult.__fns?.[fnName]
      if (typeof fn !== 'function') return undefined
      try {
        return fn(...args)
      } catch (err) {
        return `Error: ${err && typeof err.message === 'string' ? err.message : String(err)}`
      }
    },
    outputLines: output,
  })

  replyToHost({ results, output, error: null })
}

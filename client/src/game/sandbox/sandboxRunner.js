import { SANDBOX_TIMEOUT_MS, validateCodeInput } from './sandboxUtils.js'

function defaultCreateWorker() {
  return new Worker(new URL('./sandboxWorker.js', import.meta.url), { type: 'module' })
}

export function createSandboxRunner({
  createWorker = defaultCreateWorker,
  timeoutMs = SANDBOX_TIMEOUT_MS,
} = {}) {
  return function runCode(code, tests = []) {
    const check = validateCodeInput(code)
    if (!check.valid) {
      return Promise.resolve({
        timedOut: false,
        results: [],
        output: [],
        error: check.error,
      })
    }

    return new Promise((resolve) => {
      let settled = false
      let worker
      try {
        worker = createWorker()
      } catch (err) {
        resolve({
          timedOut: false,
          results: [],
          output: [],
          error: err && typeof err.message === 'string' ? err.message : 'Unable to start sandbox worker',
        })
        return
      }

      const finish = (payload) => {
        if (settled) return
        settled = true
        clearTimeout(timerId)
        try {
          worker.terminate()
        } catch {
          // Ignore terminate errors
        }
        resolve(payload)
      }

      const timerId = setTimeout(() => {
        finish({
          timedOut: true,
          results: [],
          output: [],
          error: 'Time limit exceeded: check for an endless loop',
        })
      }, timeoutMs)

      worker.onmessage = (event) => {
        const data = event?.data || {}
        finish({
          timedOut: false,
          results: Array.isArray(data.results) ? data.results : [],
          output: Array.isArray(data.output) ? data.output : [],
          error: data.error ? String(data.error) : null,
        })
      }

      worker.onerror = (event) => {
        finish({
          timedOut: false,
          results: [],
          output: [],
          error: event?.message ? String(event.message) : 'Sandbox worker error',
        })
      }

      worker.postMessage({ code, tests })
    })
  }
}

export const runCode = createSandboxRunner()

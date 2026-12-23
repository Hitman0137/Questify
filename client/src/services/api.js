import axios from 'axios'

const TOKEN_KEY = 'questify_token'
export const SESSION_ENDED_KEY = 'questify_session_ended'
const COLD_START_DELAY_MS = 4000

const rawBaseURL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '')
const baseURL = String(rawBaseURL).trim().replace(/\/+$/, '')

const api = axios.create({
  baseURL,
  timeout: 65000,
})

let pendingCount = 0
let wakeTimer = null
let wakeState = { wakingUp: false, timedOut: false }
const wakeListeners = new Set()

function emitWakeState(nextState) {
  wakeState = nextState
  for (const listener of wakeListeners) {
    listener(wakeState)
  }
}

function startPendingRequest() {
  pendingCount += 1
  if (pendingCount === 1 && !wakeTimer) {
    wakeTimer = setTimeout(() => {
      wakeTimer = null
      if (pendingCount > 0) {
        emitWakeState({ wakingUp: true, timedOut: false })
      }
    }, COLD_START_DELAY_MS)
  }
}

function finishPendingRequest({ timedOut = false } = {}) {
  pendingCount = Math.max(0, pendingCount - 1)
  if (pendingCount === 0) {
    if (wakeTimer) {
      clearTimeout(wakeTimer)
      wakeTimer = null
    }
    if (timedOut) {
      emitWakeState({ wakingUp: false, timedOut: true })
    } else if (wakeState.wakingUp || wakeState.timedOut) {
      emitWakeState({ wakingUp: false, timedOut: false })
    }
  }
}

export function subscribeServerWake(listener) {
  wakeListeners.add(listener)
  listener(wakeState)
  return () => {
    wakeListeners.delete(listener)
  }
}

export function pingHealth() {
  return api.get('/health').catch(() => null)
}

api.interceptors.request.use(
  (config) => {
    startPendingRequest()
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    finishPendingRequest()
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  (response) => {
    finishPendingRequest()
    return response
  },
  (error) => {
    const isTimeout =
      error?.code === 'ECONNABORTED' ||
      error?.code === 'ERR_NETWORK' ||
      !error?.response
    finishPendingRequest({ timedOut: isTimeout })

    const requestPath = (error.config?.url || '').split('?')[0]
    const isPublicAuthRequest =
      requestPath.endsWith('/auth/login') || requestPath.endsWith('/auth/register')

    if (!isPublicAuthRequest) {
      const status = error.response?.status
      const errorCode = error.response?.data?.error?.code
      const isProtectedAuthFailure =
        (status === 401 && errorCode === 'UNAUTHORIZED') ||
        (status === 403 && errorCode === 'ACCOUNT_DISABLED')

      if (isProtectedAuthFailure) {
        localStorage.removeItem(TOKEN_KEY)
        sessionStorage.setItem(SESSION_ENDED_KEY, '1')
        window.dispatchEvent(new Event('questify:auth-cleared'))
      }
    }

    return Promise.reject(error)
  }
)

export default api

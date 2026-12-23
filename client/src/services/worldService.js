import api from './api'

const CACHE_TTL_MS = 30_000
let worldsCache = null
let worldsCacheAt = 0
let worldsInFlight = null

export function invalidateWorldsCache() {
  worldsCache = null
  worldsCacheAt = 0
  worldsInFlight = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('questify:auth-cleared', invalidateWorldsCache)
}

export async function getWorlds({ force = false } = {}) {
  const now = Date.now()
  if (!force && worldsCache && now - worldsCacheAt < CACHE_TTL_MS) {
    return worldsCache
  }
  if (!force && worldsInFlight) {
    return worldsInFlight
  }

  worldsInFlight = api
    .get('/worlds')
    .then((response) => {
      worldsCache = response.data.data
      worldsCacheAt = Date.now()
      return worldsCache
    })
    .finally(() => {
      worldsInFlight = null
    })

  return worldsInFlight
}

export const MAX_BATTLE_LIVES = 3

export function createInitialBattleState() {
  return {
    lives: MAX_BATTLE_LIVES,
    maxLives: MAX_BATTLE_LIVES,
    attempts: 0,
    status: 'active',
    defeated: false,
    alreadyFinal: false,
    serverNote: '',
    reward: null,
  }
}

export function isBattleFinished(state) {
  if (!state || typeof state !== 'object') return false
  if (state.status === 'cleared' || state.status === 'defeated') return true
  if (Boolean(state.alreadyFinal) || Boolean(state.defeated)) return true
  if (Number.isInteger(state.lives) && state.lives <= 0) return true
  return false
}

export function isBattleCleared(state) {
  if (!state || typeof state !== 'object') return false
  if (state.defeated || state.status === 'defeated') return false
  return state.status === 'cleared' || Boolean(state.alreadyFinal)
}

export function applyBattleStartResponse(prevState, data) {
  if (!data || typeof data !== 'object') return prevState
  const lives = Number.isInteger(data.lives)
    ? Math.max(0, Math.min(MAX_BATTLE_LIVES, data.lives))
    : prevState.lives
  const attempts = Number.isInteger(data.attempts) ? data.attempts : prevState.attempts
  const status = typeof data.status === 'string' ? data.status : prevState.status
  const defeated = Boolean(data.defeated || status === 'defeated')
  const alreadyFinal = Boolean(data.alreadyFinal)
  return {
    ...prevState,
    lives,
    attempts,
    status,
    defeated,
    alreadyFinal,
    serverNote: '',
    reward: status === 'active' ? null : prevState.reward,
  }
}

export function applyBattleAttackResponse(prevState, data) {
  if (!data || typeof data !== 'object') return prevState
  const lives = Number.isInteger(data.lives)
    ? Math.max(0, Math.min(MAX_BATTLE_LIVES, data.lives))
    : prevState.lives
  const attempts = Number.isInteger(data.attempts) ? data.attempts : prevState.attempts
  const status = typeof data.status === 'string' ? data.status : prevState.status
  const defeated = Boolean(data.defeated || status === 'defeated')
  const alreadyFinal = Boolean(data.alreadyFinal)
  const reward = data.reward && typeof data.reward === 'object'
    ? data.reward
    : status === 'cleared'
      ? prevState.reward
      : null
  return {
    ...prevState,
    lives,
    attempts,
    status,
    defeated,
    alreadyFinal,
    serverNote: '',
    reward,
  }
}

export function applyBattleAttackFailure(prevState, message = 'Could not sync battle result with server; hearts unchanged.') {
  return {
    ...prevState,
    serverNote: message,
  }
}

export function shouldSyncBattleMode(mode) {
  return mode === 'attack'
}

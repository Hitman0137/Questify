export const MAX_BATTLE_LIVES = 3

export function createInitialBattleState() {
  return {
    lives: MAX_BATTLE_LIVES,
    maxLives: MAX_BATTLE_LIVES,
    attempts: 0,
    status: 'active',
    defeated: false,
    serverNote: '',
    reward: null,
  }
}

export function applyBattleStartResponse(prevState, data) {
  if (!data || typeof data !== 'object') return prevState
  const lives = Number.isInteger(data.lives)
    ? Math.max(0, Math.min(MAX_BATTLE_LIVES, data.lives))
    : prevState.lives
  const attempts = Number.isInteger(data.attempts) ? data.attempts : prevState.attempts
  const status = typeof data.status === 'string' ? data.status : prevState.status
  return {
    ...prevState,
    lives,
    attempts,
    status,
    defeated: status === 'defeated',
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

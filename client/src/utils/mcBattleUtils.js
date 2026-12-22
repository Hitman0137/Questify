import { isBattleFinished, MAX_BATTLE_LIVES } from './battleSessionUtils.js'

export function isMcPlayMode(playData) {
  return playData?.battleMode === 'mc'
}

export function createInitialMcState() {
  return {
    lives: MAX_BATTLE_LIVES,
    maxLives: MAX_BATTLE_LIVES,
    attempts: 0,
    status: 'active',
    defeated: false,
    alreadyFinal: false,
    currentIndex: 0,
    totalQuestions: 0,
    question: null,
    feedback: '',
    serverNote: '',
    reward: null,
  }
}

export function canSubmitMcAnswer(mcState, selectedChoice) {
  if (isBattleFinished(mcState)) return false
  if (mcState.status !== 'active' || !mcState.question) return false
  return Number.isInteger(selectedChoice) && selectedChoice >= 0
}

export function applyMcBattleResponse(prevState, data) {
  if (!data || typeof data !== 'object') return prevState
  const lives = Number.isInteger(data.lives)
    ? Math.max(0, Math.min(MAX_BATTLE_LIVES, data.lives))
    : prevState.lives
  const attempts = Number.isInteger(data.attempts) ? data.attempts : prevState.attempts
  const status = typeof data.status === 'string' ? data.status : prevState.status
  const defeated = Boolean(data.defeated || status === 'defeated')
  const alreadyFinal = Boolean(data.alreadyFinal)
  const totalQuestions = Number.isInteger(data.totalQuestions) && data.totalQuestions >= 0
    ? data.totalQuestions
    : prevState.totalQuestions
  const currentIndex = Number.isInteger(data.currentIndex) && data.currentIndex >= 0
    ? data.currentIndex
    : prevState.currentIndex
  const question = data.question !== undefined ? data.question : prevState.question
  const reward = data.reward && typeof data.reward === 'object'
    ? data.reward
    : status === 'cleared'
      ? prevState.reward
      : null

  let feedback = ''
  if (data.correct === true) {
    feedback = status === 'cleared' ? 'Quest cleared!' : 'Correct! Next question.'
  } else if (data.correct === false) {
    feedback = 'Wrong answer! You lost 1 heart.'
  }

  return {
    ...prevState,
    lives,
    attempts,
    status,
    defeated,
    alreadyFinal,
    currentIndex,
    totalQuestions,
    question,
    feedback,
    serverNote: '',
    reward,
  }
}

export function applyMcBattleError(prevState, message = 'Could not sync answer with server; hearts unchanged.') {
  return {
    ...prevState,
    serverNote: message,
  }
}

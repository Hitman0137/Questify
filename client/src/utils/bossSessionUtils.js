import { isBattleFinished, MAX_BATTLE_LIVES } from './battleSessionUtils.js'

export const TOTAL_BOSS_PHASES = 3

export function createInitialBossState() {
  return {
    lives: MAX_BATTLE_LIVES,
    maxLives: MAX_BATTLE_LIVES,
    attempts: 0,
    status: 'active',
    defeated: false,
    alreadyFinal: false,
    phase: 1,
    bossHp: TOTAL_BOSS_PHASES,
    maxBossHp: TOTAL_BOSS_PHASES,
    question: null,
    feedback: '',
    serverNote: '',
    reward: null,
  }
}

export function shouldUseBossMode(mission) {
  return Boolean(mission?.isBoss)
}

export function canSubmitBossAnswer(bossState, selectedChoice, isMcBoss = false) {
  if (isBattleFinished(bossState)) return false
  if (bossState.status !== 'active') return false
  const maxMcPhase = isMcBoss ? TOTAL_BOSS_PHASES : 2
  if (bossState.phase < 1 || bossState.phase > maxMcPhase) return false
  return Number.isInteger(selectedChoice) && selectedChoice >= 0
}

export function applyBossSessionResponse(prevState, data) {
  if (!data || typeof data !== 'object') return prevState
  const lives = Number.isInteger(data.lives)
    ? Math.max(0, Math.min(MAX_BATTLE_LIVES, data.lives))
    : prevState.lives
  const attempts = Number.isInteger(data.attempts) ? data.attempts : prevState.attempts
  const status = typeof data.status === 'string' ? data.status : prevState.status
  const defeated = Boolean(data.defeated || status === 'defeated')
  const alreadyFinal = Boolean(data.alreadyFinal)
  const phase = Number.isInteger(data.phase)
    ? Math.max(1, Math.min(TOTAL_BOSS_PHASES, data.phase))
    : prevState.phase
  const maxBossHp = Number.isInteger(data.maxBossHp) && data.maxBossHp > 0
    ? data.maxBossHp
    : prevState.maxBossHp
  const bossHp = status === 'cleared'
    ? 0
    : Number.isInteger(data.bossHp)
      ? Math.max(1, Math.min(maxBossHp, data.bossHp))
      : Math.max(1, prevState.bossHp)
  const question = data.question !== undefined ? data.question : prevState.question
  const reward = data.reward && typeof data.reward === 'object'
    ? data.reward
    : status === 'cleared'
      ? prevState.reward
      : null

  let feedback = ''
  if (data.correct === true) {
    feedback = 'Direct hit! Boss phase cleared.'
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
    phase,
    bossHp,
    maxBossHp,
    question,
    feedback,
    serverNote: '',
    reward,
  }
}

export function applyBossError(prevState, message = 'Could not sync boss battle with server; hearts unchanged.') {
  return {
    ...prevState,
    serverNote: message,
  }
}

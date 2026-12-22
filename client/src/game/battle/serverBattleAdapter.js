import { isBattleCleared, isBattleFinished } from '../../utils/battleSessionUtils.js'

/**
 * Compute enemy HP and maxHP from server battle state.
 * - MC: (required - correct) / required, min 1 until cleared
 * - Boss: remaining phases (bossHp / maxBossHp), min 1 until cleared
 * - Code quest: 100/100 until cleared
 * Enemy HP is 0 ONLY when status is "cleared" (or alreadyFinal without defeat).
 */
export function computeEnemyHpFromBattle({ mode = 'code', battleState = null, isBoss = false } = {}) {
  const cleared = isBattleCleared(battleState)

  if (isBoss) {
    const maxHp =
      Number.isInteger(battleState?.maxBossHp) && battleState.maxBossHp > 0
        ? battleState.maxBossHp
        : 3
    const hp = cleared
      ? 0
      : Number.isInteger(battleState?.bossHp)
        ? Math.max(1, Math.min(maxHp, battleState.bossHp))
        : maxHp
    return { hp, maxHp, cleared }
  }

  if (mode === 'mc') {
    const required =
      Number.isInteger(battleState?.totalQuestions) && battleState.totalQuestions > 0
        ? battleState.totalQuestions
        : 1
    const correct =
      Number.isInteger(battleState?.currentIndex) && battleState.currentIndex >= 0
        ? battleState.currentIndex
        : 0
    const hp = cleared ? 0 : Math.max(1, required - correct)
    return { hp, maxHp: required, cleared }
  }

  return {
    hp: cleared ? 0 : 100,
    maxHp: 100,
    cleared,
  }
}

/**
 * Map a server battle response into pure scene events.
 * Never produces hit/attack events when alreadyFinal or battle was already finished.
 */
export function mapServerResponseToSceneEvents({
  mode = 'code',
  isBoss = false,
  prevState = null,
  nextState = null,
  response = null,
} = {}) {
  const { hp: enemyHp, maxHp: enemyMaxHp, cleared } = computeEnemyHpFromBattle({
    mode,
    battleState: nextState,
    isBoss,
  })
  const lives = Number.isInteger(nextState?.lives) ? nextState.lives : 3
  const maxLives = Number.isInteger(nextState?.maxLives) ? nextState.maxLives : 3
  const defeated = Boolean(nextState?.defeated || (Number.isInteger(lives) && lives <= 0))

  const base = {
    enemyHp,
    enemyMaxHp,
    lives,
    maxLives,
    defeated,
    cleared,
    events: [],
  }

  if (!response || typeof response !== 'object') {
    return base
  }

  // Restarting from defeated -> active
  if (prevState?.defeated && nextState?.status === 'active' && !defeated) {
    return {
      ...base,
      events: [{ type: 'RESET', lives, maxLives }],
    }
  }

  // Ignore attack/hit events if already final or previously finished
  if (response.alreadyFinal || isBattleFinished(prevState)) {
    const events = []
    if (cleared && !isBattleCleared(prevState)) {
      events.push({ type: 'ENEMY_DOWN' })
    } else if (defeated && !prevState?.defeated) {
      events.push({ type: 'HERO_DOWN' })
    }
    return { ...base, events }
  }

  const isCodePass =
    mode === 'code' &&
    Number.isInteger(response.passedCount) &&
    Number.isInteger(response.total) &&
    response.total > 0 &&
    response.passedCount === response.total

  const isCodeFail =
    mode === 'code' &&
    Number.isInteger(response.passedCount) &&
    Number.isInteger(response.total) &&
    response.passedCount < response.total

  if (response.correct === true || isCodePass || (cleared && !isBattleCleared(prevState))) {
    return {
      ...base,
      events: [{ type: 'HERO_ATTACK', cleared }],
    }
  }

  if (response.correct === false || isCodeFail) {
    return {
      ...base,
      events: [{ type: 'ENEMY_ATTACK', defeated }],
    }
  }

  return base
}

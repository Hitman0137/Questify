import { isBattleCleared, isBattleFinished } from '../../utils/battleSessionUtils.js'

/**
 * Compute wave progress (current 1-based enemy index and total enemies) from server state.
 * - MC: N = totalQuestions (required correct answers). Reloading at 3 of 6 starts at enemy 4.
 * - Boss: 1 boss enemy.
 * - Code quest: 1 enemy.
 */
export function computeWaveProgress({ mode = 'code', battleState = null, isBoss = false } = {}) {
  const cleared = isBattleCleared(battleState)

  if (isBoss || mode !== 'mc') {
    return {
      currentEnemyIndex: 1,
      totalEnemies: 1,
      clearedCount: cleared ? 1 : 0,
      cleared,
    }
  }

  const totalEnemies =
    Number.isInteger(battleState?.totalQuestions) && battleState.totalQuestions > 0
      ? battleState.totalQuestions
      : 1
  const correct =
    Number.isInteger(battleState?.currentIndex) && battleState.currentIndex >= 0
      ? Math.min(totalEnemies, battleState.currentIndex)
      : 0
  const currentEnemyIndex = cleared
    ? totalEnemies
    : Math.min(totalEnemies, correct + 1)

  return {
    currentEnemyIndex,
    totalEnemies,
    clearedCount: correct,
    cleared,
  }
}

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
  special = false,
} = {}) {
  const { hp: enemyHp, maxHp: enemyMaxHp, cleared } = computeEnemyHpFromBattle({
    mode,
    battleState: nextState,
    isBoss,
  })
  const wave = computeWaveProgress({ mode, battleState: nextState, isBoss })
  const lives = Number.isInteger(nextState?.lives) ? nextState.lives : 3
  const maxLives = Number.isInteger(nextState?.maxLives) ? nextState.maxLives : 3
  const defeated = Boolean(nextState?.defeated || (Number.isInteger(lives) && lives <= 0))

  const base = {
    enemyHp,
    enemyMaxHp,
    waveIndex: wave.currentEnemyIndex,
    totalWaves: wave.totalEnemies,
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
      events: [
        {
          type: 'RESET',
          lives,
          maxLives,
          waveIndex: wave.currentEnemyIndex,
          totalWaves: wave.totalEnemies,
          enemyHp,
          enemyMaxHp,
        },
      ],
    }
  }

  // Ignore attack/hit events if already final or previously finished
  if (response.alreadyFinal || isBattleFinished(prevState)) {
    const events = []
    if (cleared && !isBattleCleared(prevState)) {
      events.push({ type: 'ENEMY_DOWN' }, { type: 'CLEARED' })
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
    const events = [{ type: 'HERO_ATTACK', cleared, isBoss, special: Boolean(special) }]
    if (isBoss && !cleared) {
      events.push({ type: 'BOSS_DAMAGE', bossHp: enemyHp, maxBossHp: enemyMaxHp })
    }
    if (cleared) {
      events.push({ type: 'ENEMY_DIES' }, { type: 'CLEARED' })
    } else if (mode === 'mc' && !isBoss) {
      events.push(
        { type: 'ENEMY_DIES' },
        {
          type: 'ADVANCE_ENEMY',
          nextEnemyIndex: wave.currentEnemyIndex,
          totalEnemies: wave.totalEnemies,
        }
      )
    }
    return { ...base, events }
  }

  if (response.correct === false || isCodeFail) {
    const events = [
      { type: 'ENEMY_ATTACK', defeated, isBoss },
      { type: 'HEART_LOST', lives, maxLives },
    ]
    if (defeated) {
      events.push({ type: 'HERO_DOWN' })
    }
    return { ...base, events }
  }

  return base
}

/**
 * Create a server-backed outcome provider for WaveBattleStage.
 * Never decides correctness or rewards locally; delegates to the caller's server request.
 */
export function createServerOutcomeProvider({
  requestOutcome,
  mode = 'mc',
  isBoss = false,
  getState = () => null,
  applyResponse = (prev, data) => data || prev,
  onEvents = null,
} = {}) {
  return {
    async requestAttackOutcome(questIndex, payload = {}) {
      if (typeof requestOutcome !== 'function') {
        return { correct: false, ignored: true, events: [] }
      }
      const prevState = getState()
      if (isBattleFinished(prevState)) {
        return { correct: false, ignored: true, alreadyFinal: true, events: [] }
      }
      const response = await requestOutcome(payload, { questIndex })
      const nextState = applyResponse(prevState, response)
      const mapped = mapServerResponseToSceneEvents({
        mode,
        isBoss,
        prevState,
        nextState,
        response,
        special: Boolean(payload?.special),
      })
      onEvents?.(mapped, { prevState, nextState, response })
      return {
        ...mapped,
        response,
        correct:
          response?.correct === true ||
          mapped.events.some((ev) => ev.type === 'HERO_ATTACK'),
      }
    },
    clear() {
      // Server owns persistent state; nothing to clear locally.
    },
  }
}

/**
 * Pure event-queue helpers for BattleScene so rapid responses never overwrite or drop animations.
 */
export function createBattleEventQueue() {
  return {
    items: [],
    lastId: null,
  }
}

export function enqueueBattleEvent(queueState, battleEvent) {
  const state = queueState || createBattleEventQueue()
  if (!battleEvent || typeof battleEvent !== 'object') return state
  const events = Array.isArray(battleEvent.events) ? battleEvent.events : []
  if (events.length === 0) return state
  if (battleEvent.id !== undefined && battleEvent.id === state.lastId) {
    return state
  }
  const hasResetOrSync = events.some((e) => e?.type === 'SYNC' || e?.type === 'RESET')
  const nextItems = hasResetOrSync
    ? [{ id: battleEvent.id ?? null, events }]
    : [...state.items, { id: battleEvent.id ?? null, events }]
  return {
    items: nextItems,
    lastId: battleEvent.id ?? state.lastId,
  }
}

export function shiftBattleEvent(queueState) {
  const state = queueState || createBattleEventQueue()
  if (state.items.length === 0) {
    return { next: null, queue: state }
  }
  const [next, ...rest] = state.items
  return {
    next,
    queue: {
      ...state,
      items: rest,
    },
  }
}

export function shouldEmitSyncOnMount(syncedQuestId, currentQuestId) {
  if (!currentQuestId) return false
  return syncedQuestId !== currentQuestId
}

export function getQuestionDisplayState({
  currentQuestion = null,
  pendingQuestion = null,
  animatingAdvance = false,
} = {}) {
  if (animatingAdvance) {
    return currentQuestion
  }
  return pendingQuestion !== undefined && pendingQuestion !== null ? pendingQuestion : currentQuestion
}

export function areStageWorldConfigsEqual(a, b) {
  if (a === b) return true
  if (!a && !b) return true
  if (!a || !b) return false
  return (
    a.worldNumber === b.worldNumber &&
    a.themeId === b.themeId &&
    a.heroName === b.heroName &&
    a.bossName === b.bossName
  )
}

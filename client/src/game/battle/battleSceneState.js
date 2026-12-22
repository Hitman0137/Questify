export const DEFAULT_HERO_LIVES = 3
export const DEFAULT_ENEMY_HP = 100
export const ENEMY_HIT_DAMAGE = 35

export const HERO_ATTACK_DURATION = 0.28
export const ENEMY_HIT_DURATION = 0.32
export const ENEMY_ATTACK_DURATION = 0.28
export const HERO_HURT_DURATION = 0.32

function clampLives(value, maxLives) {
  if (!Number.isFinite(value)) return maxLives
  return Math.max(0, Math.min(maxLives, Math.round(value)))
}

export function createBattleSceneState({
  lives = DEFAULT_HERO_LIVES,
  maxLives = DEFAULT_HERO_LIVES,
  enemyMaxHp = DEFAULT_ENEMY_HP,
  defeated = false,
  cleared = false,
} = {}) {
  const safeMaxLives = Number.isFinite(maxLives) && maxLives > 0 ? Math.round(maxLives) : DEFAULT_HERO_LIVES
  const safeLives = defeated ? 0 : clampLives(lives, safeMaxLives)
  const safeEnemyMax = Number.isFinite(enemyMaxHp) && enemyMaxHp > 0 ? Math.round(enemyMaxHp) : DEFAULT_ENEMY_HP
  const isDefeated = Boolean(defeated || safeLives <= 0)
  const isCleared = Boolean(cleared && !isDefeated)

  return {
    heroHp: safeLives,
    heroMaxHp: safeMaxLives,
    enemyHp: isCleared ? 0 : safeEnemyMax,
    enemyMaxHp: safeEnemyMax,
    phase: isDefeated ? 'defeated' : isCleared ? 'cleared' : 'idle',
    phaseTimer: 0,
    pendingOutcome: null,
    defeated: isDefeated,
    cleared: isCleared,
    elapsed: 0,
  }
}

export function reduce(sceneState, event) {
  const state = sceneState || createBattleSceneState()
  if (!event || typeof event !== 'object' || typeof event.type !== 'string') {
    return state
  }

  switch (event.type) {
    case 'SYNC_LIVES': {
      const nextMax =
        Number.isFinite(event.maxLives) && event.maxLives > 0
          ? Math.round(event.maxLives)
          : state.heroMaxHp
      const nextHp = clampLives(event.lives, nextMax)
      const isDefeated = Boolean(event.defeated || nextHp <= 0)
      const isCleared = Boolean(event.cleared && !isDefeated)
      const nextPhase = isDefeated
        ? 'defeated'
        : isCleared
          ? state.phaseTimer > 0
            ? state.phase
            : 'cleared'
          : state.phase === 'defeated' || state.phase === 'cleared'
            ? 'idle'
            : state.phase
      return {
        ...state,
        heroHp: isDefeated ? 0 : nextHp,
        heroMaxHp: nextMax,
        enemyHp: isCleared ? 0 : state.cleared ? state.enemyMaxHp : state.enemyHp,
        defeated: isDefeated,
        cleared: isCleared,
        phase: nextPhase,
        phaseTimer: isDefeated ? 0 : state.phaseTimer,
        pendingOutcome: isDefeated ? null : state.pendingOutcome,
      }
    }

    case 'ATTACK_RESULT': {
      if (state.defeated || state.cleared) {
        return state
      }
      return {
        ...state,
        phase: 'hero_attack',
        phaseTimer: HERO_ATTACK_DURATION,
        pendingOutcome: event.allPassed ? 'hit' : 'counter',
      }
    }

    case 'DEFEATED': {
      return {
        ...state,
        heroHp: 0,
        defeated: true,
        cleared: false,
        phase: 'defeated',
        phaseTimer: 0,
        pendingOutcome: null,
      }
    }

    case 'RESET': {
      const nextMax =
        Number.isFinite(event.maxLives) && event.maxLives > 0
          ? Math.round(event.maxLives)
          : state.heroMaxHp
      const nextLives = Number.isFinite(event.lives) ? event.lives : nextMax
      return createBattleSceneState({
        lives: nextLives,
        maxLives: nextMax,
        enemyMaxHp: state.enemyMaxHp,
        defeated: false,
        cleared: false,
      })
    }

    case 'TICK': {
      const dt = Number.isFinite(event.dt) && event.dt > 0 ? event.dt : 0
      const nextElapsed = state.elapsed + dt

      if (state.phaseTimer <= 0) {
        return {
          ...state,
          elapsed: nextElapsed,
        }
      }

      const remaining = state.phaseTimer - dt
      if (remaining > 0) {
        return {
          ...state,
          elapsed: nextElapsed,
          phaseTimer: remaining,
        }
      }

      if (state.phase === 'hero_attack') {
        if (state.pendingOutcome === 'hit') {
          return {
            ...state,
            elapsed: nextElapsed,
            phase: 'enemy_hit',
            phaseTimer: ENEMY_HIT_DURATION,
            pendingOutcome: null,
            enemyHp: Math.max(0, state.enemyHp - ENEMY_HIT_DAMAGE),
          }
        }
        return {
          ...state,
          elapsed: nextElapsed,
          phase: 'enemy_attack',
          phaseTimer: ENEMY_ATTACK_DURATION,
          pendingOutcome: null,
        }
      }

      if (state.phase === 'enemy_attack') {
        return {
          ...state,
          elapsed: nextElapsed,
          phase: 'hero_hurt',
          phaseTimer: HERO_HURT_DURATION,
        }
      }

      return {
        ...state,
        elapsed: nextElapsed,
        enemyHp: state.cleared ? 0 : state.enemyHp,
        phase: state.defeated ? 'defeated' : state.cleared ? 'cleared' : 'idle',
        phaseTimer: 0,
        pendingOutcome: null,
      }
    }

    default:
      return state
  }
}

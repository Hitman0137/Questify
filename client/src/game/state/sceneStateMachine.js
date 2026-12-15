export const SCENE_STATES = Object.freeze([
  'boot',
  'world-map',
  'battle',
  'special-question',
  'boss',
  'result',
])

export const VALID_TRANSITIONS = Object.freeze({
  boot: ['world-map'],
  'world-map': ['battle', 'boss'],
  battle: ['special-question', 'result', 'world-map'],
  'special-question': ['battle', 'boss'],
  boss: ['special-question', 'result', 'world-map'],
  result: ['world-map', 'battle', 'boss'],
})

/**
 * Pure scene state machine with enter/exit hooks and zero game rules.
 */
export function createSceneStateMachine(initialState = 'boot', hooks = {}) {
  if (!SCENE_STATES.includes(initialState)) {
    throw new Error(`Unknown initial scene state: ${initialState}`)
  }

  let currentState = initialState
  let previousState = null

  const canTransition = (nextState) => {
    const allowed = VALID_TRANSITIONS[currentState] || []
    return allowed.includes(nextState)
  }

  const transition = (nextState, payload = null) => {
    if (!SCENE_STATES.includes(nextState)) {
      return { ok: false, state: currentState, error: `Unknown state: ${nextState}` }
    }
    if (!canTransition(nextState)) {
      return {
        ok: false,
        state: currentState,
        error: `Invalid transition: ${currentState} -> ${nextState}`,
      }
    }
    hooks[currentState]?.onExit?.({ from: currentState, to: nextState, payload })
    previousState = currentState
    currentState = nextState
    hooks[currentState]?.onEnter?.({ from: previousState, to: currentState, payload })
    return { ok: true, state: currentState, previousState }
  }

  return {
    get state() {
      return currentState
    },
    get previousState() {
      return previousState
    },
    canTransition,
    transition,
  }
}

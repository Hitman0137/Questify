export function canSubmitTypedAnswers(blankAnswers) {
  if (!Array.isArray(blankAnswers) || blankAnswers.length === 0) return false
  return blankAnswers.every(
    (group) =>
      Array.isArray(group) &&
      group.length > 0 &&
      group.every((val) => typeof val === 'string' && val.trim().length > 0)
  )
}

export function shouldSubmitTypedOnKey(key, blankAnswers) {
  return key === 'Enter' && canSubmitTypedAnswers(blankAnswers)
}

export function parseBlankTemplate(template) {
  if (typeof template !== 'string' || template.length === 0) {
    return []
  }

  const parts = template.split('___')
  const segments = []
  parts.forEach((text, idx) => {
    if (text.length > 0) {
      segments.push({ type: 'text', value: text })
    }
    if (idx < parts.length - 1) {
      segments.push({ type: 'blank', blankIndex: idx })
    }
  })

  return segments
}

export function insertSpacesAtSelection(value, selectionStart, selectionEnd, spaces = '  ') {
  const safeValue = typeof value === 'string' ? value : ''
  const start = Number.isInteger(selectionStart) && selectionStart >= 0
    ? Math.min(selectionStart, safeValue.length)
    : safeValue.length
  const end = Number.isInteger(selectionEnd) && selectionEnd >= start
    ? Math.min(selectionEnd, safeValue.length)
    : start

  const nextValue = `${safeValue.slice(0, start)}${spaces}${safeValue.slice(end)}`
  const nextCursor = start + spaces.length
  return {
    value: nextValue,
    selectionStart: nextCursor,
    selectionEnd: nextCursor,
  }
}

function normalizeViewed(viewed, cardCount) {
  if (!Array.isArray(viewed) || cardCount <= 0) return []
  const set = new Set(
    viewed.filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < cardCount)
  )
  return Array.from(set).sort((a, b) => a - b)
}

export function createGuideState(cardCount, initialProgress = {}) {
  const safeCount = Number.isInteger(cardCount) && cardCount > 0 ? cardCount : 0
  const viewedCards = normalizeViewed(initialProgress?.viewedCards, safeCount)
  const skipped = Boolean(initialProgress?.skipped)
  const completedGuide = safeCount > 0 && viewedCards.length >= safeCount

  return {
    activeIndex: 0,
    viewedCards,
    skipped,
    completedGuide,
    hasActed: false,
  }
}

export function goToGuideCard(state, targetIndex, cardCount) {
  const safeCount = Number.isInteger(cardCount) && cardCount > 0 ? cardCount : 0
  if (safeCount === 0) return state

  const clamped = Math.max(0, Math.min(targetIndex, safeCount - 1))
  const viewedSet = new Set(normalizeViewed(state.viewedCards, safeCount))
  viewedSet.add(state.activeIndex)
  viewedSet.add(clamped)
  const viewedCards = Array.from(viewedSet).sort((a, b) => a - b)

  return {
    ...state,
    activeIndex: clamped,
    viewedCards,
    completedGuide: viewedCards.length >= safeCount,
    hasActed: true,
  }
}

export function markGuideSkipped(state, cardCount) {
  const safeCount = Number.isInteger(cardCount) && cardCount > 0 ? cardCount : 0
  const viewedCards = normalizeViewed(state.viewedCards, safeCount)
  return {
    ...state,
    viewedCards,
    skipped: true,
    completedGuide: safeCount > 0 && viewedCards.length >= safeCount,
    hasActed: true,
  }
}

export function createGuideProgressPoster(postFn, delayMs = 300) {
  let timerId = null

  return {
    schedule(payload) {
      if (timerId !== null) {
        clearTimeout(timerId)
      }
      timerId = setTimeout(() => {
        timerId = null
        Promise.resolve()
          .then(() => postFn(payload))
          .catch(() => {
            // Guide progress sync failures never block the learner
          })
      }, delayMs)
    },
    cancel() {
      if (timerId !== null) {
        clearTimeout(timerId)
        timerId = null
      }
    },
  }
}

export function formatTestCaseSummary(tc) {
  if (!tc || typeof tc !== 'object') return 'Test case'
  if (tc.type === 'call') {
    const argsText = Array.isArray(tc.args) ? tc.args.map((a) => JSON.stringify(a)).join(', ') : ''
    return `${tc.fn}(${argsText}) === ${JSON.stringify(tc.expected)}`
  }
  if (tc.type === 'variable') {
    return `${tc.name} === ${JSON.stringify(tc.expected)}`
  }
  if (tc.type === 'output') {
    const lines = Array.isArray(tc.expected) ? tc.expected.join(' | ') : String(tc.expected ?? '')
    return `console.log -> ${lines}`
  }
  return 'Test case'
}

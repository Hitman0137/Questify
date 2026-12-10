import { classifyMissionError } from './missionUtils.js'

export function classifyQuizError(error) {
  if (error && typeof error === 'object' && error.response) {
    const code = error.response.data?.error?.code
    if (code === 'QUIZ_NOT_AVAILABLE') {
      return { kind: 'notAvailable' }
    }
  }

  return classifyMissionError(error)
}

export function buildSubmitPayload(answersMap) {
  if (!answersMap || typeof answersMap !== 'object') {
    return []
  }

  const entries =
    answersMap instanceof Map
      ? Array.from(answersMap.entries())
      : Object.entries(answersMap)

  const payload = []
  for (const [questionId, selectedIndex] of entries) {
    if (typeof questionId !== 'string' || questionId.trim().length === 0) {
      continue
    }
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0) {
      continue
    }
    payload.push({ questionId, selectedIndex })
  }

  return payload
}

export function countAnswered(questions, answersMap) {
  if (!Array.isArray(questions) || !answersMap || typeof answersMap !== 'object') {
    return 0
  }

  let count = 0
  for (const q of questions) {
    const id = q?.id ?? q?._id
    if (typeof id !== 'string' || id.length === 0) continue
    const val = answersMap instanceof Map ? answersMap.get(id) : answersMap[id]
    if (Number.isInteger(val) && val >= 0) {
      count += 1
    }
  }

  return count
}

export function normalizeCompletion(rawCompletion) {
  if (!rawCompletion || typeof rawCompletion !== 'object' || Array.isArray(rawCompletion)) {
    return null
  }

  if (
    typeof rawCompletion.newlyCompleted !== 'boolean' ||
    typeof rawCompletion.alreadyCompleted !== 'boolean' ||
    !Number.isInteger(rawCompletion.xpAwarded) ||
    rawCompletion.xpAwarded < 0
  ) {
    return null
  }

  let nextMission = null
  const rawNext = rawCompletion.nextMission
  if (
    rawNext &&
    typeof rawNext === 'object' &&
    !Array.isArray(rawNext) &&
    typeof rawNext.id === 'string' &&
    rawNext.id.trim().length > 0
  ) {
    nextMission = {
      id: rawNext.id.trim(),
      slug: typeof rawNext.slug === 'string' ? rawNext.slug : '',
      title: typeof rawNext.title === 'string' ? rawNext.title : '',
      gameName: typeof rawNext.gameName === 'string' ? rawNext.gameName : '',
    }
  }

  return {
    newlyCompleted: rawCompletion.newlyCompleted,
    alreadyCompleted: rawCompletion.alreadyCompleted,
    xpAwarded: rawCompletion.xpAwarded,
    nextMission,
  }
}

export function shouldShowReplayNotice(startData) {
  if (!startData || typeof startData !== 'object' || Array.isArray(startData)) {
    return false
  }
  return startData.alreadyCompleted === true
}

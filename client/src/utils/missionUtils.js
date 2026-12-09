export function classifyMissionError(error) {
  if (!error || typeof error !== 'object') {
    return { kind: 'unknown' }
  }

  if (!error.response) {
    return { kind: 'network' }
  }

  const status = error.response.status
  const code = error.response.data?.error?.code

  if (status === 403 || code === 'QUEST_LOCKED') {
    return { kind: 'locked' }
  }
  if (status === 404 || code === 'NOT_FOUND') {
    return { kind: 'notFound' }
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    return { kind: 'invalid' }
  }

  return { kind: 'unknown' }
}

function resolveMissionStatus(mission) {
  if (!mission || typeof mission !== 'object') {
    return 'locked'
  }

  if (typeof mission.isCompleted === 'boolean' || typeof mission.unlocked === 'boolean') {
    if (mission.isCompleted === true) {
      return 'completed'
    }
    if (mission.unlocked === true) {
      return 'unlocked'
    }
    return 'locked'
  }

  if (mission.status === 'completed' || mission.status === 'unlocked') {
    return mission.status
  }

  return 'locked'
}

export function shapeMissionForDisplay(rawMission) {
  const mission = rawMission && typeof rawMission === 'object' ? rawMission : {}

  const topicTags = Array.isArray(mission.topicTags)
    ? mission.topicTags.filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
    : []

  const lessonSections = Array.isArray(mission.lessonSections)
    ? mission.lessonSections
        .filter((section) => section && typeof section === 'object')
        .map((section, index) => {
          const heading = typeof section.heading === 'string' ? section.heading : `Section ${index + 1}`
          const body = typeof section.body === 'string' ? section.body : ''
          return {
            heading,
            body,
            isOutline: body.trim() === 'OUTLINE',
          }
        })
    : []

  const exercise =
    mission.exercise && typeof mission.exercise === 'object'
      ? {
          prompt: typeof mission.exercise.prompt === 'string' ? mission.exercise.prompt : '',
          starterCode:
            typeof mission.exercise.starterCode === 'string' ? mission.exercise.starterCode : '',
          hint: typeof mission.exercise.hint === 'string' ? mission.exercise.hint : '',
        }
      : null

  const world =
    mission.world && typeof mission.world === 'object'
      ? {
          _id: mission.world._id || '',
          name: typeof mission.world.name === 'string' ? mission.world.name : '',
          gameName: typeof mission.world.gameName === 'string' ? mission.world.gameName : '',
          order: Number.isFinite(mission.world.order) ? mission.world.order : null,
        }
      : null

  return {
    _id: mission._id || '',
    title: typeof mission.title === 'string' ? mission.title : 'Untitled Quest',
    gameName: typeof mission.gameName === 'string' ? mission.gameName : '',
    description: typeof mission.description === 'string' ? mission.description : '',
    order: Number.isFinite(mission.order) ? mission.order : null,
    isBoss: Boolean(mission.isBoss),
    xpReward: Number.isFinite(mission.xpReward) ? mission.xpReward : 0,
    requiredScore: Number.isFinite(mission.requiredScore) ? mission.requiredScore : 0,
    topicTags,
    lessonSections,
    exercise,
    world,
    status: resolveMissionStatus(mission),
  }
}

export function resolveQuestArenaTarget(data) {
  const nextId = data && typeof data === 'object' ? data.nextMissionId : null
  if (typeof nextId === 'string' && nextId.trim().length > 0) {
    return `/missions/${encodeURIComponent(nextId.trim())}`
  }
  return '/learning-path'
}

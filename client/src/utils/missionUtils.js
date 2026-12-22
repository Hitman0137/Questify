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

export function resolveNextQuestChoice(worlds, currentMissionId) {
  if (!Array.isArray(worlds) || worlds.length === 0 || !currentMissionId) {
    return { kind: 'world_map', reason: 'no_next', mission: null, worldOrder: null }
  }

  const targetId = String(currentMissionId).trim()
  if (!targetId) {
    return { kind: 'world_map', reason: 'no_next', mission: null, worldOrder: null }
  }

  const sortedWorlds = [...worlds].sort((a, b) => {
    const ao = Number.isFinite(a?.order) ? a.order : Number.MAX_SAFE_INTEGER
    const bo = Number.isFinite(b?.order) ? b.order : Number.MAX_SAFE_INTEGER
    return ao - bo
  })

  for (const world of sortedWorlds) {
    const rawMissions = Array.isArray(world?.missions) ? world.missions : []
    const missions = [...rawMissions].sort((a, b) => {
      const ao = Number.isFinite(a?.order) ? a.order : Number.MAX_SAFE_INTEGER
      const bo = Number.isFinite(b?.order) ? b.order : Number.MAX_SAFE_INTEGER
      return ao - bo
    })

    const idx = missions.findIndex((m) => m && String(m._id) === targetId)
    if (idx === -1) continue

    const rawWorldOrder = Number.isInteger(world?.order) && world.order >= 1 && world.order <= 5
      ? world.order
      : 1

    if (idx >= missions.length - 1) {
      return { kind: 'world_map', reason: 'last_in_world', mission: null, worldOrder: rawWorldOrder }
    }

    const nextMission = missions[idx + 1]
    const nextStatus = resolveMissionStatus(nextMission)
    if (nextStatus === 'locked' || !nextMission?._id) {
      return {
        kind: 'world_map',
        reason: 'locked_next',
        mission: nextMission || null,
        worldOrder: rawWorldOrder,
      }
    }

    return {
      kind: 'next',
      reason: 'next_unlocked',
      mission: nextMission,
      worldOrder: rawWorldOrder,
      target: `/missions/${encodeURIComponent(String(nextMission._id))}/play`,
    }
  }

  return { kind: 'world_map', reason: 'no_next', mission: null, worldOrder: null }
}

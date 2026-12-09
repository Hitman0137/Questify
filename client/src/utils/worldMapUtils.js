export function getMissionStatus(mission) {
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

export function worldProgress(world) {
  const missions = Array.isArray(world?.missions) ? world.missions : []
  let completed = 0

  for (const mission of missions) {
    if (getMissionStatus(mission) === 'completed') {
      completed += 1
    }
  }

  return { completed, total: missions.length }
}

export function countCompleted(worlds) {
  if (!Array.isArray(worlds)) {
    return 0
  }

  let totalCompleted = 0
  for (const world of worlds) {
    totalCompleted += worldProgress(world).completed
  }
  return totalCompleted
}

export function findCurrentQuest(worlds) {
  if (!Array.isArray(worlds)) {
    return null
  }

  for (const world of worlds) {
    const missions = Array.isArray(world?.missions) ? world.missions : []
    for (const mission of missions) {
      if (getMissionStatus(mission) === 'unlocked') {
        return mission
      }
    }
  }

  return null
}

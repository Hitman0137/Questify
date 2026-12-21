import api from './api'

export async function getMission(id) {
  const response = await api.get(`/missions/${encodeURIComponent(id)}`)
  return response.data.data
}

export async function getPlayMission(id) {
  const response = await api.get(`/missions/${encodeURIComponent(id)}/play`)
  return response.data.data
}

export async function postGuideProgress(id, payload) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/guide`, payload)
  return response.data.data
}

export async function checkMissionBlanks(id, answers) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/blanks/check`, { answers })
  return response.data.data
}

export async function getGuideRecap(id) {
  const response = await api.get(`/missions/${encodeURIComponent(id)}/guide/recap`)
  return response.data.data
}

export async function startBattleSession(id) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/battle/start`)
  return response.data.data
}

export async function postBattleAttack(id, { passedCount, total }) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/battle/attack`, {
    passedCount,
    total,
  })
  return response.data.data
}

export async function postBattleAnswer(id, { choice }) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/battle/answer`, {
    choice,
  })
  return response.data.data
}

export async function getMyProgress() {
  const response = await api.get('/me/progress')
  return response.data.data
}

export async function startBossSession(id) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/boss/start`)
  return response.data.data
}

export async function getBossPhase(id) {
  const response = await api.get(`/missions/${encodeURIComponent(id)}/boss/phase`)
  return response.data.data
}

export async function postBossAnswer(id, { phase, choice }) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/boss/answer`, {
    phase,
    choice,
  })
  return response.data.data
}

export async function postBossCombo(id, { passedCount, total }) {
  const response = await api.post(`/missions/${encodeURIComponent(id)}/boss/combo`, {
    passedCount,
    total,
  })
  return response.data.data
}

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

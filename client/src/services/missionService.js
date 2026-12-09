import api from './api'

export async function getMission(id) {
  const response = await api.get(`/missions/${encodeURIComponent(id)}`)
  return response.data.data
}

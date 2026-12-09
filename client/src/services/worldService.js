import api from './api'

export async function getWorlds() {
  const response = await api.get('/worlds')
  return response.data.data
}

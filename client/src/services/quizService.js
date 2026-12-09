import api from './api'

export async function startQuiz(missionId) {
  const response = await api.post(`/quizzes/${encodeURIComponent(missionId)}/start`)
  return response.data.data
}

export async function submitQuiz(missionId, answers) {
  const response = await api.post(`/quizzes/${encodeURIComponent(missionId)}/submit`, {
    answers,
  })
  return response.data.data
}

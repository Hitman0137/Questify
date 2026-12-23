import api from './api'

export async function login(email, password) {
  const normalizedEmail = email.trim().toLowerCase()
  const response = await api.post('/auth/login', { email: normalizedEmail, password })
  return response.data.data
}

export async function register(username, email, password) {
  const trimmedUsername = username.trim()
  const normalizedEmail = email.trim().toLowerCase()
  const response = await api.post('/auth/register', {
    username: trimmedUsername,
    email: normalizedEmail,
    password,
  })
  return response.data.data
}

export async function updateMyProfile(payload) {
  const response = await api.patch('/me/profile', payload)
  return response.data.data
}

export async function deleteMyAccount({ currentPassword, confirmation }) {
  const response = await api.delete('/me', {
    data: { currentPassword, confirmation },
  })
  return response.data.data
}

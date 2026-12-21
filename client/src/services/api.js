import axios from 'axios'

const TOKEN_KEY = 'questify_token'
export const SESSION_ENDED_KEY = 'questify_session_ended'

const rawBaseURL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '')
const baseURL = String(rawBaseURL).trim().replace(/\/+$/, '')

const api = axios.create({
  baseURL,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestPath = (error.config?.url || '').split('?')[0]
    const isPublicAuthRequest =
      requestPath.endsWith('/auth/login') || requestPath.endsWith('/auth/register')

    if (!isPublicAuthRequest) {
      const status = error.response?.status
      const errorCode = error.response?.data?.error?.code
      const isProtectedAuthFailure =
        (status === 401 && errorCode === 'UNAUTHORIZED') ||
        (status === 403 && errorCode === 'ACCOUNT_DISABLED')

      if (isProtectedAuthFailure) {
        localStorage.removeItem(TOKEN_KEY)
        sessionStorage.setItem(SESSION_ENDED_KEY, '1')
        window.dispatchEvent(new Event('questify:auth-cleared'))
      }
    }

    return Promise.reject(error)
  }
)

export default api

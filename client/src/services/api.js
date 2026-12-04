import axios from 'axios'

const TOKEN_KEY = 'questify_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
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
        window.dispatchEvent(new Event('questify:auth-cleared'))
      }
    }

    return Promise.reject(error)
  }
)

export default api

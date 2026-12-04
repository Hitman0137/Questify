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
    const status = error.response?.status
    const errorCode = error.response?.data?.error?.code

    if (status === 401 || (status === 403 && errorCode === 'ACCOUNT_DISABLED')) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('questify:auth-cleared'))

      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }

    return Promise.reject(error)
  }
)

export default api

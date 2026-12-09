import axios from 'axios'
import { useAdminAuthStore } from '../store/adminAuthStore'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api/v1' : 'http://localhost:5000/api/v1')

export const resolveMediaUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url
  }
  const normalized = url.startsWith('/') ? url : `/${url}`
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '')
    return `${origin}${normalized}`
  }
  return normalized
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = useAdminAuthStore.getState().token || localStorage.getItem('admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url ?? ''
    const isAuthEndpoint = requestUrl.includes('/auth/login')

    if (error.response?.status === 401 && !isAuthEndpoint) {
      useAdminAuthStore.getState().clearAuth()
      if (!window.location.pathname.startsWith('/admin/login')) {
        window.location.href = '/admin/login'
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient

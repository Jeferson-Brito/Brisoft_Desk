import axios from 'axios'
import { shouldIgnoreUnauthorized, useAuthStore } from '@/stores/auth.store'

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
})

http.interceptors.request.use((config) => {
  const auth = useAuthStore()
  config.sessionVersion = auth.sessionVersion
  if (auth.isAuthenticated) auth.recordActivity()
  return config
})

// Interceptor de response: redireciona para login se token expirou
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (['/auth/login', '/auth/sso', '/auth/logout'].includes(error.config?.url) || shouldIgnoreUnauthorized()) {
        return Promise.reject(error)
      }
      const auth = useAuthStore()
      if (!auth.isAuthenticated || error.config?.sessionVersion !== auth.sessionVersion) return Promise.reject(error)
      auth.clearSession()
      import('@/composables/useSocket').then(({ useSocket }) => useSocket().disconnect())
      if (window.location.pathname !== '/login') {
        const destination = `${window.location.pathname}${window.location.search}${window.location.hash}`
        window.location.assign(`/login?redirect=${encodeURIComponent(destination)}`)
      }
    }
    return Promise.reject(error)
  }
)

export default http

import http from './http'

export const authApi = {
  publicConfig: () => http.get('/auth/config'),

  login: (email, password) =>
    http.post('/auth/login', { email, password }),

  exchangeSupabaseSession: (accessToken, companyName = '', name = '') =>
    http.post('/auth/sso', { company_name: companyName, name }, { headers: { Authorization: `Bearer ${accessToken}` } }),

  completeOnboarding: () => http.post('/auth/onboarding/complete'),

  logout: () =>
    http.post('/auth/logout').catch(() => {}),

  me: () =>
    http.get('/auth/me'),

  updateProfile: (payload) =>
    http.put('/auth/profile', payload)
}

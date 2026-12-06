import http from './http'

export const authApi = {
  publicConfig: () => http.get('/auth/config'),

  login: (email, password, termsVersion) =>
    http.post('/auth/login', { email, password, terms_version: termsVersion }),

  exchangeSupabaseSession: (accessToken, payload) =>
    http.post('/auth/sso', payload, { headers: { Authorization: `Bearer ${accessToken}` } }),

  completeOnboarding: () => http.post('/auth/onboarding/complete'),

  logout: () =>
    http.post('/auth/logout').catch(() => {}),

  me: () =>
    http.get('/auth/me'),

  updateProfile: (payload) =>
    http.put('/auth/profile', payload)
}

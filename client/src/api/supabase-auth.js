import { authApi } from '@/api/auth.api'

let clientPromise = null

export async function getSupabaseAuthClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const { data } = await authApi.publicConfig()
      const config = data
      if (!config?.enabled || !config.url || !config.anonKey) {
        throw new Error('Cadastro indisponível até concluir a configuração de segurança do Supabase.')
      }
      const { createClient } = await import('@supabase/supabase-js')
      return createClient(config.url, config.anonKey, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      })
    })().catch((error) => {
      clientPromise = null
      throw error
    })
  }
  return clientPromise
}

export async function getSaasAuthStatus() {
  try {
    const { data } = await authApi.publicConfig()
    return Boolean(data?.enabled)
  } catch {
    return false
  }
}

const googleIntentKey = 'brisoft_google_auth_intent'

export function setGoogleAuthIntent(intent) {
  if (intent) sessionStorage.setItem(googleIntentKey, intent)
  else sessionStorage.removeItem(googleIntentKey)
}

export function takeGoogleAuthIntent() {
  const intent = sessionStorage.getItem(googleIntentKey)
  setGoogleAuthIntent(null)
  return intent === 'google_register' || intent === 'google_login' ? intent : null
}

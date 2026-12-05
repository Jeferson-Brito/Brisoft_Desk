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

export function savePendingCompanyName(name) {
  try {
    const value = String(name || '').trim()
    if (value) localStorage.setItem('brisoft_pending_company_name', value)
  } catch {}
}

export function getPendingCompanyName() {
  try { return localStorage.getItem('brisoft_pending_company_name') || '' } catch { return '' }
}

export function clearPendingCompanyName() {
  try { localStorage.removeItem('brisoft_pending_company_name') } catch {}
}

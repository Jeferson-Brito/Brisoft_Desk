<template>
  <main class="auth-callback-page">
    <section class="auth-callback-card">
      <img :src="logoUrl" alt="Brisoft Desk" />

      <template v-if="state === 'loading'">
        <span class="callback-spinner" aria-hidden="true"></span>
        <h1>Preparando seu espaço</h1>
        <p>Estamos validando sua conta e configurando o acesso com segurança.</p>
      </template>

      <template v-else-if="state === 'needs_company'">
        <h1>Crie o espaço da sua empresa</h1>
        <p>Esse será o ambiente privado da sua equipe no Brisoft Desk.</p>
        <form class="callback-company-form" @submit.prevent="createWorkspace">
          <label for="callbackCompany">Nome da empresa</label>
          <input id="callbackCompany" v-model="companyName" required maxlength="160" autocomplete="organization" placeholder="Ex.: Minha Empresa" />
          <label for="callbackName">Seu nome</label>
          <input id="callbackName" v-model="name" required maxlength="100" autocomplete="name" placeholder="Nome e sobrenome" />
          <p v-if="error" class="callback-error" role="alert">{{ error }}</p>
          <button type="submit" :disabled="loading">{{ loading ? 'Criando espaço…' : 'Criar espaço da empresa' }}</button>
        </form>
      </template>

      <template v-else>
        <div class="callback-error-icon"><i class="ri-shield-keyhole-line"></i></div>
        <h1>Não foi possível concluir o acesso</h1>
        <p class="callback-error" role="alert">{{ error }}</p>
        <RouterLink to="/login">Voltar para o login</RouterLink>
      </template>
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { authApi } from '@/api/auth.api'
import { clearPendingCompanyName, getPendingCompanyName, getSupabaseAuthClient } from '@/api/supabase-auth'
import logoUrl from '@/assets/img/logo_tema_claro.png'

const router = useRouter()
const auth = useAuthStore()
const state = ref('loading')
const loading = ref(false)
const error = ref('')
const companyName = ref(getPendingCompanyName())
const name = ref('')
let supabaseAuth = null
let accessToken = ''

onMounted(async () => {
  try {
    supabaseAuth = await getSupabaseAuthClient()
    const { data, error: sessionError } = await supabaseAuth.auth.getSession()
    if (sessionError || !data?.session?.access_token) throw sessionError || new Error('A sessão do provedor não foi encontrada. Tente entrar novamente.')
    accessToken = data.session.access_token
    name.value = data.session.user.user_metadata?.full_name || data.session.user.user_metadata?.name || ''
    await exchange()
  } catch (err) {
    state.value = 'error'
    error.value = err.response?.data?.error || err.message || 'Não foi possível validar sua conta.'
  }
})

async function exchange() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await authApi.exchangeSupabaseSession(accessToken, companyName.value, name.value)
    if (data.needs_company) {
      if (!companyName.value) companyName.value = ''
      if (!name.value && data.suggested_name) name.value = data.suggested_name
      state.value = 'needs_company'
      return
    }
    if (!data.success || !data.token || !data.user) throw new Error(data.error || 'Não foi possível iniciar sua sessão.')
    auth.setSession(data.token, data.user)
    clearPendingCompanyName()
    await supabaseAuth.auth.signOut()
    await router.replace(data.user.role === 'Administrador' ? { name: 'dashboard' } : { name: 'atendimentos' })
  } catch (err) {
    state.value = 'error'
    error.value = err.response?.data?.error || err.message || 'Não foi possível preparar sua conta.'
  } finally {
    loading.value = false
  }
}

async function createWorkspace() {
  if (companyName.value.trim().length < 2 || name.value.trim().length < 2) {
    error.value = 'Informe o nome da empresa e o seu nome.'
    return
  }
  await exchange()
}
</script>

<style scoped>
.auth-callback-page { min-height:100vh; display:grid; place-items:center; padding:24px; background:#f7f9fc; color:#172033; }
.auth-callback-card { width:min(100%,440px); padding:34px; display:flex; flex-direction:column; align-items:center; text-align:center; border:1px solid #e2e8f0; border-radius:16px; background:#fff; box-shadow:0 12px 38px rgba(15,23,42,.07); }
.auth-callback-card>img { width:160px; height:auto; object-fit:contain; margin-bottom:24px; }
.auth-callback-card h1 { margin:0 0 8px; font-size:21px; line-height:1.25; color:#172033; }
.auth-callback-card>p { margin:0; color:#64748b; font-size:13px; line-height:1.55; }
.callback-spinner { width:34px; height:34px; margin:2px 0 20px; border:3px solid #e2e8f0; border-top-color:#059669; border-radius:50%; animation:callback-spin .8s linear infinite; }
.callback-error-icon { width:44px; height:44px; margin-bottom:14px; display:grid; place-items:center; border-radius:13px; background:#fff1f0; color:#c24135; font-size:22px; }
.callback-company-form { width:100%; display:grid; gap:8px; margin-top:22px; text-align:left; }
.callback-company-form label { margin-top:4px; color:#475569; font-size:12px; font-weight:650; }
.callback-company-form input { height:42px; padding:0 12px; border:1px solid #d8e0e9; border-radius:9px; outline:none; font:inherit; font-size:13px; }
.callback-company-form input:focus { border-color:#059669; box-shadow:0 0 0 3px rgba(5,150,105,.1); }
.callback-company-form button { height:44px; margin-top:12px; border:0; border-radius:9px; background:#059669; color:#fff; font-size:13px; font-weight:700; cursor:pointer; }
.callback-company-form button:disabled { opacity:.65; cursor:wait; }
.callback-error { margin:12px 0; color:#b42318; font-size:12px; line-height:1.45; }
.auth-callback-card>a { margin-top:14px; color:#047857; font-size:13px; font-weight:650; text-decoration:none; }
@keyframes callback-spin { to { transform:rotate(360deg); } }
</style>

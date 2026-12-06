<template>
  <main class="auth-callback-page">
    <section class="auth-callback-card" aria-labelledby="callback-title">
      <img :src="logoUrl" alt="Brisoft Desk" />

      <template v-if="state === 'loading'">
        <span class="callback-spinner" aria-hidden="true"></span>
        <h1 id="callback-title">Validando seu acesso</h1>
        <p role="status">Aguarde enquanto confirmamos sua conta.</p>
      </template>

      <template v-else-if="state === 'registration'">
        <p>Cadastro com Google · Etapa {{ step }} de 2</p>
        <h1 id="callback-title" ref="stepHeading" tabindex="-1">
          {{ step === 1 ? 'Confirme seus dados' : 'Configure sua empresa' }}
        </h1>
        <form v-if="step === 1" key="profile" class="callback-company-form" @submit.prevent="continueRegistration">
          <label for="callbackName">Seu nome</label>
          <input id="callbackName" v-model.trim="name" required minlength="2" maxlength="100" autocomplete="name" />
          <label for="callbackEmail">E-mail da conta Google</label>
          <input id="callbackEmail" :value="email" type="email" readonly />
          <button type="submit">Continuar</button>
        </form>
        <form v-else key="company" class="callback-company-form" @submit.prevent="completeRegistration">
          <label for="callbackCompany">Nome da empresa</label>
          <input id="callbackCompany" v-model.trim="companyName" required minlength="2" maxlength="160" autocomplete="organization" placeholder="Ex.: Minha Empresa" :disabled="loading" />
          <p>Você será administrador do espaço da sua empresa.</p>
          <TermsAcceptance v-model="acceptedTerms" :disabled="loading" />
          <p v-if="error" class="callback-error" role="alert">{{ error }}</p>
          <button type="submit" :disabled="loading">{{ loading ? 'Criando conta…' : 'Concluir cadastro' }}</button>
          <button type="button" class="callback-secondary" :disabled="loading" @click="showStep(1)">Voltar</button>
        </form>
        <RouterLink v-if="step === 1" :to="{ name: 'privacy_policy' }" target="_blank" rel="noopener">Política de Privacidade</RouterLink>
        <button type="button" class="callback-cancel" :disabled="loading" @click="cancelRegistration">Cancelar cadastro</button>
      </template>

      <template v-else>
        <div class="callback-error-icon"><i class="ri-shield-keyhole-line" aria-hidden="true"></i></div>
        <h1 id="callback-title">Não foi possível concluir o acesso</h1>
        <p class="callback-error" role="alert">{{ error }}</p>
        <RouterLink v-if="accountMissing" :to="{ name: 'register' }">Criar conta</RouterLink>
        <RouterLink :to="{ name: 'login' }">Voltar para o login</RouterLink>
      </template>
    </section>
  </main>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { authApi } from '@/api/auth.api'
import { TERMS_VERSION } from '@/api/terms-version'
import TermsAcceptance from '@/components/TermsAcceptance.vue'
import { getSupabaseAuthClient, takeGoogleAuthIntent } from '@/api/supabase-auth'
import logoUrl from '@/assets/img/logo_tema_claro.png'

const router = useRouter()
const auth = useAuthStore()
const state = ref('loading')
const loading = ref(false)
const error = ref('')
const accountMissing = ref(false)
const companyName = ref('')
const name = ref('')
const email = ref('')
const step = ref(1)
const stepHeading = ref(null)
const acceptedTerms = ref(false)
let supabaseAuth
let accessToken

async function closeProviderSession() {
  accessToken = null
  await supabaseAuth?.auth.signOut({ scope: 'local' }).catch(() => {})
}

async function openApp(data) {
  if (!data.success || !data.token || !data.user) {
    throw new Error('Não foi possível iniciar sua sessão.')
  }
  auth.setSession(data.token, data.user)
  await closeProviderSession()
  await router.replace({ name: data.user.role === 'Administrador' ? 'dashboard' : 'atendimentos' })
}

onMounted(async () => {
  try {
    const params = new URL(window.location.href)
    const googleIntent = takeGoogleAuthIntent()
    if (params.searchParams.has('error') || params.hash.includes('error=')) {
      throw new Error('A autorização foi cancelada ou não pôde ser concluída. Tente novamente.')
    }
    if (!params.searchParams.has('code') && !new URLSearchParams(params.hash.slice(1)).has('access_token')) {
      throw new Error('O retorno da autenticação não está disponível. Inicie o acesso novamente.')
    }
    supabaseAuth = await getSupabaseAuthClient()
    const { data, error: sessionError } = await supabaseAuth.auth.getSession()
    const session = data?.session
    if (sessionError || !session?.access_token) {
      throw sessionError || new Error('Sessão do provedor indisponível. Tente novamente.')
    }
    accessToken = session.access_token

    const isEmailConfirmation = !googleIntent &&
      session.user.app_metadata?.provider === 'email'
    const intent = googleIntent || (isEmailConfirmation ? 'email_signup' : 'google_login')
    const { data: result } = await authApi.exchangeSupabaseSession(accessToken, { intent })
    if (intent === 'google_register' && result.needs_company) {
      name.value = result.suggested_name || ''
      email.value = session.user.email || ''
      state.value = 'registration'
      await showStep(1)
      return
    }
    await openApp(result)
  } catch (err) {
    accountMissing.value = err.response?.data?.code === 'ACCOUNT_NOT_REGISTERED'
    state.value = 'error'
    error.value = err.response?.data?.code === 'TERMS_ACCEPTANCE_REQUIRED'
      ? 'Seu e-mail foi confirmado. Entre com seu e-mail e senha para revisar os Termos de Uso e concluir o cadastro.'
      : err.response?.data?.error || err.message || 'Não foi possível validar sua conta.'
    await closeProviderSession()
  }
})

async function showStep(value) {
  error.value = ''
  step.value = value
  await nextTick()
  stepHeading.value?.focus()
}

function continueRegistration() {
  if (name.value.length >= 2) showStep(2)
}

async function completeRegistration() {
  if (loading.value || !accessToken || companyName.value.length < 2 || name.value.length < 2) return
  if (!acceptedTerms.value) {
    error.value = 'Aceite os Termos de Uso para concluir o cadastro.'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const { data } = await authApi.exchangeSupabaseSession(accessToken, {
      intent: 'google_register',
      complete_registration: true,
      terms_version: TERMS_VERSION,
      company_name: companyName.value,
      name: name.value
    })
    await openApp(data)
  } catch (err) {
    error.value = err.response?.data?.error || err.message || 'Não foi possível preparar sua conta.'
    if ([401, 409].includes(err.response?.status)) {
      state.value = 'error'
      await closeProviderSession()
    }
  } finally {
    loading.value = false
  }
}

async function cancelRegistration() {
  await closeProviderSession()
  await router.replace({ name: 'register' })
}
</script>

<style scoped>
.auth-callback-page { width:100%; min-height:0; height:100%; overflow-y:auto; display:grid; place-items:safe center; padding:24px; background:#f7f9fc; color:#172033; }
.auth-callback-card { width:min(100%,440px); padding:34px; display:flex; flex-direction:column; align-items:center; text-align:center; border:1px solid #e2e8f0; border-radius:16px; background:#fff; box-shadow:0 12px 38px rgba(15,23,42,.07); }
.auth-callback-card>img { width:160px; height:auto; object-fit:contain; margin-bottom:24px; }
.auth-callback-card h1 { margin:0 0 8px; font-size:21px; line-height:1.25; color:#172033; }
.auth-callback-card>p { margin:0; color:#64748b; font-size:13px; line-height:1.55; }
.callback-spinner { width:34px; height:34px; margin:2px 0 20px; border:3px solid #e2e8f0; border-top-color:#059669; border-radius:50%; animation:callback-spin .8s linear infinite; }
.callback-error-icon { width:44px; height:44px; margin-bottom:14px; display:grid; place-items:center; border-radius:13px; background:#fff1f0; color:#c24135; font-size:22px; }
.callback-company-form { width:100%; display:grid; gap:8px; margin-top:22px; text-align:left; }
.callback-company-form label { margin-top:4px; color:#475569; font-size:12px; font-weight:650; }
.callback-company-form > input { height:42px; padding:0 12px; border:1px solid #d8e0e9; border-radius:9px; outline:none; font:inherit; font-size:13px; }
.callback-company-form input:focus { border-color:#059669; box-shadow:0 0 0 3px rgba(5,150,105,.1); }
.callback-company-form button { height:44px; margin-top:12px; border:0; border-radius:9px; background:#059669; color:#fff; font-size:13px; font-weight:700; cursor:pointer; }
.callback-company-form button:disabled { opacity:.65; cursor:wait; }
.callback-company-form .callback-secondary { margin-top:0; background:#edf4f1; color:#145c47; }
.callback-cancel { margin-top:10px; padding:6px; background:none; border:0; color:#475569; text-decoration:underline; cursor:pointer; }
.callback-error { margin:12px 0; color:#b42318; font-size:12px; line-height:1.45; }
.auth-callback-card>a { margin-top:14px; color:#047857; font-size:13px; font-weight:650; text-decoration:none; }
@keyframes callback-spin { to { transform:rotate(360deg); } }
</style>

<template>
  <div class="login-split-page" :class="{ 'is-registering': authMode === 'register' }">
    <aside class="login-brand-panel" aria-label="Sobre o Brisoft Desk">
      <div class="brand-atmosphere" aria-hidden="true"></div>
      <img :src="logoDarkUrl" alt="Brisoft Desk" class="brand-logo-img" />

      <div class="brand-hero">
        <p class="brand-category"><i class="ri-whatsapp-line" aria-hidden="true"></i> Atendimento via WhatsApp</p>
        <h2>Um WhatsApp.<br /> <span>Toda a sua equipe.</span></h2>
        <p class="brand-description">
          Responda seus clientes no WhatsApp com um chatbot e organize os atendimentos da equipe em um só lugar.
        </p>

        <ul class="brand-benefits">
          <li><i class="ri-team-line" aria-hidden="true"></i> Fila compartilhada</li>
          <li><i class="ri-flashlight-line" aria-hidden="true"></i> Respostas rápidas</li>
          <li><i class="ri-bar-chart-2-line" aria-hidden="true"></i> Indicadores</li>
        </ul>

        <div class="brand-preview" aria-hidden="true">
          <div class="brand-preview-header">
            <span class="brand-preview-icon"><i class="ri-whatsapp-line"></i></span>
            <strong>Conversas da equipe</strong>
            <span class="brand-preview-status"><span></span> Em atendimento</span>
          </div>
          <div class="brand-bubble brand-bubble-in">Olá! Vocês podem me ajudar com meu pedido?</div>
          <div class="brand-bubble brand-bubble-out">Claro! Vou verificar para você. <i class="ri-check-double-line"></i></div>
        </div>
      </div>

      <p class="brand-copyright">© {{ currentYear }} Brisoft</p>
    </aside>

    <main ref="authPanel" class="login-auth-panel">
      <div class="auth-shell">
        <img :src="logoLightUrl" alt="Brisoft Desk" class="mobile-logo-img" />

        <nav class="auth-mode-nav" aria-label="Acesso à plataforma">
          <button type="button" :aria-pressed="authMode === 'login'" :disabled="loading" @click="switchAuthMode('login')">
            Entrar
          </button>
          <button type="button" :aria-pressed="authMode === 'register'" :disabled="loading" @click="switchAuthMode('register')">
            Criar conta
          </button>
        </nav>

        <Transition name="auth-mode" mode="out-in" @enter="focusAuthHeading">
          <section :key="authMode" class="auth-form-card">
            <header class="auth-card-header">
              <h1 class="auth-card-title" tabindex="-1">{{ authMode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta' }}</h1>
              <p class="auth-card-subtitle">
                {{ authMode === 'login'
                  ? 'Entre para acessar o espaço de atendimento da sua equipe.'
                  : 'Crie o espaço da sua empresa e convide sua equipe quando estiver tudo pronto.' }}
              </p>
            </header>

            <div v-if="isInactivityLogout && authMode === 'login'" class="auth-notice auth-notice-info" role="status">
              <i class="ri-shield-user-line" aria-hidden="true"></i>
              <span>Sua sessão foi encerrada após 12 horas de inatividade. Entre novamente para continuar.</span>
            </div>

            <div class="auth-provider-area">
              <button type="button" class="google-auth-button" :disabled="loading" @click="handleGoogleAuth">
                <span v-if="googlePending" class="login-spinner" aria-hidden="true"></span>
                <i v-else class="ri-google-fill" aria-hidden="true"></i>
                {{ googlePending ? 'Abrindo o Google…' : authMode === 'login' ? 'Continuar com Google' : 'Criar conta com Google' }}
              </button>
              <div class="auth-or-divider"><span>ou use seu e-mail</span></div>
            </div>

            <form class="auth-form" id="loginForm" @submit.prevent="handleSubmit">
              <div v-if="authMode === 'register'" class="form-field-group">
                <label for="registerCompany">Nome da empresa</label>
                <input id="registerCompany" v-model="companyName" class="form-input" type="text" autocomplete="organization" minlength="2" maxlength="160" required />
              </div>

              <div v-if="authMode === 'register'" class="form-field-group">
                <label for="registerName">Seu nome</label>
                <input id="registerName" v-model="fullName" class="form-input" type="text" autocomplete="name" minlength="2" maxlength="100" required />
              </div>

              <div class="form-field-group">
                <label for="loginEmail">E-mail</label>
                <input
                  id="loginEmail"
                  v-model="email"
                  class="form-input"
                  type="email"
                  placeholder="nome@exemplo.com"
                  autocomplete="email"
                  :aria-describedby="authMode === 'register' ? 'register-email-hint' : undefined"
                  required
                />
                <p v-if="authMode === 'register'" id="register-email-hint" class="auth-field-hint">Pode usar um e-mail pessoal ou profissional.</p>
              </div>

              <div class="form-field-group">
                <label for="loginPassword">Senha</label>
                <div class="form-password-wrap">
                  <input
                    id="loginPassword"
                    v-model="password"
                    class="form-input"
                    :type="showPassword ? 'text' : 'password'"
                    :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'"
                    :minlength="authMode === 'register' ? 8 : undefined"
                    :aria-describedby="authMode === 'register' ? 'register-password-hint' : undefined"
                    required
                  />
                  <button
                    type="button"
                    class="pwd-toggle-btn"
                    :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
                    @click="showPassword = !showPassword"
                  >
                    <i :class="showPassword ? 'ri-eye-off-line' : 'ri-eye-line'" aria-hidden="true"></i>
                  </button>
                </div>
                <p v-if="authMode === 'register'" id="register-password-hint" class="auth-field-hint">Use pelo menos 8 caracteres.</p>
              </div>

              <div v-if="authMode === 'register'" class="form-field-group">
                <label for="registerPasswordConfirmation">Confirmar senha</label>
                <div class="form-password-wrap">
                  <input
                    id="registerPasswordConfirmation"
                    ref="passwordConfirmationInput"
                    v-model="passwordConfirmation"
                    class="form-input"
                    :type="showPasswordConfirmation ? 'text' : 'password'"
                    autocomplete="new-password"
                    aria-describedby="register-password-match"
                    :aria-invalid="passwordConfirmationMismatch"
                    required
                  />
                  <button
                    type="button"
                    class="pwd-toggle-btn"
                    :aria-label="showPasswordConfirmation ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'"
                    @click="showPasswordConfirmation = !showPasswordConfirmation"
                  >
                    <i :class="showPasswordConfirmation ? 'ri-eye-off-line' : 'ri-eye-line'" aria-hidden="true"></i>
                  </button>
                </div>
                <p id="register-password-match" class="auth-password-match auth-field-hint" role="status">
                  <span v-if="passwordConfirmationMismatch" class="auth-field-error">
                    <i class="ri-error-warning-line" aria-hidden="true"></i> As senhas não coincidem.
                  </span>
                  <span v-else-if="passwordConfirmation" class="auth-field-success">
                    <i class="ri-checkbox-circle-line" aria-hidden="true"></i> As senhas coincidem.
                  </span>
                </p>
              </div>

              <div v-if="authMode === 'login'" class="form-options-row">
                <label class="remember-checkbox-label">
                  <input v-model="rememberMe" type="checkbox" />
                  Lembrar meu e-mail
                </label>
                <button type="button" class="auth-text-button" @click="handleForgotPassword">Esqueci minha senha</button>
              </div>

              <TermsAcceptance
                v-if="authMode === 'register' || loginNeedsTerms"
                v-model="acceptedTerms"
                :disabled="loading"
              />

              <Transition name="auth-feedback">
                <div v-if="errorMsg" class="auth-notice auth-notice-error" role="alert">
                  <i class="ri-error-warning-line" aria-hidden="true"></i> <span>{{ errorMsg }}</span>
                </div>
                <div v-else-if="successMsg" class="auth-notice auth-notice-success" role="status">
                  <i class="ri-mail-check-line" aria-hidden="true"></i> <span>{{ successMsg }}</span>
                </div>
                <div v-else-if="infoMsg" class="auth-notice auth-notice-info" role="status">
                  <i class="ri-information-line" aria-hidden="true"></i> <span>{{ infoMsg }}</span>
                </div>
              </Transition>

              <button type="submit" class="btn-login-submit" id="loginSubmitBtn" :disabled="loading">
                <span v-if="loading && !googlePending" class="login-spinner" aria-hidden="true"></span>
                {{ loading && !googlePending
                  ? (authMode === 'login' ? 'Entrando…' : 'Criando conta…')
                  : (authMode === 'login' ? 'Entrar' : 'Criar minha conta') }}
                <i v-if="!loading" class="ri-arrow-right-line" aria-hidden="true"></i>
              </button>
            </form>
          </section>
        </Transition>

        <footer class="auth-card-footer">
          <button type="button" class="auth-text-button auth-support" @click="handleSupport">
            <i class="ri-customer-service-2-line" aria-hidden="true"></i> Fale com o suporte
          </button>
          <nav aria-label="Informações da plataforma">
            <RouterLink :to="{ name: 'privacy_policy' }">Privacidade</RouterLink>
            <RouterLink :to="{ name: 'terms_of_use' }">Termos de Uso</RouterLink>
          </nav>
        </footer>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useSocket }    from '@/composables/useSocket'
import { authApi } from '@/api/auth.api'
import { TERMS_VERSION } from '@/api/terms-version'
import TermsAcceptance from '@/components/TermsAcceptance.vue'
import { getSaasAuthStatus, getSupabaseAuthClient, setGoogleAuthIntent } from '@/api/supabase-auth'
import logoDarkUrl from '@/assets/img/logo_tema_escuro.png'
import logoLightUrl from '@/assets/img/logo_tema_claro.png'

const router   = useRouter()
const route    = useRoute()
const authPanel = ref(null)
const auth     = useAuthStore()
const socket   = useSocket()

const email        = ref('')
const password     = ref('')
const passwordConfirmation = ref('')
const passwordConfirmationInput = ref(null)
const rememberMe   = ref(true)
const showPassword = ref(false)
const showPasswordConfirmation = ref(false)
const loading      = ref(false)
const googlePending = ref(false)
const errorMsg     = ref('')
const successMsg   = ref('')
const infoMsg      = ref('')
const authMode     = computed(() => route.name === 'register' ? 'register' : 'login')
const saasAuthEnabled = ref(false)
const companyName  = ref('')
const fullName     = ref('')
const acceptedTerms = ref(false)
const loginNeedsTerms = ref(false)
const currentYear  = new Date().getFullYear()

const isInactivityLogout = computed(() => route.query.reason === 'inactivity')
const passwordConfirmationMismatch = computed(() =>
  passwordConfirmation.value !== '' && passwordConfirmation.value !== password.value
)

watch(authMode, () => {
  acceptedTerms.value = false
  loginNeedsTerms.value = false
  showPassword.value = false
  showPasswordConfirmation.value = false
  password.value = ''
  passwordConfirmation.value = ''
  errorMsg.value = ''
  successMsg.value = ''
  infoMsg.value = ''
})

onMounted(async () => {
  saasAuthEnabled.value = await getSaasAuthStatus()
  try {
    const savedEmail = localStorage.getItem('brisoft_saved_email')
    if (savedEmail) {
      email.value = savedEmail
      rememberMe.value = true
    }
  } catch (_) {}
})

async function handleSubmit() {
  if (loading.value) return
  infoMsg.value = ''
  if (authMode.value === 'register') {
    await handleEmailRegistration()
    return
  }
  if (!email.value || !password.value) {
    errorMsg.value = 'Preencha seu e-mail e senha para continuar.'
    return
  }

  errorMsg.value = ''
  successMsg.value = ''
  loading.value  = true

  try {
    const cleanEmail = email.value.trim()
    const termsVersion = loginNeedsTerms.value && acceptedTerms.value ? TERMS_VERSION : undefined
    const result = await auth.login(cleanEmail, password.value, termsVersion)

    if (result.success) {
      // Salvar ou limpar e-mail lembrado
      try {
        if (rememberMe.value) {
          localStorage.setItem('brisoft_saved_email', cleanEmail)
        } else {
          localStorage.removeItem('brisoft_saved_email')
        }
      } catch (_) {}

      socket.connect()
      const redirect = String(route.query.redirect || '')
      const defaultDest = auth.isAdmin ? { name: 'dashboard' } : { name: 'atendimentos' }
      await router.replace(redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : defaultDest)
    } else {
      if (result.code === 'TERMS_ACCEPTANCE_REQUIRED') {
        loginNeedsTerms.value = true
        acceptedTerms.value = false
      }
      errorMsg.value = result.error || 'E-mail ou senha incorretos. Tente novamente.'
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.error || err.message || 'Erro de conexão. Verifique se o servidor está online.'
  } finally {
    loading.value = false
  }
}

function focusAuthHeading(card) {
  if (authPanel.value) authPanel.value.scrollTop = 0
  card.querySelector('.auth-card-title')?.focus({ preventScroll: true })
}

function switchAuthMode(mode) {
  if (mode === authMode.value || loading.value) return
  router.push({ name: mode, query: route.query.redirect ? { redirect: route.query.redirect } : {} })
}

async function handleEmailRegistration() {
  if (!passwordConfirmation.value || passwordConfirmationMismatch.value) {
    errorMsg.value = ''
    successMsg.value = ''
    passwordConfirmationInput.value?.focus()
    return
  }
  if (!acceptedTerms.value) {
    errorMsg.value = 'Aceite os Termos de Uso para concluir o cadastro.'
    return
  }
  if (!saasAuthEnabled.value) {
    infoMsg.value = 'O cadastro por e-mail ainda está em preparação. A conta não será criada até a ativação do Supabase.'
    errorMsg.value = ''
    return
  }
  const cleanEmail = email.value.trim().toLowerCase()
  if (companyName.value.trim().length < 2 || fullName.value.trim().length < 2 || !cleanEmail || password.value.length < 8) {
    errorMsg.value = 'Informe a empresa, seu nome, um e-mail válido e uma senha com pelo menos 8 caracteres.'
    return
  }
  loading.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    setGoogleAuthIntent(null)
    const supabaseAuth = await getSupabaseAuthClient()
    const { data, error } = await supabaseAuth.auth.signUp({
      email: cleanEmail,
      password: password.value,
      options: {
        data: {
          full_name: fullName.value.trim(),
          company_name: companyName.value.trim(),
          terms_version: TERMS_VERSION
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    })
    if (error) throw error
    if (data.session?.access_token) {
      await finishSupabaseSignIn(supabaseAuth, data.session.access_token)
    } else {
      successMsg.value = 'Enviamos um link de confirmação para seu e-mail. Confirme o endereço para concluir o cadastro.'
      password.value = ''
      passwordConfirmation.value = ''
      showPassword.value = false
      showPasswordConfirmation.value = false
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.error || err.message || 'Não foi possível iniciar o cadastro.'
  } finally {
    loading.value = false
  }
}

async function handleGoogleAuth() {
  if (loading.value) return
  infoMsg.value = ''
  successMsg.value = ''
  if (!saasAuthEnabled.value) {
    infoMsg.value = 'O acesso com Google ainda está em preparação e será ativado após a configuração do Supabase.'
    errorMsg.value = ''
    return
  }
  loading.value = true
  googlePending.value = true
  errorMsg.value = ''
  try {
    setGoogleAuthIntent(authMode.value === 'register' ? 'google_register' : 'google_login')
    const supabaseAuth = await getSupabaseAuthClient()
    const { error } = await supabaseAuth.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } }
    })
    if (error) throw error
  } catch (err) {
    loading.value = false
    googlePending.value = false
    errorMsg.value = err.response?.data?.error || err.message || 'O login com Google está indisponível.'
  }
}

async function finishSupabaseSignIn(supabaseAuth, accessToken) {
  const { data } = await authApi.exchangeSupabaseSession(accessToken, { intent: 'email_signup' })
  if (!data.success || !data.token || !data.user) {
    if (data.needs_company) {
      errorMsg.value = 'Informe o nome da empresa para concluir o cadastro.'
      return
    }
    throw new Error(data.error || 'Não foi possível preparar sua conta.')
  }
  auth.setSession(data.token, data.user)
  await supabaseAuth.auth.signOut()
  socket.connect()
  await router.replace(data.user.role === 'Administrador' ? { name: 'dashboard' } : { name: 'atendimentos' })
}

function handleForgotPassword() {
  errorMsg.value = ''
  infoMsg.value = 'Para redefinir sua senha, solicite ajuda ao administrador da sua empresa ou fale com o suporte da Brisoft.'
}

function handleSupport() {
  const supportText = encodeURIComponent('Olá, preciso de suporte para acessar minha conta no Brisoft Desk.')
  window.open(`https://wa.me/5583981131352?text=${supportText}`, '_blank', 'noopener,noreferrer')
}
</script>


<template>
  <div class="login-split-page" :class="{ 'is-registering': authMode === 'register' }">
    <!-- ─── 1. Coluna da Esquerda: Painel de Branding & Marketing ─────────── -->
    <div class="login-brand-panel">
      <!-- Camadas de fundo com malha e ondas 3D sutis (FIXAS) -->
      <div class="brand-fixed-bg">
        <div class="brand-mesh-bg"></div>
        <div class="brand-curves-bg"></div>
        <div class="brand-particles-overlay"></div>
      </div>

      <div class="brand-panel-content">
        <!-- Logo Oficial Brisoft -->
        <div class="brand-header-box">
          <img :src="logoDarkUrl" alt="Brisoft Desk" class="brand-logo-img" />
        </div>

        <!-- Área Central de Conteúdo e Valor Comercial -->
        <div class="brand-hero-section">
          <!-- Título Principal de Alto Impacto -->
          <h1 class="brand-headline">
            O WhatsApp da sua empresa.<br />
            <span class="headline-emerald">Em escala de alta performance.</span>
          </h1>

          <!-- Subtítulo Persuasivo -->
          <p class="brand-description">
            Elimine o caos das conversas, atenda múltiplos clientes no mesmo número e transforme seu WhatsApp em uma máquina de produtividade e vendas.
          </p>

          <!-- 3 Destaques Comerciais de Alto Impacto -->
          <div class="brand-features-list">
            <div class="feature-item">
              <div class="feature-icon-box">
                <i class="ri-whatsapp-line"></i>
              </div>
              <div class="feature-copy">
                <strong class="feature-title">Múltiplos atendentes em 1 WhatsApp</strong>
                <span class="feature-subtitle">Toda a sua equipe atendendo no mesmo número oficial com distribuição automática.</span>
              </div>
            </div>

            <div class="feature-item">
              <div class="feature-icon-box">
                <i class="ri-tv-2-line"></i>
              </div>
              <div class="feature-copy">
                <strong class="feature-title">Gestão à vista com Painel TV ao vivo</strong>
                <span class="feature-subtitle">Supervisão total da operação em telão: fila de espera, indicadores de atendimento e alertas sonoros instantâneos.</span>
              </div>
            </div>

            <div class="feature-item">
              <div class="feature-icon-box">
                <i class="ri-flashlight-line"></i>
              </div>
              <div class="feature-copy">
                <strong class="feature-title">Triagem inteligente & Zero espera (24/7)</strong>
                <span class="feature-subtitle">Chatbot que qualifica o cliente na hora e mensagens rápidas em 1 clique para fechar negócios com agilidade máxima.</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Rodapé do Painel Esquerdo -->
        <div class="brand-panel-footer">
          <span>© {{ currentYear }} Brisoft · Todos os direitos reservados</span>
        </div>
      </div>
    </div>

    <!-- ─── 2. Coluna da Direita: Formulário de Autenticação ────────────────── -->
    <div ref="authPanel" class="login-auth-panel">
      <Transition name="auth-mode" mode="out-in" @after-enter="focusAuthHeading">
      <div :key="authMode" class="auth-form-card">
        <!-- Logo visível apenas no Mobile -->
        <div class="mobile-brand-header">
          <img :src="logoLightUrl" alt="Brisoft Desk" class="mobile-logo-img" />
        </div>

        <h2 class="auth-card-title" tabindex="-1">{{ authMode === 'login' ? 'Bem-vindo de volta' : 'Crie o espaço da sua empresa' }}</h2>
        <p class="auth-card-subtitle">{{ authMode === 'login' ? 'Acesse sua conta para continuar no painel de atendimento.' : 'Comece a organizar os atendimentos e convide sua equipe depois.' }}</p>

        <div class="auth-provider-area">
          <button type="button" class="google-auth-button" :disabled="loading" @click="handleGoogleAuth">
            <i class="ri-google-fill" aria-hidden="true"></i>
            <span>{{ authMode === 'login' ? 'Continuar com Google' : 'Criar conta com Google' }}</span>
          </button>
          <div class="auth-or-divider"><span>ou use seu e-mail</span></div>
        </div>

        <!-- Alerta de Sessão Encerrada por Inatividade -->
        <div v-if="isInactivityLogout" class="auth-inactivity-banner" role="status">
          <i class="ri-shield-user-line"></i>
          <span>Sua sessão foi encerrada após 12h de inatividade por segurança. Faça login novamente para continuar.</span>
        </div>

        <!-- Formulário de Login -->
        <form class="auth-form" id="loginForm" @submit.prevent="handleSubmit">
          <div v-if="authMode === 'register'" class="form-field-group">
            <label class="form-field-label" for="registerCompany">Nome da empresa</label>
            <div class="form-input-wrap">
              <span class="input-icon-box"><i class="ri-building-4-line"></i></span>
              <input v-model="companyName" type="text" id="registerCompany" class="form-input" placeholder="Sua empresa" autocomplete="organization" maxlength="160" required />
            </div>
          </div>

          <div v-if="authMode === 'register'" class="form-field-group">
            <label class="form-field-label" for="registerName">Seu nome</label>
            <div class="form-input-wrap">
              <span class="input-icon-box"><i class="ri-user-line"></i></span>
              <input v-model="fullName" type="text" id="registerName" class="form-input" placeholder="Nome e sobrenome" autocomplete="name" maxlength="100" required />
            </div>
          </div>

          <!-- Campo E-mail -->
          <div class="form-field-group">
            <label class="form-field-label" for="loginEmail">E-mail</label>
            <div class="form-input-wrap">
              <span class="input-icon-box"><i class="ri-mail-line"></i></span>
              <input
                v-model="email"
                type="email"
                id="loginEmail"
                class="form-input"
                placeholder="seu@email.com.br"
                autocomplete="email"
                required
              />
            </div>
          </div>

          <!-- Campo Senha -->
          <div class="form-field-group">
            <label class="form-field-label" for="loginPassword">Senha</label>
            <div class="form-input-wrap">
              <span class="input-icon-box"><i class="ri-lock-2-line"></i></span>
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                id="loginPassword"
                class="form-input"
                placeholder="••••••••••••"
                :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'"
                required
              />
              <button
                type="button"
                class="pwd-toggle-btn"
                :title="showPassword ? 'Ocultar senha' : 'Exibir senha'"
                @click="showPassword = !showPassword"
                tabindex="-1"
              >
                <i :class="showPassword ? 'ri-eye-off-line' : 'ri-eye-line'"></i>
              </button>
            </div>
          </div>

          <!-- Opções: Lembrar de mim e Esqueci minha senha -->
          <div v-if="authMode === 'login'" class="form-options-row">
            <label class="remember-checkbox-label">
              <input
                v-model="rememberMe"
                type="checkbox"
                class="remember-checkbox"
              />
              <span class="custom-checkbox-box">
                <i class="ri-check-line"></i>
              </span>
              <span class="remember-text">Lembrar de mim</span>
            </label>

            <button
              type="button"
              class="forgot-pwd-link"
              @click="handleForgotPassword"
            >
              Esqueci minha senha
            </button>
          </div>

          <TermsAcceptance
            v-if="authMode === 'register' || loginNeedsTerms"
            v-model="acceptedTerms"
            :disabled="loading"
          />

          <!-- Mensagem de erro / feedback -->
          <div v-if="successMsg" class="auth-success-banner" role="status">
            <i class="ri-mail-check-line"></i><span>{{ successMsg }}</span>
          </div>

          <div v-if="infoMsg" class="auth-info-banner" role="status">
            <i class="ri-information-line"></i><span>{{ infoMsg }}</span>
          </div>

          <Transition name="auth-error-slide">
            <div v-if="errorMsg" class="auth-error-banner" role="alert">
              <i class="ri-error-warning-line"></i>
              <span>{{ errorMsg }}</span>
            </div>
          </Transition>

          <!-- Botão Entrar -->
          <button
            type="submit"
            class="btn-login-submit"
            id="loginSubmitBtn"
            :disabled="loading"
            :class="{ loading }"
          >
            <span v-if="loading" class="login-spinner"></span>
            <span v-else class="login-btn-inner">
              <i class="ri-login-box-line"></i>
              <span>{{ authMode === 'login' ? 'Entrar' : 'Criar minha conta' }}</span>
            </span>
          </button>
        </form>

        <!-- Rodapé do Card -->
        <div class="auth-card-footer">
          <RouterLink class="demo-entry-link" :to="{ name: 'demo' }">
            <i class="ri-play-circle-line" aria-hidden="true"></i> Experimentar demonstração
          </RouterLink>
          <div class="auth-mode-switch">
            <span>{{ authMode === 'login' ? 'Ainda não tem conta?' : 'Já tem uma conta?' }} </span>
            <button type="button" class="support-link" :disabled="loading" @click="toggleAuthMode">{{ authMode === 'login' ? 'Criar conta' : 'Entrar' }}</button>
          </div>
          <p v-if="!saasAuthEnabled" class="auth-signup-locked">Cadastro e acesso com Google em preparação.</p>
          <div class="auth-support-row">
            <span>Precisa de ajuda? </span>
            <button type="button" class="support-link" @click="handleSupport">Fale com o suporte</button>
          </div>
          <RouterLink class="support-link" :to="{ name: 'privacy_policy' }">Política de Privacidade</RouterLink>
          <RouterLink class="support-link auth-terms-link" :to="{ name: 'terms_of_use' }">Termos de Uso</RouterLink>
        </div>
      </div>
      </Transition>
    </div>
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
const rememberMe   = ref(true)
const showPassword = ref(false)
const loading      = ref(false)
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

watch(authMode, () => {
  acceptedTerms.value = false
  loginNeedsTerms.value = false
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

function toggleAuthMode() {
  router.push({ name: authMode.value === 'login' ? 'register' : 'login' })
  errorMsg.value = ''
  successMsg.value = ''
  infoMsg.value = ''
}

async function handleEmailRegistration() {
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
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.error || err.message || 'Não foi possível iniciar o cadastro.'
  } finally {
    loading.value = false
  }
}

async function handleGoogleAuth() {
  if (!saasAuthEnabled.value) {
    infoMsg.value = 'O acesso com Google ainda está em preparação e será ativado após a configuração do Supabase.'
    errorMsg.value = ''
    return
  }
  loading.value = true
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
  alert('Para redefinir sua senha, solicite ao administrador do sistema ou entre em contato com o suporte da Brisoft.')
}

function handleSupport() {
  const supportText = encodeURIComponent('Olá, preciso de suporte para acessar minha conta no Brisoft Desk.')
  window.open(`https://wa.me/5583981131352?text=${supportText}`, '_blank')
}
</script>


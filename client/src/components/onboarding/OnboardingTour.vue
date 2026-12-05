<template>
  <Teleport to="body">
    <div v-if="active" class="tour-root" role="dialog" aria-modal="true" :aria-label="`Guia inicial: ${current.title}`">
      <div class="tour-dimmer" :style="dimmerStyle" aria-hidden="true"></div>
      <div v-if="targetRect" class="tour-focus" :style="focusStyle" aria-hidden="true"></div>
      <section ref="cardRef" class="tour-card" :class="{ 'tour-card-mobile': isMobile }" :style="cardStyle">
        <div class="tour-card-topline">
          <span class="tour-kicker">GUIA DO BRISOFT DESK</span>
          <button class="tour-close" type="button" aria-label="Fechar guia" @click="finish">
            <i class="ri-close-line"></i>
          </button>
        </div>
        <div class="tour-progress" aria-hidden="true"><span :style="{ width: `${progress}%` }"></span></div>
        <Transition name="tour-copy" mode="out-in" @after-enter="updateTarget">
          <div :key="index" class="tour-copy">
            <div class="tour-count">Etapa {{ index + 1 }} de {{ steps.length }}</div>
            <h2>{{ current.title }}</h2>
            <p>{{ current.description }}</p>
          </div>
        </Transition>
        <div class="tour-actions">
          <button v-if="index > 0" type="button" class="tour-back" @click="previous">Voltar</button>
          <button type="button" class="tour-skip" @click="finish">Pular guia</button>
          <button v-if="current.actionLabel" type="button" class="tour-open-step" @click="openCurrentStep">{{ current.actionLabel }}</button>
          <button type="button" class="tour-next" @click="next">
            {{ index === steps.length - 1 ? 'Concluir' : 'Próximo' }}
            <i :class="index === steps.length - 1 ? 'ri-check-line' : 'ri-arrow-right-line'"></i>
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { authApi } from '@/api/auth.api'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()
const steps = computed(() => [
  { target: 'configuracoes', title: 'O espaço da sua empresa está criado', description: 'O nome informado no cadastro criou o espaço de trabalho da empresa. Agora vamos preparar os dados, o chatbot e o WhatsApp antes do primeiro atendimento.', actionLabel: 'Abrir dados da empresa', route: { path: '/configuracoes', query: { tab: 'geral' } } },
  { target: 'setup-company', title: 'Confira os dados da empresa', description: 'Revise o nome e as informações da empresa. Esses dados identificam o espaço da sua equipe dentro do Brisoft Desk.', actionLabel: 'Abrir dados da empresa', route: { path: '/configuracoes', query: { tab: 'geral' } } },
  { target: 'setup-departments', title: 'Crie os departamentos', description: 'Separe áreas como Comercial, Financeiro ou Suporte. O chatbot usa esses departamentos para encaminhar cada cliente à equipe certa.', actionLabel: 'Criar departamento', route: { path: '/configuracoes', query: { tab: 'departamentos' } } },
  { target: 'setup-bot', title: 'Configure o chatbot (IA)', description: 'Defina a mensagem inicial, as opções de triagem e como cada resposta encaminha o cliente. Salve as alterações ao terminar.', actionLabel: 'Configurar chatbot', route: { path: '/configuracao-ia' } },
  { target: 'setup-whatsapp', title: 'Conecte o WhatsApp', description: 'Adicione o número que sua empresa usará no atendimento e leia o QR Code com o WhatsApp. Depois de conectado, as mensagens poderão chegar à fila.', actionLabel: 'Conectar WhatsApp', route: { path: '/configuracoes', query: { tab: 'conexoes' } } },
  ...(auth.isAdmin ? [{ target: 'setup-team', title: 'Cadastre sua equipe', description: 'Crie os acessos dos atendentes e atribua cada pessoa ao departamento correspondente. Esta etapa pode ser feita depois.', actionLabel: 'Cadastrar equipe', route: { path: '/usuarios' } }] : []),
  { target: 'atendimentos', title: 'Tudo pronto para começar', description: 'Quando terminar a configuração, abra Atendimentos para acompanhar a fila e responder aos clientes. Você pode voltar a qualquer configuração depois.', actionLabel: 'Abrir atendimentos', route: { path: '/atendimentos' } }
])
const active = ref(false)
const index = ref(0)
const targetRect = ref(null)
const cardRef = ref(null)
const cardStyle = ref({})
const viewport = ref({ width: window.innerWidth, height: window.innerHeight })
let repositionFrame = 0

const current = computed(() => steps.value[index.value] || steps.value[0])
const progress = computed(() => ((index.value + 1) / steps.value.length) * 100)
const isMobile = computed(() => viewport.value.width <= 640)
const focusStyle = computed(() => targetRect.value ? {
  left: `${targetRect.value.left - 5}px`, top: `${targetRect.value.top - 5}px`,
  width: `${targetRect.value.width + 10}px`, height: `${targetRect.value.height + 10}px`
} : {})
const dimmerStyle = computed(() => {
  const r = targetRect.value
  if (!r) return { clipPath: 'none' }
  const pad = 9
  const left = Math.max(0, r.left - pad)
  const top = Math.max(0, r.top - pad)
  const right = Math.min(viewport.value.width, r.right + pad)
  const bottom = Math.min(viewport.value.height, r.bottom + pad)
  return { clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${left}px ${bottom}px, ${right}px ${bottom}px, ${right}px ${top}px, ${left}px ${top}px)` }
})

function updateTarget() {
  cancelAnimationFrame(repositionFrame)
  repositionFrame = requestAnimationFrame(() => {
    if (!active.value || !current.value) return
    const el = document.querySelector(`[data-tour="${current.value.target}"]`)
    if (!el) { targetRect.value = null; cardStyle.value = {}; return }
    const rect = el.getBoundingClientRect()
    targetRect.value = rect.width && rect.height ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null
    nextTick(() => requestAnimationFrame(positionCard))
  })
}

function setCardPosition(left, top) {
  cardStyle.value = { left: `${left}px`, top: `${top}px`, bottom: 'auto', transform: 'none' }
}

function positionCard() {
  const target = targetRect.value
  const card = cardRef.value
  if (!active.value || !target || !card) { cardStyle.value = {}; return }
  const margin = 14, gap = 16, vw = window.innerWidth, vh = window.innerHeight
  const bounds = card.getBoundingClientRect(), width = bounds.width, height = bounds.height
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
  const centeredTop = clamp(target.top + target.height / 2 - height / 2, margin, vh - height - margin)
  if (target.right + gap + width <= vw - margin) return setCardPosition(target.right + gap, centeredTop)
  if (target.left - gap - width >= margin) return setCardPosition(target.left - gap - width, centeredTop)

  const left = clamp(target.left + target.width / 2 - width / 2, margin, vw - width - margin)
  const below = target.bottom + gap
  const above = target.top - gap - height
  if (below + height <= vh - margin) return setCardPosition(left, below)
  if (above >= margin) return setCardPosition(left, above)
  const freeBelow = vh - target.bottom - gap - margin
  const top = freeBelow >= target.top - gap - margin ? target.bottom + gap : margin
  setCardPosition(left, clamp(top, margin, vh - height - margin))
}

function start() {
  index.value = 0
  cardStyle.value = {}
  active.value = steps.value.length > 0
  nextTick(updateTarget)
}

async function finish() {
  active.value = false
  targetRect.value = null
  if (!auth.user?.onboarding_completed_at && !auth.isTemporary) {
    try {
      const { data } = await authApi.completeOnboarding()
      if (data?.completed_at && auth.user) auth.user.onboarding_completed_at = data.completed_at
    } catch {
      // Keeps this browser from reopening the guide repeatedly if the API is offline.
      if (auth.user) auth.user.onboarding_completed_at = new Date().toISOString()
    }
  }
}

function next() {
  if (index.value >= steps.value.length - 1) return finish()
  index.value += 1
  if (current.value?.route) router.push(current.value.route).catch(() => {})
}

function previous() {
  if (index.value <= 0) return
  index.value -= 1
  if (current.value?.route) router.push(current.value.route).catch(() => {})
}
async function openCurrentStep() {
  const step = current.value
  if (!step?.route) return
  await router.push(step.route)
  await nextTick()
  if (step.target === 'setup-departments') {
    document.querySelector('button[data-tour="setup-departments"]')?.click()
  }
}
function handleResize() { viewport.value = { width: window.innerWidth, height: window.innerHeight }; updateTarget() }
function handleManualStart() { start() }

watch([active, index], async () => {
  if (!active.value) return
  await nextTick()
  updateTarget()
})
watch(() => auth.user?.onboarding_completed_at, (value) => {
  if (!value && auth.user?.company_id && auth.isAuthenticated && !auth.isTemporary) start()
}, { immediate: true })
watch(() => router.currentRoute.value.fullPath, () => setTimeout(updateTarget, 220))

onMounted(() => {
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', updateTarget, true)
  window.addEventListener('brisoft:onboarding:start', handleManualStart)
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('scroll', updateTarget, true)
  window.removeEventListener('brisoft:onboarding:start', handleManualStart)
  cancelAnimationFrame(repositionFrame)
})
</script>

<style scoped>
/* O formulário ocupa a tela até ser salvo ou fechado. */
:global(body:has(#modalNovoDepartamento.active) .tour-root) { display: none; }
.tour-root { position: fixed; inset: 0; z-index: 10000; pointer-events: none; }
.tour-dimmer { position: absolute; inset: 0; background: rgba(15, 23, 42, .48); pointer-events: none; transition: clip-path .36s cubic-bezier(.22,.8,.25,1), opacity .25s ease; }
.tour-focus { position: fixed; border: 2px solid #10b981; border-radius: 12px; box-shadow: 0 0 0 4px rgba(16,185,129,.22); pointer-events: none; transition: all .36s cubic-bezier(.22,.8,.25,1); }
.tour-card { position: fixed; z-index: 1; left: 50%; bottom: 28px; transform: translateX(-50%); width: min(440px, calc(100vw - 28px)); max-height: calc(100vh - 28px); overflow-y: auto; padding: 20px 22px 18px; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; color: #0f172a; box-shadow: 0 22px 70px rgba(15,23,42,.25); pointer-events: auto; transition: left .36s cubic-bezier(.22,.8,.25,1), top .36s cubic-bezier(.22,.8,.25,1), transform .25s ease; animation: tour-card-enter .32s cubic-bezier(.22,.8,.25,1) both; }
.tour-copy { min-height: 126px; }
.tour-copy-enter-active, .tour-copy-leave-active { transition: opacity .16s ease, transform .16s ease; }
.tour-copy-enter-from { opacity: 0; transform: translateY(7px); }
.tour-copy-leave-to { opacity: 0; transform: translateY(-5px); }
@keyframes tour-card-enter { from { opacity: 0; translate: 0 8px; scale: .98; } to { opacity: 1; translate: 0 0; scale: 1; } }
.tour-card-topline { display: flex; justify-content: space-between; align-items: center; }
.tour-kicker { color: #0f766e; font-size: 10px; font-weight: 800; letter-spacing: .11em; }
.tour-close { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 8px; background: transparent; color: #64748b; font-size: 19px; cursor: pointer; }
.tour-close:hover { background: #f1f5f9; color: #0f172a; }
.tour-progress { height: 4px; margin: 10px 0 14px; overflow: hidden; border-radius: 99px; background: #e2e8f0; }
.tour-progress span { display: block; height: 100%; background: #10b981; transition: width .2s ease; }
.tour-count { color: #64748b; font-size: 11px; font-weight: 600; }
.tour-card h2 { margin: 5px 0 7px; color: #0f172a; font-size: 20px; line-height: 1.25; }
.tour-card p { margin: 0; color: #475569; font-size: 13px; line-height: 1.6; }
.tour-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 18px; }
.tour-actions button { white-space: nowrap; min-height: 37px; border: 0; border-radius: 9px; padding: 0 12px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.tour-back { color: #334155; background: #f1f5f9; }
.tour-skip { margin-right: auto; color: #64748b; background: transparent; }
.tour-open-step { color: #047857; background: #ecfdf5; }
.tour-next { display: inline-flex; align-items: center; gap: 6px; color: #fff; background: #059669; }
.tour-next:hover { background: #047857; }
@media (max-width: 640px) { .tour-card { padding: 17px; } .tour-card h2 { font-size: 18px; } .tour-actions { flex-wrap: wrap; } .tour-copy { min-height: 145px; } }
@media (prefers-reduced-motion: reduce) { .tour-card, .tour-copy-enter-active, .tour-copy-leave-active, .tour-focus, .tour-progress span, .tour-dimmer { transition: none; animation: none; } }
</style>
